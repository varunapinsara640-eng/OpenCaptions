/**
 * Whisper inference via transformers.js. Used by the Web Worker in the browser and directly
 * by Node integration tests. Never import this from main-thread code: it pulls in onnxruntime.
 */
import { env, pipeline, Tensor } from '@huggingface/transformers'
import { dtypeFor, isGeminiModel, isHinglishModel, MODEL_IDS, MODEL_REVISIONS, WASM_ONLY } from './models'
import { emphasizeVoiceForSpeech } from './audio'
import type { Device, ModelSize, ProgressCallback, Word } from './types'

/** Structural type of the bits of the ASR pipeline we use (keeps us off library-internal types). */
interface AsrChunk {
  text: string
  timestamp: [number, number | null]
}
interface AsrPipeline {
  (audio: Float32Array, opts: Record<string, unknown>): Promise<{ text: string; chunks?: AsrChunk[] }>
  processor: (audio: Float32Array) => Promise<{ input_features: unknown }>
  model: {
    generation_config: { decoder_start_token_id: number; lang_to_id?: Record<string, number> }
    (inputs: Record<string, unknown>): Promise<{ logits: { data: ArrayLike<number>; dims: number[] } }>
  }
  dispose(): Promise<void>
}

export interface WhisperHandle {
  asr: AsrPipeline
  model: ModelSize
  /** Device actually in use after fallback. `cpu` only in Node. */
  device: Device | 'cpu'
}

env.allowLocalModels = false

/** True when a WebGPU adapter is obtainable in this context. */
export async function hasWebGPU(): Promise<boolean> {
  const gpu = (globalThis.navigator as { gpu?: { requestAdapter(): Promise<unknown> } } | undefined)?.gpu
  if (!gpu) return false
  try {
    return (await gpu.requestAdapter()) != null
  } catch {
    return false
  }
}

function isSinhalaProModel(model: unknown): boolean {
  return model === 'sinhala-pro'
}

function progressAdapter(onProgress?: ProgressCallback) {
  return (info: { status: string; progress?: number; file?: string }) => {
    if (!onProgress) return
    if (info.status === 'progress_total') onProgress({ stage: 'download', progress: (info.progress ?? 0) / 100 })
    else if (info.status === 'done') onProgress({ stage: 'download', progress: 1, detail: info.file })
    else if (info.status === 'ready') onProgress({ stage: 'load', progress: 1 })
  }
}

async function build(model: ModelSize, device: Device | 'cpu', onProgress?: ProgressCallback): Promise<AsrPipeline> {
  const revision = MODEL_REVISIONS[model]
  const asr = await pipeline('automatic-speech-recognition', MODEL_IDS[model], {
    device,
    ...(revision ? { revision } : {}),
    dtype: dtypeFor(device === 'webgpu' ? 'webgpu' : 'wasm', model) as never,
    progress_callback: progressAdapter(onProgress) as never,
  })
  return asr as unknown as AsrPipeline
}

/**
 * Load Whisper. `webgpu` falls back to `wasm` automatically when WebGPU is missing or the
 * session fails to initialise. Weights are cached by transformers.js in the browser Cache API.
 */
export async function createWhisper(
  model: ModelSize = 'base',
  device: Device | 'cpu' = 'webgpu',
  onProgress?: ProgressCallback,
): Promise<WhisperHandle> {
  if (isGeminiModel(model)) {
    onProgress?.({ stage: 'load', progress: 1, detail: 'Gemini API ready' })
    return { asr: null as unknown as AsrPipeline, model: 'gemini', device: 'wasm' }
  }
  let target: Device | 'cpu' = device
  if (target === 'webgpu' && (WASM_ONLY.has(model) || !(await hasWebGPU()))) target = 'wasm'
  try {
    return { asr: await build(model, target, onProgress), model, device: target }
  } catch (err) {
    if (target !== 'webgpu') throw err
    onProgress?.({ stage: 'load', progress: 0, detail: 'WebGPU failed, falling back to WASM' })
    return { asr: await build(model, 'wasm', onProgress), model, device: 'wasm' }
  }
}

