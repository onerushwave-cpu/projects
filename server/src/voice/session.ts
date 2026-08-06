import { EventEmitter } from 'node:events'
import type { WebSocket } from 'ws'
import { config } from '../config.js'
import { logger } from '../logger.js'
import { detectHumanRequest, detectOptOut, recordOptOut } from '../compliance.js'
import { store } from '../store.js'
import { hangUp, redirectToTransfer } from '../telephony/twilio.js'
import type { Campaign, CallOutcome, Lead } from '../types.js'
import { ConversationAgent } from './agent.js'
import { SpeechToText } from './stt.js'
import { VoiceSynthesizer, type UtteranceHandle } from './tts.js'

const log = logger('session')

/** Emits `finished` ({ callId, leadId, campaignId, outcome }) once a call is fully wrapped up. */
export const sessionEvents = new EventEmitter()
sessionEvents.setMaxListeners(0)

interface PendingCall {
  campaign: Campaign
  lead: Lead
}

/** Registered by the dialer just before it asks Twilio to place the call. */
const pending = new Map<string, PendingCall>()
const live = new Map<string, CallSession>()
/** AMD verdicts that arrived before the media stream did — applied on session start. */
const pendingAmd = new Map<string, string>()

export function registerPendingCall(callId: string, ctx: PendingCall) {
  pending.set(callId, ctx)
  // Don't leak context if the call never connects.
  setTimeout(() => pending.delete(callId), 5 * 60_000).unref?.()
}

export function getSession(callId: string): CallSession | undefined {
  return live.get(callId)
}

/**
 * Twilio's answering-machine verdict races the media stream and can arrive first.
 * Holding it until the session exists is the difference between leaving a voicemail
 * and talking to a beep for the full call duration.
 */
export function recordAnsweredBy(callId: string, answeredBy: string) {
  const session = live.get(callId)
  if (session) {
    void session.handleAnsweredBy(answeredBy)
    return
  }
  pendingAmd.set(callId, answeredBy)
  setTimeout(() => pendingAmd.delete(callId), 2 * 60_000).unref?.()
}

export function liveSessionCount(): number {
  return live.size
}

/** Silence before the agent gently checks whether anyone is still there. */
const SILENCE_NUDGE_MS = 6000
/** Ignore "barge-in" in the first moments of a turn — usually the caller's own echo. */
const BARGE_IN_GUARD_MS = 700

type TwilioInbound =
  | { event: 'connected' }
  | { event: 'start'; streamSid: string; start: { callSid: string; customParameters?: Record<string, string> } }
  | { event: 'media'; media: { payload: string; track?: string } }
  | { event: 'mark'; mark: { name: string } }
  | { event: 'stop' }

export class CallSession {
  private streamSid = ''
  private callSid = ''
  private agent: ConversationAgent
  private stt: SpeechToText
  private tts: VoiceSynthesizer
  private utterance: UtteranceHandle | null = null
  private speakingSince = 0
  private turnActive = false
  private turnSeq = 0
  private silenceTimer: NodeJS.Timeout | null = null
  private maxDurationTimer: NodeJS.Timeout | null = null
  private nudges = 0
  private ended = false
  private answeredAt = Date.now()
  private closingDown = false

  constructor(
    private readonly ws: WebSocket,
    private readonly callId: string,
    private readonly campaign: Campaign,
    private readonly lead: Lead,
  ) {
    this.agent = new ConversationAgent(campaign, lead, callId)
    this.stt = new SpeechToText(callId)
    this.tts = new VoiceSynthesizer(callId)
  }

