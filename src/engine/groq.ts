function parseGeminiTranscript(rawText: string) {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1))
      } catch {
        // fall through to plain text segment
      }
    }
    return {
      segments: cleaned
        ? [{ start: 0, end: 5, text: cleaned, words: [] }]
        : [],
    }
  }
}
import type { Segment, Word } from './types'

function buildTimedSegmentsFromRaw(rawText: string, durationSec = 30) {
  const cleaned = String(rawText ?? '').replace(/```json|```/gi, '').trim();
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 30;

  try {
    const obj = parseGeminiTranscript(cleaned);
    if (Array.isArray(obj?.segments) && obj.segments.length > 0) {
      return {
        text: String(obj.text ?? obj.segments.map((s: any) => s.text).join(' ')).trim(),
        segments: obj.segments,
      };
    }
  } catch (err) { throw new Error(`Groq Whisper request failed: ${err instanceof Error ? err.message : String(err)}`) }

  const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const parsedLines: Array<{ start: number; end: number; text: string }> = [];
  const toSec = (t: string) => {
    const parts = t.split(':').map(Number);
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return Number(t) || 0;
  };

  for (const line of lines) {
    const m = line.match(/^\[?(\d{1,2}:\d{2}(?:\.\d+)?|\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d{1,2}:\d{2}(?:\.\d+)?|\d+(?:\.\d+)?)\]?\s*[:\-]?\s*(.+)$/);
    if (m) {
      const start = toSec(m[1]);
      const end = Math.max(start + 0.4, toSec(m[2]));
      parsedLines.push({ start, end, text: m[3].trim() });
    }
  }

  if (parsedLines.length > 0) {
    return { text: parsedLines.map((s) => s.text).join(' '), segments: parsedLines };
  }

  const words = cleaned.replace(/\[[^\]]*\]/g, '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return { text: '', segments: [] };

  const chunkSize = 3;
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '));
  }

  const step = safeDuration / chunks.length;
  const segments = chunks.map((text, idx) => ({
    start: Number((idx * step).toFixed(2)),
    end: Number((idx === chunks.length - 1 ? safeDuration : (idx + 1) * step).toFixed(2)),
    text,
  }));

  return { text: words.join(' '), segments };
}
(globalThis as any).buildTimedSegmentsFromRaw = buildTimedSegmentsFromRaw;


// Keys දෙක මාරුවෙන් මාරුවට (round-robin) use වෙනවා
const EMBEDDED_MAX_API_KEYS: string[] = []