/** Detect the spoken language from (up to) the first 30 s of 16 kHz audio. */
export async function detectLanguage(h: WhisperHandle | null, audio: Float32Array): Promise<{ language: string; probability: number }> {
  if (!h || isGeminiModel(h.model)) return { language: 'si', probability: 1 }
  // The Hinglish fine-tune always writes Roman Hindi; its language head isn't meaningful.
  if (isHinglishModel(h.model)) return { language: 'hi', probability: 1 }
  if (isSinhalaProModel(h.model)) return { language: 'si', probability: 1 }
  const cfg = h.asr.model.generation_config
  const langIds = cfg.lang_to_id
  if (!langIds) return { language: 'en', probability: 1 } // English-only checkpoint
  const { input_features } = await h.asr.processor(audio.subarray(0, 30 * 16000))
  const sot = BigInt(cfg.decoder_start_token_id)
  const out = await h.asr.model({ input_features, decoder_input_ids: new Tensor('int64', BigInt64Array.from([sot]), [1, 1]) })
  const vocab = out.logits.dims[out.logits.dims.length - 1]
  const row = out.logits.data
  const base = row.length - vocab // logits of the last (only) position
  const scored = Object.entries(langIds).map(([tok, id]) => ({
    language: /\|([a-z]+)\|/.exec(tok)?.[1] ?? tok,
    logit: Number(row[base + id]),
  }))
  const max = Math.max(...scored.map((s) => s.logit))
  const z = scored.reduce((s, x) => s + Math.exp(x.logit - max), 0)
  const best = scored.reduce((a, b) => (b.logit > a.logit ? b : a))
  return { language: best.language, probability: Math.exp(best.logit - max) / z }
}

/** Peak sample amplitude below which a window is treated as silence and skipped (avoids hallucinations). */
function isSinhalaProModel(model: unknown): boolean {
  return model === 'sinhala-pro'
}

constSILENT_PEAK = 0.01

/**
 * Transcribe one window (â‰¤ 30 s) with word timestamps. Times are shifted by `offsetSec`
 * so they are relative to the whole media.
 */