  async start(streamSid: string, callSid: string) {
    this.streamSid = streamSid
    this.callSid = callSid
    live.set(this.callId, this)

    store.updateCall(this.callId, {
      status: 'in_progress',
      answeredAt: new Date().toISOString(),
      providerCallSid: callSid,
    })

    this.stt.on('speaking', () => this.onSpeechStart())
    this.stt.on('utterance', (text: string) => void this.onUtterance(text))
    this.stt.on('error', (err: Error) => log.warn('stt error', { callId: this.callId, err: err.message }))
    this.stt.connect()

    this.maxDurationTimer = setTimeout(() => {
      void this.wrapUp("I've taken enough of your time — thanks so much, and have a good one.")
    }, config.dialer.maxCallSeconds * 1000)
    this.maxDurationTimer.unref?.()

    // If AMD already decided this is a machine, leave a message instead of greeting a beep.
    const earlyAmd = pendingAmd.get(this.callId)
    pendingAmd.delete(this.callId)
    if (earlyAmd?.startsWith('machine')) {
      await this.handleAnsweredBy(earlyAmd)
      return
    }

    const greeting = this.agent.greeting()
    this.logTurn('agent', greeting)
    await this.say(greeting)
  }

  handleMessage(raw: string) {
    let msg: TwilioInbound
    try {
      msg = JSON.parse(raw) as TwilioInbound
    } catch {
      return
    }

    switch (msg.event) {
      case 'media':
        // Only the caller's audio comes in on this track; our own output never loops back.
        this.stt.write(Buffer.from(msg.media.payload, 'base64'))
        break
      case 'mark':
        if (msg.mark.name.startsWith('turn')) this.onPlaybackComplete()
        break
      case 'stop':
        void this.finish('caller hung up')
        break
    }
  }

  /* ------------------------------------------------------------ speaking */

  private sendAudio(base64Mulaw: string) {
    if (this.ws.readyState !== 1) return
    this.ws.send(JSON.stringify({ event: 'media', streamSid: this.streamSid, media: { payload: base64Mulaw } }))
  }

  private sendMark(name: string) {
    if (this.ws.readyState !== 1) return
    this.ws.send(JSON.stringify({ event: 'mark', streamSid: this.streamSid, mark: { name } }))
  }

  private clearAudio() {
    if (this.ws.readyState !== 1) return
    this.ws.send(JSON.stringify({ event: 'clear', streamSid: this.streamSid }))
  }

  /**
   * Every speaking turn takes a ticket. A turn that gets interrupted finishes
   * awaiting its own audio afterwards, and without this it would tear down the
   * turn that replaced it — leaving the new speech uninterruptible.
   */
  private beginTurn(): { seq: number; utt: UtteranceHandle } {
    const seq = ++this.turnSeq
    const utt = this.tts.startUtterance({
      onAudio: (b64) => this.sendAudio(b64),
      onError: (err) => log.warn('tts error', { callId: this.callId, err: err.message }),
    })
    this.utterance = utt
    this.speakingSince = Date.now()
    return { seq, utt }
  }

  /** True when this turn is still the current one. */
  private isCurrent(seq: number): boolean {
    return this.turnSeq === seq
  }

  private endTurn(seq: number, utt: UtteranceHandle) {
    if (this.utterance === utt) this.utterance = null
    if (!this.isCurrent(seq)) return
    this.turnActive = false
    this.sendMark(`turn-${seq}`)
  }

  /** Speak a fixed line and wait for the audio to be handed to Twilio. */
  private async say(text: string): Promise<void> {
    if (this.ended || !text.trim()) return
    const { seq, utt } = this.beginTurn()
    utt.push(text)
    utt.end()
    await utt.done
    this.endTurn(seq, utt)
  }

  /* --------------------------------------------------------- listening */

  private onSpeechStart() {
    this.clearSilenceTimer()
    const speaking = this.utterance && !this.utterance.cancelled
    if (!speaking) return
    if (Date.now() - this.speakingSince < BARGE_IN_GUARD_MS) return

    // Barge-in: stop talking over them, drop whatever is queued at Twilio.
    log.debug('barge-in', { callId: this.callId })
    this.agent.abort()
    this.utterance?.cancel()
    this.utterance = null
    this.clearAudio()
  }

