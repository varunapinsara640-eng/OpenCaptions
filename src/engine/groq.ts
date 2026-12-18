export interface GroqWord {
  word: string
  start: number
  end: number
}

export interface GroqTranscriptResult {
  text: string
  language?: string
  words: GroqWord[]
}

function encodeWav16kMono(audio: Float32Array, sampleRate = 16000): ArrayBuffer {
  const numSamples = audio.length
  const buffer = new ArrayBuffer(44 + numSamples * 2)
  const view = new DataView(buffer)

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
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

  let offset = 44
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, audio[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    offset += 2
  }
  return buffer
}

export async function transcribeAudioWithGroq(
  audio: Float32Array,
  apiKey: string,
  options: {
    language?: string
    offsetSec?: number
    idPrefix?: string
    model?: 'whisper-large-v3' | 'whisper-large-v3-turbo'
  } = {},
): Promise<Array<{ id: string; text: string; start: number; end: number }>> {
  const wavBuf = encodeWav16kMono(audio, 16000)
  const blob = new Blob([wavBuf], { type: 'audio/wav' })
  const form = new FormData()
  form.append('file', blob, 'audio.wav')
  form.append('model', options.model ?? 'whisper-large-v3')
  form.append('response_format', 'verbose_json')
  form.append('timestamp_granularities[]', 'word')

  if (options.language && options.language !== 'auto') {
    form.append('language', options.language)
  }

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: form,
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Groq API error (${res.status}): ${errText || res.statusText}`)
  }

  const data = await res.json()
  const offset = options.offsetSec ?? 0
  const prefix = options.idPrefix ?? 'groq'
  const words: Array<{ word?: string; start?: number; end?: number }> = Array.isArray(data.words) ? data.words : []

  if (words.length > 0) {
    return words
      .filter((w) => typeof w.word === 'string' && w.word.trim().length > 0)
      .map((w, i) => ({
        id: `${prefix}-${i}`,
        text: w.word!.trim(),
        start: offset + (typeof w.start === 'number' ? w.start : 0),
        end: offset + (typeof w.end === 'number' ? w.end : (typeof w.start === 'number' ? w.start + 0.25 : 0.25)),
      }))
  }

  const fallbackText = String(data.text ?? '').trim()
  if (!fallbackText) return []
  return fallbackText.split(/\s+/).map((w, i) => ({
    id: `${prefix}-${i}`,
    text: w,
    start: offset + i * 0.35,
    end: offset + (i + 1) * 0.35,
  }))
}