export async function transcribeWindow(
  h: WhisperHandle | null,
  audio: Float32Array,
  opts: { language: string; offsetSec?: number; idPrefix?: string; geminiKey?: string },
): Promise<Word[]> {
  if (!h || isGeminiModel(h.model)) {
    const apiKey =
      opts.geminiKey?.trim() ||
      (typeof globalThis.localStorage !== 'undefined'
        ? globalThis.localStorage.getItem('opencaptions_gemini_api_key')?.trim()
        : '') ||
      ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GEMINI_API_KEY?.trim() ?? '')
    if (!apiKey) throw new Error('Gemini API key is missing. Enter it in the Transcribe dialog.')
    return transcribeWithGemini(audio, apiKey, {
      language: opts.language,
      offsetSec: opts.offsetSec,
      idPrefix: opts.idPrefix,
    })
  }
  let peak = 0
  for (let i = 0; i < audio.length; i++) peak = Math.max(peak, Math.abs(audio[i]))
  if (peak < SILENT_PEAK) return []
  const offset = opts.offsetSec ?? 0
  const winDur = audio.length / 16000
  const effectiveLang = isSinhalaProModel(h.model) ? 'si' : isHinglishModel(h.model) ? 'en'
    : !opts.language || opts.language === 'auto'
      ? 'si'
      : opts.language;
  const speechFocusedAudio = emphasizeVoiceForSpeech(audio, 16000);
  const result = await h.asr(speechFocusedAudio, {
    return_timestamps: 'word',
    // The Hinglish model is prompted with the English token (it writes Roman script).
    language: effectiveLang,
    task: 'transcribe',
  })
  const words: Word[] = []
  let prevEnd = 0
  for (const c of result.chunks ?? []) {
    const text = c.text.trim()
    if (!text) continue
    const prev = words[words.length - 1]
    // Whisper splits elisions ("J" + "'adore") and stray punctuation into their own chunks: glue them back.
    if (prev && !/^\s/.test(c.text) && /^(['â€™]|\p{P}+$)/u.test(text)) {
      prev.text += text
      prev.end = round3(offset + Math.min(winDur, Math.max(prev.end - offset, c.timestamp[1] ?? winDur)))
      continue
    }
    const s = Math.min(winDur, Math.max(prevEnd, c.timestamp[0] ?? prevEnd))
    // A final chunk can come back with end 0 (before its start): give it a short span instead.
    const rawEnd = c.timestamp[1]
    const e = Math.min(winDur, Math.max(s, rawEnd == null ? winDur : rawEnd >= s ? rawEnd : s + 0.4))
    prevEnd = s
    words.push({
      id: `${opts.idPrefix ?? 'w'}${words.length}`,
      text,
      start: round3(offset + s),
      end: round3(offset + e),
    })
  }
  return words
}

function isSinhalaProModel(model: unknown): boolean {
  return model === 'sinhala-pro'
}

function round3(x: number): number {
  return Math.round(x * 1000) / 1000
}
function isSinhalaProModel(model: unknown): boolean {
  return model === 'sinhala-pro'
}

function float32ToWavBase64(samples: Float32Array, sampleRate = 16000): string {
  const numSamples = samples.length
  const buffer = new ArrayBuffer(44 + numSamples * 2)
  const view = new DataView(buffer)
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + numSamples * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, numSamples * 2, true)
  let pos = 44
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    pos += 2
  }
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}
async function transcribeWithGemini(
  audio: Float32Array,
  apiKey: string,
  opts: { language: string; offsetSec?: number; idPrefix?: string },
): Promise<Word[]> {
  const offset = opts.offsetSec ?? 0
  const winDur = audio.length / 16000
  const base64Wav = float32ToWavBase64(audio, 16000)
  const langHint = opts.language
    ? ' (language code: "' + opts.language + '")'
    : ' (auto-detect language, write Sinhala in Sinhala Unicode script if Sinhala is spoken)'
  const promptText =
    'Transcribe this audio quickly into concise caption phrases' +
    langHint +
    '. Return ONLY a raw JSON array [{"text":"phrase","start":0.0,"end":1.2}] with timestamps in seconds between 0 and ' +
    winDur.toFixed(2) +
    '. Keep each phrase short (2-5 words). No markdown.'
  const res = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' +
      encodeURIComponent(apiKey),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { inline_data: { mime_type: 'audio/wav', data: base64Wav } },
              { text: promptText },
            ],
          },
        ],
      }),
    },
  )
  if (!res.ok) {
    throw new Error('Gemini API failed (' + res.status + '): ' + (await res.text()))
  }
  const json = await res.json()
  const raw: string = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '[]'
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  const arrayMatch = cleaned.match(/\[[\s\S]*\]/)
  const jsonCandidate = arrayMatch ? arrayMatch[0] : cleaned

  function parseTranscriptItems(src: string): Array<{ text?: string; start?: number; end?: number }> {
    const trimmed = src.trim();
    if (!trimmed) return [];

    // 1. Direct JSON parse
    try {
      const direct = JSON.parse(trimmed);
      if (Array.isArray(direct)) return direct;
    } catch {
      // continue to repair / fallback
    }

    // 2. Repair common Gemini JSON issues (trailing commas, raw newlines, truncated closing brackets/quotes)
    let repaired = trimmed
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[\r\n]+/g, " ");

    // If there is an odd number of unescaped double quotes, close the trailing quote
    const unescapedQuotes = repaired.match(/(?<!\\)"/g);
    if (unescapedQuotes && unescapedQuotes.length % 2 === 1) {
      repaired += '"';
    }

    // Balance unclosed { or [
    let braces = 0;
    let brackets = 0;
    let inString = false;
    for (let i = 0; i < repaired.length; i++) {
      const ch = repaired[i];
      const prev = i > 0 ? repaired[i - 1] : "";
      if (ch === '"' && prev !== "\\") inString = !inString;
      if (!inString) {
        if (ch === "{") braces++;
        else if (ch === "}") braces = Math.max(0, braces - 1);
        else if (ch === "[") brackets++;
        else if (ch === "]") brackets = Math.max(0, brackets - 1);
      }
    }
    while (braces-- > 0) repaired += "}";
    while (brackets-- > 0) repaired += "]";

    try {
      const parsedRepaired = JSON.parse(repaired);
      if (Array.isArray(parsedRepaired)) return parsedRepaired;
    } catch {
      // continue to field extraction fallback
    }

    // 3. Extract any {"text": "...", "start": ..., "end": ...} entries even from broken/truncated JSON
    const results: Array<{ text?: string; start?: number; end?: number }> = [];
    const textPattern = /"text"\s*:\s*"((?:\\.|[^"\\])*)"/g;
    let match: RegExpExecArray | null;
    while ((match = textPattern.exec(repaired)) !== null) {
      const rawText = match[1];
      let decodedText = rawText;
      try {
        decodedText = JSON.parse('"' + rawText + '"');
      } catch {
        decodedText = rawText.replace(/\\"/g, '"').replace(/\\n/g, " ");
      }
      const windowSlice = repaired.slice(Math.max(0, match.index - 40), Math.min(repaired.length, match.index + rawText.length + 80));
      const startM = /"start"\s*:\s*([0-9]+(?:\.[0-9]+)?)/.exec(windowSlice);
      const endM = /"end"\s*:\s*([0-9]+(?:\.[0-9]+)?)/.exec(windowSlice);
      if (decodedText.trim()) {
        results.push({
          text: decodedText.trim(),
          start: startM ? Number(startM[1]) : 0,
          end: endM ? Number(endM[1]) : 0,
        });
      }
    }

    if (results.length > 0) return results;

    throw new Error("Could not parse Gemini transcript output: " + trimmed.slice(0, 180));
  }

  const items = parseTranscriptItems(jsonCandidate)
  return items
    .filter((w) => typeof w.text === 'string' && w.text.trim().length > 0)
    .map((w, idx) => {
      const s = Math.max(0, Math.min(winDur, Number(w.start ?? 0)))
      const e = Math.max(s + 0.12, Math.min(winDur, Number(w.end ?? s + 0.35)))
      return {
        id: (opts.idPrefix ?? 'w') + idx,
        text: w.text!.trim(),
        start: round3(offset + s),
        end: round3(offset + e),
      }
    })
}