  private async onUtterance(text: string) {
    if (this.ended || this.closingDown) return
    const clean = text.trim()
    if (!clean) return

    this.nudges = 0
    this.clearSilenceTimer()
    this.logTurn('lead', clean)

    // Deterministic guards run before the model gets a say — these are not judgement calls.
    if (detectOptOut(clean)) {
      recordOptOut(this.lead.phone, `Asked not to be called: "${clean.slice(0, 120)}"`)
      store.updateLead(this.campaign.id, this.lead.id, { status: 'do_not_call' })
      await this.wrapUp("Understood — I'll take you off our list and you won't hear from us again. Sorry for the interruption.", {
        result: 'do_not_call',
        summary: 'Lead asked not to be contacted again; number added to the do-not-call list.',
        optOut: true,
        sentiment: 'negative',
      })
      return
    }

    if (detectHumanRequest(clean) && config.twilio.transferTo) {
      await this.transfer('Lead asked for a person.')
      return
    }

    if (this.turnActive) {
      // They started a new thought mid-answer; the newest input wins.
      this.agent.abort()
      this.utterance?.cancel()
      this.clearAudio()
    }

    this.turnActive = true
    const { seq, utt } = this.beginTurn()

    let turn
    try {
      turn = await this.agent.respond(clean, (chunk) => utt.push(chunk))
    } finally {
      utt.end()
    }
    await utt.done
    this.endTurn(seq, utt)

    if (turn.text) this.logTurn('agent', turn.text)

    // Tool calls are honoured even if a newer turn has taken over — an opt-out or a
    // booking the model already decided on must not be lost to an interruption.
    for (const action of turn.actions) {
      switch (action.type) {
        case 'do_not_call':
          recordOptOut(this.lead.phone, String(action.payload.reason ?? 'Requested during call'))
          store.updateLead(this.campaign.id, this.lead.id, { status: 'do_not_call' })
          break
        case 'transfer':
          await this.transfer(String(action.payload.reason ?? 'Agent requested handoff'))
          return
        case 'book':
          log.info('appointment booked', { callId: this.callId })
          break
      }
    }

    if (turn.shouldHangUp) {
      await this.finish('agent ended the call')
      return
    }

    if (this.isCurrent(seq)) this.armSilenceTimer()
  }

  private onPlaybackComplete() {
    this.armSilenceTimer()
  }

  private armSilenceTimer() {
    this.clearSilenceTimer()
    if (this.ended || this.closingDown) return
    this.silenceTimer = setTimeout(() => void this.onSilence(), SILENCE_NUDGE_MS)
    this.silenceTimer.unref?.()
  }

  private clearSilenceTimer() {
    if (this.silenceTimer) clearTimeout(this.silenceTimer)
    this.silenceTimer = null
  }

  private async onSilence() {
    if (this.ended || this.turnActive) return
    this.nudges++
    if (this.nudges >= 2) {
      await this.wrapUp("Seems I've lost you — I'll let you go. Have a good day.")
      return
    }
    this.turnActive = true
    const { seq, utt } = this.beginTurn()
    let turn
    try {
      turn = await this.agent.prompt(
        'The person has gone quiet. Check briefly whether they are still there, in one short sentence.',
        (chunk) => utt.push(chunk),
      )
    } finally {
      utt.end()
    }
    await utt.done
    this.endTurn(seq, utt)
    if (turn.text) this.logTurn('agent', turn.text)
    if (this.isCurrent(seq)) this.armSilenceTimer()
  }

  /* ---------------------------------------------------- machine detection */

