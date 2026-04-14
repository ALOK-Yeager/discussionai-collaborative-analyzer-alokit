import { NextRequest, NextResponse } from 'next/server'

const GROQ_TRANSCRIPTION_ENDPOINT = 'https://api.groq.com/openai/v1/audio/transcriptions'
const DEFAULT_MODEL = 'whisper-large-v3-turbo'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file')
    const model = String(formData.get('model') || DEFAULT_MODEL)

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Audio file is required' }, { status: 400 })
    }

    const apiKey = process.env.GROQ_API_KEY
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GROQ_API_KEY is not configured on the server' },
        { status: 500 }
      )
    }

    if (file.size > 25 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Groq free tier accepts audio files up to 25MB' },
        { status: 413 }
      )
    }

    const upstreamForm = new FormData()
    upstreamForm.append('file', file, file.name || 'audio.webm')
    upstreamForm.append('model', model)
    upstreamForm.append('response_format', 'text')
    upstreamForm.append('temperature', '0')

    const response = await fetch(GROQ_TRANSCRIPTION_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: upstreamForm,
    })

    if (!response.ok) {
      const errorText = await response.text()
      return NextResponse.json(
        { error: 'Groq transcription failed', details: errorText },
        { status: response.status }
      )
    }

    const contentType = response.headers.get('content-type') || ''
    const transcription = contentType.includes('application/json')
      ? await response.json().then((data) => data?.text || data?.transcription || '')
      : await response.text()

    return NextResponse.json({ text: transcription, model })
  } catch (error) {
    return NextResponse.json(
      { error: 'Transcription request failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}