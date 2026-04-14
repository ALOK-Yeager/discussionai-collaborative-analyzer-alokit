/**
 * Speech-to-Text Utility
 * Uses Web Speech API (browser native) for audio transcription
 * Supported in Chrome, Edge, Safari (partial), Firefox (partial)
 */

import { pipeline } from '@huggingface/transformers'

interface SpeechRecognitionEvent extends Event {
    results: SpeechRecognitionResultList
    resultIndex: number
}

interface SpeechRecognitionErrorEvent extends Event {
    error: string
}

interface SpeechRecognitionConstructor {
    new(): {
        continuous: boolean
        interimResults: boolean
        language: string
        onstart: (() => void) | null
        onresult: ((event: SpeechRecognitionEvent) => void) | null
        onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
        onend: (() => void) | null
        start(): void
        stop(): void
    }
}

interface LocalASRTranscriber {
    (audio: Float32Array, options: {
        task: 'transcribe'
        language: string
        chunk_length_s: number
        stride_length_s: number
    }): Promise<{ text?: string }>
}

// Extend Window interface for speech recognition
declare global {
    interface Window {
        webkitSpeechRecognition?: SpeechRecognitionConstructor
        SpeechRecognition?: SpeechRecognitionConstructor
    }
}

export interface TranscriptionOptions {
    language?: string
    interimTranscripts?: boolean
    onProgress?: (transcript: string) => void
    modelId?: string
}

export interface TranscriptionResult {
    text: string
    confidence: number
    isFinal: boolean
    error?: string
}

type Transcriber = LocalASRTranscriber

export const DEFAULT_LOCAL_MODEL_ID = 'Xenova/whisper-base.en'
export const LOCAL_MODEL_OPTIONS = [
    { id: 'Xenova/whisper-tiny.en', label: 'Whisper Tiny (fastest)' },
    { id: 'Xenova/whisper-base.en', label: 'Whisper Base (balanced)' },
    { id: 'Xenova/whisper-small.en', label: 'Whisper Small (better accuracy)' },
]

export const CLOUD_TRANSCRIPTION_OPTIONS = [
    { id: 'whisper-large-v3-turbo', label: 'Groq Whisper Large v3 Turbo' },
    { id: 'whisper-large-v3', label: 'Groq Whisper Large v3' },
]

export const DEFAULT_CLOUD_MODEL_ID = 'whisper-large-v3-turbo'

const localTranscriberPromises = new Map<string, Promise<Transcriber>>()

/**
 * Transcribe audio using Web Speech API
 * Converts Blob/File to text using browser's speech recognition
 */