  /** Twilio's async AMD verdict, which lands after the stream is already up. */
  async handleAnsweredBy(answeredBy: string) {
    if (this.ended) return
    if (!answeredBy.startsWith('machine')) return
    log.info('voicemail detected', { callId: this.callId, answeredBy })

    this.agent.abort()
    this.utterance?.cancel()
    this.clearAudio()
    this.closingDown = true

    const script = this.campaign.script
    const message = `Hi, this is ${script.agentName}, an A.I. assistant calling from ${script.businessName}. ${script.opener} We'll try you another time. Thanks!`
    await this.say(message)
    await this.finish('voicemail', {
      result: 'voicemail',
      summary: 'Reached voicemail; left a short message.',
      sentiment: 'neutral',
    })
  }

  /* ------------------------------------------------------------- endings */

  private async transfer(reason: string) {
    this.closingDown = true
    this.agent.abort()
    this.utterance?.cancel()
    log.info('transferring to human', { callId: this.callId, reason })
    store.appendTranscript(this.callId, { role: 'system', text: `Transferred to a person — ${reason}`, at: new Date().toISOString() })
    try {
      await redirectToTransfer(this.callSid, 'Sure — putting you through to someone now, one moment.')
    } catch (err) {
      log.error('transfer failed', { callId: this.callId, err: String(err) })
    }
    await this.finish('transferred', {
      result: 'interested',
      summary: `Transferred to a person: ${reason}`,
      transferred: true,
      sentiment: 'positive',
    })
  }

  private async wrapUp(closing: string, outcome?: CallOutcome) {
    if (this.closingDown || this.ended) return
    this.closingDown = true
    this.agent.abort()
    this.utterance?.cancel()
    this.clearAudio()
    await this.say(closing)
    this.logTurn('agent', closing)
    await this.finish('wrapped up', outcome)
  }

  /** Idempotent teardown: summarise, persist, hang up, release the concurrency slot. */
  async finish(reason: string, outcomeOverride?: CallOutcome) {
    if (this.ended) return
    this.ended = true
    this.clearSilenceTimer()
    if (this.maxDurationTimer) clearTimeout(this.maxDurationTimer)
    live.delete(this.callId)

    this.utterance?.cancel()
    this.stt.close()

    const outcome = outcomeOverride ?? this.agent.outcome ?? (await this.agent.summarize())
    const durationSeconds = Math.round((Date.now() - this.answeredAt) / 1000)

    store.updateCall(this.callId, {
      status: 'completed',
      endedAt: new Date().toISOString(),
      durationSeconds,
      outcome,
    })

    log.info('call finished', { callId: this.callId, reason, result: outcome.result, durationSeconds })

    if (this.callSid) void hangUp(this.callSid)
    try {
      this.ws.close()
    } catch {
      /* socket already closed */
    }

    sessionEvents.emit('finished', {
      callId: this.callId,
      campaignId: this.campaign.id,
      leadId: this.lead.id,
      outcome,
      durationSeconds,
    })
  }

  private logTurn(role: 'agent' | 'lead' | 'system', text: string) {
    store.appendTranscript(this.callId, { role, text, at: new Date().toISOString() })
  }
}

/** Wire a freshly connected Twilio Media Stream to its call. */
export function attachMediaStream(ws: WebSocket) {
  let session: CallSession | null = null

  ws.on('message', (raw) => {
    const text = raw.toString()
    if (!session) {
      let msg: TwilioInbound
      try {
        msg = JSON.parse(text) as TwilioInbound
      } catch {
        return
      }
      if (msg.event !== 'start') return

      const callId = msg.start.customParameters?.callId ?? ''
      const ctx = pending.get(callId)
      if (!ctx) {
        log.warn('media stream for an unknown call', { callId })
        ws.close()
        return
      }
      pending.delete(callId)
      session = new CallSession(ws, callId, ctx.campaign, ctx.lead)
      void session.start(msg.streamSid, msg.start.callSid)
      return
    }
    session.handleMessage(text)
  })

  ws.on('close', () => {
    void session?.finish('stream closed')
  })

  ws.on('error', (err) => {
    log.warn('media stream error', { err: String(err) })
    void session?.finish('stream error')
  })
}
