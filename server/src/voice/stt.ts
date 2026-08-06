import { EventEmitter } from 'node:events'
import WebSocket from 'ws'
import { config } from '../config.js'
import { logger } from '../logger.js'

const log = logger('stt')

interface DeepgramResults {
  type?: string
  channel?: { alternatives?: { transcript?: string; confidence?: number }[] }
  is_final?: boolean
  speech_final?: boolean
}

/**
 * Streaming speech-to-text over the raw telephone audio Twilio hands us
 * (8 kHz μ-law), so no resampling step sits in the latency path.
 *
 * Events:
 *   speaking            caller started talking (drives barge-in)
 *   partial (text)      interim words, for the live transcript view
 *   utterance (text)    a finished thought, for the agent to answer
 *   error (Error)
 */
export class SpeechToText extends EventEmitter {
  private ws: WebSocket | null = null
  private keepAlive: NodeJS.Timeout | null = null
  private finals: string[] = []
  private closed = false
  private readonly queue: Buffer[] = []

  constructor(private readonly callId: string) {
    super()
  }

  connect() {
    const params = new URLSearchParams({
      encoding: 'mulaw',
      sample_rate: '8000',
      channels: '1',
      model: config.stt.model,
      language: 'en',
      punctuate: 'true',
      smart_format: 'true',
      interim_results: 'true',
      endpointing: String(config.stt.endpointingMs),
      utterance_end_ms: String(config.stt.utteranceEndMs),
      vad_events: 'true',
      filler_words: 'false',
    })

    const ws = new WebSocket(`wss://api.deepgram.com/v1/listen?${params}`, {
      headers: { Authorization: `Token ${config.stt.apiKey}` },
    })
    this.ws = ws

    ws.on('open', () => {
      log.debug('transcriber connected', { callId: this.callId })
      // Anything that arrived while the socket was still opening.
      for (const chunk of this.queue.splice(0)) ws.send(chunk)
      this.keepAlive = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'KeepAlive' }))
      }, 8000)
      this.keepAlive.unref?.()
    })

    ws.on('message', (raw) => {
      let msg: DeepgramResults
      try {
        msg = JSON.parse(raw.toString()) as DeepgramResults
      } catch {
        return
      }

      if (msg.type === 'SpeechStarted') {
        this.emit('speaking')
        return
      }

      if (msg.type === 'UtteranceEnd') {
        this.flush()
        return
      }

      if (msg.type !== 'Results') return
      const text = msg.channel?.alternatives?.[0]?.transcript?.trim() ?? ''
      if (!text) return

      if (msg.is_final) {
        this.finals.push(text)
        // speech_final means Deepgram heard the end of the sentence, not just a chunk.
        if (msg.speech_final) this.flush()
      } else {
        this.emit('partial', text)
      }
    })

    ws.on('error', (err) => {
      log.error('transcriber error', { callId: this.callId, err: String(err) })
      this.emit('error', err instanceof Error ? err : new Error(String(err)))
    })

    ws.on('close', () => {
      if (this.keepAlive) clearInterval(this.keepAlive)
      this.keepAlive = null
      if (!this.closed) this.emit('closed')
    })
  }

  private flush() {
    const text = this.finals.join(' ').trim()
    this.finals = []
    if (text) this.emit('utterance', text)
  }

  /** Feed one 20 ms μ-law frame straight through. */
  write(audio: Buffer) {
    if (this.closed) return
    const ws = this.ws
    if (!ws || ws.readyState === WebSocket.CONNECTING) {
      // Bound the buffer: ~10 s of 20 ms frames is plenty of slack.
      if (this.queue.length < 500) this.queue.push(audio)
      return
    }
    if (ws.readyState === WebSocket.OPEN) ws.send(audio)
  }

  close() {
    this.closed = true
    if (this.keepAlive) clearInterval(this.keepAlive)
    this.keepAlive = null
    const ws = this.ws
    this.ws = null
    if (!ws) return
    try {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'CloseStream' }))
        ws.close()
      } else {
        ws.terminate()
      }
    } catch {
      /* socket already gone */
    }
  }
}