const MAX_MODEL = 'gemini-transcribe-1'
const MAX_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MAX_MODEL}:generateContent`

let nextKeyIndex = 0


function buildWeightedWords(text: string, start: number, end: number): Array<{ text: string; start: number; end: number }> {
  const tokens = text.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return []
  const safeStart = Math.max(0, start)
  const safeEnd = Math.max(safeStart + 0.12, end)
  const weights = tokens.map((t) => Math.max(1, [...t].length))
  const total = weights.reduce((a, b) => a + b, 0)
  let cursor = safeStart
  return tokens.map((t, i) => {
    const slice = ((safeEnd - safeStart) * weights[i]) / total
    const wStart = cursor
    const wEnd = i === tokens.length - 1 ? safeEnd : Math.max(wStart + 0.05, cursor + slice)
    cursor = wEnd
    return { text: t, start: Number(wStart.toFixed(3)), end: Number(wEnd.toFixed(3)) }
  })
}

export interface GroqWord {
  word: string
  start: number
  end: number
}

export interface GroqTranscriptResult {
  text: string
  words: GroqWord[]
  segments: Segment[]
}

function resolveMaxApiKeys(passedKey?: string): string[] {
  const envRaw = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.GEMINI_API_KEY
    ?.trim()
  const envKeys = envRaw ? envRaw.split(',').map((k) => k.trim()).filter(Boolean) : []
  const embedded = EMBEDDED_MAX_API_KEYS.map((k) => k.trim()).filter(Boolean)
  const fallback = passedKey?.trim() ? [passedKey.trim()] : []
  return Array.from(new Set([...envKeys, ...embedded, ...fallback]))
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function float32ToWavBase64(samples: Float32Array, sampleRate = 16000): string {
  const numChannels = 1
  const bitsPerSample = 16
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8
  const blockAlign = (numChannels * bitsPerSample) / 8
  const dataSize = samples.length * 2
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitsPerSample, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  let offset = 44
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }

  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function parseSec(v: unknown, fallback: number): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') {
    const n = parseFloat(v.replace(/s$/i, '').trim())
    if (Number.isFinite(n)) return n
  }
  return fallback
}

export async function transcribeAudioWithGroq(
  audio: Float32Array,
  apiKey: string,
  opts: { language?: string; offsetSec?: number; idPrefix?: string; model?: string } = {},
): Promise<Segment[]> {
  const keys = resolveMaxApiKeys(apiKey)
  if (keys.length === 0) {
    throw new Error('MAX API key is missing in code/environment.')
  }

  const offsetSec = opts.offsetSec ?? 0
  const idPrefix = opts.idPrefix ?? 'max'
  const lang = opts.language && opts.language !== 'auto' ? opts.language : 'si'
  const wavBase64 = float32ToWavBase64(audio, 16000)

  const whisperWords: GroqWord[] = []
  console.log('[groq-whisper] offsetSec:', offsetSec, 'words-before-filter:', 'check');
  try {
    const proxyRes = await fetch('/api/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64: wavBase64,
        mimeType: 'audio/wav',
        fileName: 'audio.wav',
        model: 'whisper-large-v3',
        language: lang !== 'auto' ? lang : undefined,
      }),
    })

    if (!proxyRes.ok) {
      const errBody = await proxyRes.text().catch(() => '')
      throw new Error(`/api/transcribe HTTP ${proxyRes.status}: ${errBody}`)
    }

    const wJson = await proxyRes.json()
    if (Array.isArray(wJson?.words)) {
      console.log('[groq-whisper] raw words:', wJson.words.length)
      for (const item of wJson.words) {
        const wStart = Number(item?.start) + offsetSec
        const wEnd = Number(item?.end) + offsetSec
        if (Number.isFinite(wStart) && Number.isFinite(wEnd) && wEnd > wStart) {
          whisperWords.push({
            word: String(item?.word ?? '').trim(),
            start: wStart,
            end: wEnd,
          })
        }
      }
    }
  } catch (err) {
    throw new Error(`Groq Whisper request failed: ${err instanceof Error ? err.message : String(err)}`)
  }
  if (whisperWords.length === 0) {
    console.warn('[groq-whisper] 0 word timestamps; continuing to fallback/text handling')
  }

  const prompt = [
    `Transcribe this Sinhala audio with timestamps per short phrase (3-4 words) in [mm:ss - mm:ss] text format, matching exact spoken timing. in language "${lang}".`,
    'Return ONLY JSON in this format:',
    '{"segments":[{"start":0.0,"end":2.0,"text":"...","words":[{"word":"...","start":0.0,"end":0.4}]}]}',
    'Keep Sinhala spelling and joined characters exact; timestamps must be seconds from 0.00.',
  ].join('\n')
  // Round-robin: rotate starting key for each request
  const startIndex = nextKeyIndex % keys.length
  nextKeyIndex = (nextKeyIndex + 1) % keys.length

  let res: Response | null = null
  let lastError = ''

  for (let i = 0; i < keys.length; i++) {
    const key = keys[(startIndex + i) % keys.length]
    for (let attempt = 0; attempt < 2; attempt++) {
      res = await fetch(`${MAX_ENDPOINT}?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: 'audio/wav', data: wavBase64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
          },
        }),
      })

      if (res.ok) break
      lastError = await res.text().catch(() => res!.statusText)

      // 503 නම් තත්පර 2ක් ඉඳලා retry කරන්න
      if (res.status === 503 && attempt === 0) {
        await sleep(2000)
        continue
      }
      // 429 හෝ 503 නම් ඊළඟ key එකට මාරු වෙන්න
      if (res.status === 429 || res.status === 503) {
        break
      }
      throw new Error(`MAX API error (${res.status}): ${lastError || res.statusText}`)
    }
    if (res?.ok) break
  }

  if (!res || !res.ok) {
    throw new Error(`MAX API failed after trying all keys: ${lastError || res?.statusText}`)
  }

  const json = await res.json()
  const rawText: string =
    json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p?.text ?? '').join('') ?? ''
  if (!rawText.trim()) return []

  const cleaned = rawText.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '')
  const parsed = buildTimedSegmentsFromRaw(cleaned, Number((globalThis as any).__audioDurationSec) || 30)
  const rawSegments: Array<{
    start?: unknown
    end?: unknown
    text?: unknown
    words?: Array<{ word?: unknown; text?: unknown; start?: unknown; end?: unknown }>
  }> = Array.isArray(parsed?.segments) ? parsed.segments : []

  const MAX_SEG_SEC = 5.0;
  const rawDur = Number((globalThis as any).__audioDurationSec);
  const maxDur = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : Infinity;
  const clampT = (v: number) => Math.max(0, Math.min(v, maxDur));
  const out: Array<{ id: string; start: number; end: number; text: string; words: Word[] }> = [];
  let cursor = offsetSec;
  rawSegments.forEach((seg, idx) => {
    let rawStart = clampT(parseSec(seg.start, 0) + offsetSec);
    if (rawStart < cursor) rawStart = cursor;
    const rawEnd = clampT(Math.max(rawStart + 0.05, parseSec(seg.end, rawStart - offsetSec + 1) + offsetSec));
    if (rawStart >= maxDur) return;
    const explicitWords: Word[] = Array.isArray(seg.words) ? seg.words.map((w) => {
      const text = String(w.word ?? w.text ?? "").trim();
      if (!text) return null;
      const wStart = clampT(parseSec(w.start, rawStart - offsetSec) + offsetSec);
      const wEnd = clampT(Math.max(wStart + 0.02, parseSec(w.end, wStart - offsetSec + 0.2) + offsetSec));
      return { text, start: wStart, end: wEnd };
    }).filter((w): w is Word => w !== null) : [];
    const segText = String(seg.text ?? "").trim() || explicitWords.map((w) => w.text).join(" ");
    const windowWhisper = whisperWords.filter((w) => w.end > rawStart && w.start < rawEnd);
    const words = windowWhisper.length ? projectGeminiTextToWhisperWords(segText, windowWhisper, rawStart, rawEnd) : explicitWords;
    if (words.length > 0) {
      let chunk: Word[] = [], chunkStart = clampT(Math.max(words[0].start, cursor)), subIdx = 0;
      const flush = () => {
        if (!chunk.length) return;
        const cStart = clampT(Math.max(chunk[0].start, cursor));
        const cEnd = clampT(Math.max(cStart + 0.05, chunk[chunk.length - 1].end));
        if (cStart >= maxDur) { chunk = []; return; }
        out.push({ id: idPrefix + "-" + idx + "-" + (subIdx++), start: cStart, end: cEnd, text: chunk.map((w) => w.text).join(" "), words: chunk });
        cursor = cEnd; chunk = [];
      };
      for (const w of words) {
        const wStart = clampT(Math.max(w.start, cursor));
        const wEnd = clampT(Math.max(wStart + 0.02, w.end));
        if (chunk.length > 0 && (wEnd - chunkStart) > MAX_SEG_SEC) { flush(); chunkStart = wStart; }
        chunk.push({ ...w, start: wStart, end: wEnd });
      }
      flush(); return;
    }
    for (let t = rawStart; t < rawEnd; t += MAX_SEG_SEC) {
      const sT = clampT(Math.max(t, cursor));
      const eT = clampT(Math.min(rawEnd, sT + MAX_SEG_SEC));
      if (eT <= sT + 0.02) break;
      out.push({ id: idPrefix + "-" + idx + "-" + Math.floor((t - rawStart) / MAX_SEG_SEC), start: sT, end: eT, text: segText, words: [] });
      cursor = eT;
    }
  });
  return out;
}
export function projectGeminiTextToWhisperWords(
  geminiText: string,
  whisperWords: readonly GroqWord[],
  fallbackStart: number,
  fallbackEnd: number,
): Array<{ text: string; start: number; end: number }> {
  const tokens = geminiText.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return []

  const validWords = whisperWords.filter(
    (w) => Number.isFinite(w.start) && Number.isFinite(w.end) && w.end > w.start,
  )
  if (!validWords.length) {
    return buildWeightedWords(geminiText, fallbackStart, fallbackEnd)
  }

  const nTokens = tokens.length
  const nWhisper = validWords.length
  return tokens.map((text, i) => {
    const startIdx = Math.min(nWhisper - 1, Math.floor((i * nWhisper) / nTokens))
    const endIdx = Math.min(
      nWhisper - 1,
      Math.max(startIdx, Math.floor(((i + 1) * nWhisper) / nTokens) - 1),
    )
    const start = validWords[startIdx].start
    const end = Math.max(start + 0.05, validWords[endIdx].end)
    return {
      text,
      start: Number(start.toFixed(3)),
      end: Number(end.toFixed(3)),
    }
  })
}
