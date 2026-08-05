import WebSocket from 'ws'
import { config } from '../config.js'
import { logger } from '../logger.js'

const log = logger('tts')

export interface UtteranceHandle {
  /** Append text as the model produces it — audio starts before the sentence is finished. */
  push(text: string): void
  /** No more text; resolves `done` once the tail audio has arrived. */
  end(): void
  /** Barge-in: stop generating and stop emitting audio immediately. */
  cancel(): void
  done: Promise<void>
  get cancelled(): boolean
}

interface StartOptions {
  /** Called with base64 μ-law 8 kHz audio, ready to hand straight to Twilio. */
  onAudio: (base64Mulaw: string) => void
  onError?: (err: Error) => void
}

/**
 * ElevenLabs streaming synthesis. Two choices here matter for how human it sounds
 * on a phone line:
 *   - output_format=ulaw_8000 so the audio is generated at telephone format instead
 *     of being downsampled after the fact, which is what makes cloned voices go tinny
 *   - a low chunk_length_schedule so speech begins after a few words rather than
 *     after a whole sentence, which is what makes a bot feel like it is "thinking"
 */
export class VoiceSynthesizer {
  constructor(private readonly callId: string) {}

  startUtterance(opts: StartOptions): UtteranceHandle {
    const params = new URLSearchParams({
      model_id: config.tts.modelId,
      output_format: 'ulaw_8000',
      // Let the model decide when it has enough context to start — best quality/latency trade.
      auto_mode: 'true',
      inactivity_timeout: '20',
    })
    const url = `wss://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(config.tts.voiceId)}/stream-input?${params}`

    let cancelled = false
    let ended = false
    let resolveDone: () => void = () => {}
    const done = new Promise<void>((resolve) => {
      resolveDone = resolve
    })

    const pendingText: string[] = []
    let ws: WebSocket | null = null

    const finish = () => {
      if (ws) {
        try {
          ws.close()
        } catch {
          /* already closing */
        }
        ws = null
      }
      resolveDone()
    }

    const socket = new WebSocket(url, { headers: { 'xi-api-key': config.tts.apiKey } })
    ws = socket

    socket.on('open', () => {
      if (cancelled) {
        finish()
        return
      }
      socket.send(
        JSON.stringify({
          text: ' ',
          voice_settings: {
            stability: config.tts.stability,
            similarity_boost: config.tts.similarityBoost,
            style: config.tts.style,
            speed: config.tts.speed,
            use_speaker_boost: config.tts.useSpeakerBoost,
          },
          generation_config: { chunk_length_schedule: [60, 90, 130, 180] },
        }),
      )
      for (const text of pendingText.splice(0)) socket.send(JSON.stringify({ text }))
      if (ended) socket.send(JSON.stringify({ text: '' }))
    })

    socket.on('message', (raw) => {
      if (cancelled) return
      let msg: { audio?: string | null; isFinal?: boolean | null; error?: string; message?: string }
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return
      }
      if (msg.error || (msg.message && !msg.audio)) {
        const err = new Error(msg.error ?? msg.message ?? 'tts error')
        log.error('synthesis error', { callId: this.callId, err: err.message })
        opts.onError?.(err)
        return
      }
      if (msg.audio) opts.onAudio(msg.audio)
      if (msg.isFinal) finish()
    })

    socket.on('error', (err) => {
      log.error('synthesis socket error', { callId: this.callId, err: String(err) })
      opts.onError?.(err instanceof Error ? err : new Error(String(err)))
      finish()
    })

    socket.on('close', () => {
      resolveDone()
    })

    return {
      push(text: string) {
        if (cancelled || ended || !text) return
        // ElevenLabs wants a trailing space to know the word boundary is real.
        const payload = text.endsWith(' ') ? text : `${text} `
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ text: payload }))
        else pendingText.push(payload)
      },
      end() {
        if (cancelled || ended) return
        ended = true
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ text: '' }))
      },
      cancel() {
        if (cancelled) return
        cancelled = true
        finish()
      },
      done,
      get cancelled() {
        return cancelled
      },
    }
  }
}

/** One-shot synthesis over REST — used by the voice preview script and voicemail drops. */
export async function synthesizeOnce(text: string, format = 'ulaw_8000'): Promise<Buffer> {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(config.tts.voiceId)}?output_format=${format}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'xi-api-key': config.tts.apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      text,
      model_id: config.tts.modelId,
      voice_settings: {
        stability: config.tts.stability,
        similarity_boost: config.tts.similarityBoost,
        style: config.tts.style,
        use_speaker_boost: config.tts.useSpeakerBoost,
      },
    }),
  })
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`)
  return Buffer.from(await res.arrayBuffer())
}

export interface VoiceOption {
  voiceId: string
  name: string
  category?: string
  previewUrl?: string
}

/** Lists the voices on the account, including any you cloned. */
export async function listVoices(): Promise<VoiceOption[]> {
  const res = await fetch('https://api.elevenlabs.io/v2/voices?page_size=100', {
    headers: { 'xi-api-key': config.tts.apiKey },
  })
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`)
  const data = (await res.json()) as { voices?: { voice_id: string; name: string; category?: string; preview_url?: string }[] }
  return (data.voices ?? []).map((v) => ({
    voiceId: v.voice_id,
    name: v.name,
    category: v.category,
    previewUrl: v.preview_url,
  }))
}
