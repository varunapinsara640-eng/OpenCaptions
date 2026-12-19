import type { VercelRequest, VercelResponse } from '@vercel/node'

export const config = {
  api: { bodyParser: { sizeLimit: '25mb' } },
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const {
    audioBase64,
    mimeType = 'audio/webm',
    fileName = 'audio.webm',
    model = 'whisper-large-v3-turbo',
    language,
    prompt,
  } = req.body ?? {}

  if (!audioBase64 || typeof audioBase64 !== 'string') {
    return res.status(400).json({ error: 'audioBase64 is required' })
  }

  const groqKey = process.env.GROQ_API_KEY
  const geminiKey = process.env.GEMINI_API_KEY
  const buffer = Buffer.from(audioBase64, 'base64')

  // 1. Try Groq Whisper first
  if (groqKey) {
    const form = new FormData()
    form.append('file', new Blob([buffer], { type: mimeType }), fileName)
    form.append('model', String(model))
    form.append('response_format', 'verbose_json')
    form.append('timestamp_granularities[]', 'word')
    if (language) form.append('language', String(language))
    if (prompt) form.append('prompt', String(prompt))

    const groqRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
    })

    if (groqRes.ok) {
      const data = await groqRes.json()
      return res.status(200).json({ provider: 'groq', ...data })
    }
  }

  // 2. Fallback to Gemini if Groq is missing or failed
  if (!geminiKey) {
    return res.status(500).json({ error: 'Groq failed and GEMINI_API_KEY is missing on server' })
  }

  const geminiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: 'Transcribe this audio accurately into plain text captions. Output only the transcript.' },
              { inlineData: { mimeType, data: audioBase64 } },
            ],
          },
        ],
      }),
    }
  )

  const geminiJson = await geminiRes.json()
  if (!geminiRes.ok) {
    return res.status(geminiRes.status).json({ provider: 'gemini', error: geminiJson })
  }

  const text =
    geminiJson?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('').trim() ?? ''

  return res.status(200).json({ provider: 'gemini', text })
}