export async function transcribeAudioWebSpeech(
    audioFile: Blob,
    options: TranscriptionOptions = {}
): Promise<TranscriptionResult> {
    const { language = 'en-US', onProgress } = options

    return new Promise((resolve) => {
        // Create audio context from blob
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
        const reader = new FileReader()

        reader.onload = async (event) => {
            try {
                const arrayBuffer = event.target?.result as ArrayBuffer
                const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)

                // Create offline context to render audio
                const offlineContext = new OfflineAudioContext(
                    audioBuffer.numberOfChannels,
                    audioBuffer.length,
                    audioBuffer.sampleRate
                )

                const source = offlineContext.createBufferSource()
                source.buffer = audioBuffer
                source.connect(offlineContext.destination)
                source.start(0)

                const renderedAudio = await offlineContext.startRendering()

                // Convert back to WAV for recognition
                const wav = encodeWAV(renderedAudio)
                const wavBlob = new Blob([wav], { type: 'audio/wav' })

                // Use Web Speech API
                performWebSpeechRecognition(wavBlob, language, onProgress, resolve)
            } catch (error) {
                resolve({
                    text: '',
                    confidence: 0,
                    isFinal: false,
                    error: `Audio processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                })
            }
        }

        reader.readAsArrayBuffer(audioFile)
    })
}

/**
 * Transcribe an uploaded audio file locally in the browser using a free Whisper model.
 * This does not use any paid API.
 */
export async function transcribeAudioLocal(
    audioFile: Blob,
    options: TranscriptionOptions = {}
): Promise<TranscriptionResult> {
    const { language = 'en', onProgress, modelId = DEFAULT_LOCAL_MODEL_ID } = options

    try {
        const transcriber = await getLocalTranscriber(modelId, onProgress)
        const audio = await blobToFloat32Array(audioFile)

        const output = await transcriber(audio, {
            task: 'transcribe',
            language,
            chunk_length_s: 30,
            stride_length_s: 5,
        })

        return {
            text: typeof output?.text === 'string' ? output.text : '',
            confidence: 1,
            isFinal: true,
        }
    } catch (error) {
        return {
            text: '',
            confidence: 0,
            isFinal: false,
            error: `Local transcription failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        }
    }
}

export async function transcribeAudioCloud(
    audioFile: Blob,
    options: TranscriptionOptions = {}
): Promise<TranscriptionResult> {
    const { modelId = DEFAULT_CLOUD_MODEL_ID, onProgress } = options

    try {
        if (onProgress) {
          onProgress('Uploading audio to cloud transcription service...')
        }

        const formData = new FormData()
        formData.append('file', audioFile, 'audio.webm')
        formData.append('model', modelId)

        const response = await fetch('/api/transcribe', {
            method: 'POST',
            body: formData,
        })

        if (!response.ok) {
            const errorPayload = await response.json().catch(() => ({}))
            return {
                text: '',
                confidence: 0,
                isFinal: false,
                error: errorPayload?.error || `Cloud transcription failed with status ${response.status}`,
            }
        }

        const payload = await response.json()
        return {
            text: typeof payload?.text === 'string' ? payload.text : '',
            confidence: 1,
            isFinal: true,
        }
    } catch (error) {
        return {
            text: '',
            confidence: 0,
            isFinal: false,
            error: `Cloud transcription failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        }
    }
}

/**
 * Alternative: Real-time transcription using Web Speech API directly
 * Use this during live recording for instant transcription
 */
export async function transcribeAudioRealtime(
    onTranscript: (transcript: string, isFinal: boolean, confidence: number) => void,
    language = 'en-US'
): Promise<{ stop: () => void; transcript: string }> {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

    if (!SpeechRecognition) {
        throw new Error('Speech Recognition API not supported in this browser')
    }

    const recognition = new SpeechRecognition()
    let finalTranscript = ''

    recognition.continuous = true
    recognition.interimResults = true
    recognition.language = language

    recognition.onstart = () => {
        console.log('Speech recognition started')
    }

    recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interimTranscript = ''
        let avgConfidence = 0
        let resultCount = 0

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const transcript = event.results[i][0].transcript
            avgConfidence += event.results[i][0].confidence
            resultCount += 1

            if (event.results[i].isFinal) {
                finalTranscript += transcript + ' '
            } else {
                interimTranscript += transcript
            }
        }

        const confidence = resultCount > 0 ? avgConfidence / resultCount : 0
        onTranscript(finalTranscript + interimTranscript, false, confidence)
    }

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.error('Speech recognition error:', event.error)
    }

    recognition.onend = () => {
        console.log('Speech recognition ended')
    }

    recognition.start()

    return {
        stop: () => recognition.stop(),
        transcript: finalTranscript,
    }
}

/**
 * Check if Web Speech API is supported
 */
export function isWebSpeechSupported(): boolean {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition)
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function performWebSpeechRecognition(
    audioBlob: Blob,
    language: string,
    onProgress?: (transcript: string) => void,
    resolve?: (result: TranscriptionResult) => void
) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

    if (!SpeechRecognition) {
        resolve?.({
            text: '',
            confidence: 0,
            isFinal: false,
            error: 'Speech Recognition API not supported',
        })
        return
    }

    const recognition = new SpeechRecognition()
    let transcript = ''
    let confidence = 0

    recognition.continuous = false
    recognition.interimResults = false
    recognition.language = language

    recognition.onresult = (event: SpeechRecognitionEvent) => {
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const isFinal = event.results[i].isFinal
            const chunk = event.results[i][0].transcript

            transcript += chunk

            if (isFinal) {
                confidence = Math.max(confidence, event.results[i][0].confidence)
            }

            if (onProgress && isFinal) {
                onProgress(transcript)
            }
        }
    }

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        resolve?.({
            text: transcript || '',
            confidence,
            isFinal: true,
            error: `Recognition error: ${event.error}`,
        })
    }

    recognition.onend = () => {
        resolve?.({
            text: transcript.trim(),
            confidence,
            isFinal: true,
        })
    }

    // Convert blob to data URL and feed to recognition
    const audioUrl = URL.createObjectURL(audioBlob)
    const audio = new Audio(audioUrl)
    audio.play().catch(err => console.warn('Audio playback for recognition:', err))
}

async function getLocalTranscriber(modelId: string, onProgress?: (transcript: string) => void): Promise<Transcriber> {
    if (!localTranscriberPromises.has(modelId)) {
        localTranscriberPromises.set(modelId, pipeline('automatic-speech-recognition', modelId) as Promise<Transcriber>)
    }

    const transcriber = await localTranscriberPromises.get(modelId)!
    if (onProgress) {
        onProgress('Loading local speech model...')
    }
    return transcriber
}

async function blobToFloat32Array(audioBlob: Blob): Promise<Float32Array> {
    if (typeof window === 'undefined') {
        throw new Error('Audio decoding is only available in the browser')
    }

    const arrayBuffer = await audioBlob.arrayBuffer()
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer.slice(0))

    const monoBuffer = audioContext.createBuffer(1, audioBuffer.length, audioBuffer.sampleRate)
    const monoData = monoBuffer.getChannelData(0)

    const channelCount = audioBuffer.numberOfChannels
    for (let channelIndex = 0; channelIndex < channelCount; channelIndex += 1) {
        const channel = audioBuffer.getChannelData(channelIndex)
        for (let sampleIndex = 0; sampleIndex < audioBuffer.length; sampleIndex += 1) {
            monoData[sampleIndex] += channel[sampleIndex] / channelCount
        }
    }

    const targetSampleRate = 16000
    const resampledLength = Math.max(1, Math.ceil(audioBuffer.duration * targetSampleRate))
    const offlineContext = new OfflineAudioContext(1, resampledLength, targetSampleRate)
    const source = offlineContext.createBufferSource()
    source.buffer = monoBuffer
    source.connect(offlineContext.destination)
    source.start(0)

    const rendered = await offlineContext.startRendering()

    if (audioContext.state !== 'closed') {
        await audioContext.close().catch(() => undefined)
    }

    return rendered.getChannelData(0).slice(0)
}

/**
 * Encode audio buffer to WAV format
 */
function encodeWAV(audioBuffer: AudioBuffer): ArrayBuffer {
    const numberOfChannels = audioBuffer.numberOfChannels
    const sampleRate = audioBuffer.sampleRate
    const format = 1 // PCM
    const bitDepth = 16

    const bytesPerSample = bitDepth / 8
    const blockAlign = numberOfChannels * bytesPerSample

    let offset = 0
    let bufferLength = audioBuffer.length * numberOfChannels * 2 + 44

    const arrayBuffer = new ArrayBuffer(bufferLength)
    const view = new DataView(arrayBuffer)

    // WAV file header
    const writeString = (str: string, offset: number) => {
        for (let i = 0; i < str.length; i += 1) {
            view.setUint8(offset + i, str.charCodeAt(i))
        }
    }

    writeString('RIFF', offset)
    offset += 4
    view.setUint32(offset, bufferLength - 8, true)
    offset += 4
    writeString('WAVE', offset)
    offset += 4

    writeString('fmt ', offset)
    offset += 4
    view.setUint32(offset, 16, true)
    offset += 4
    view.setUint16(offset, format, true)
    offset += 2
    view.setUint16(offset, numberOfChannels, true)
    offset += 2
    view.setUint32(offset, sampleRate, true)
    offset += 4
    view.setUint32(offset, sampleRate * blockAlign, true)
    offset += 4
    view.setUint16(offset, blockAlign, true)
    offset += 2
    view.setUint16(offset, bitDepth, true)
    offset += 2

    writeString('data', offset)
    offset += 4
    view.setUint32(offset, audioBuffer.length * numberOfChannels * 2, true)
    offset += 4

    // Write audio data
    for (let i = 0; i < audioBuffer.numberOfChannels; i += 1) {
        const channel = audioBuffer.getChannelData(i)
        for (let j = 0; j < channel.length; j += 1) {
            view.setInt16(offset, channel[j] < 0 ? channel[j] * 0x8000 : channel[j] * 0x7fff, true)
            offset += 2
        }
    }

    return arrayBuffer
}
