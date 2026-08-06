import { randomUUID } from 'node:crypto'
import { DateTime } from 'luxon'
import { config, features } from './config.js'
import { logger } from './logger.js'
import { checkCallable } from './compliance.js'
import { maskPhone, normalizePhone } from './phone.js'
import { queueWriteBack, readLeads } from './sheets.js'
import { store } from './store.js'
import { nextFromNumber, placeCall } from './telephony/twilio.js'
import { registerPendingCall, sessionEvents } from './voice/session.js'
import {
  TERMINAL_STATUSES,
  emptyStats,
  type Campaign,
  type CallOutcome,
  type CampaignScript,
  type Lead,
  type LeadStatus,
} from './types.js'

const log = logger('campaign')

/** Dispositions worth another attempt later. Everything else is left alone. */
const RETRYABLE: ReadonlySet<LeadStatus> = new Set<LeadStatus>(['new', 'queued', 'no_answer', 'voicemail', 'failed', 'callback'])

export const DEFAULT_SCRIPT: CampaignScript = {
  agentName: 'Simone',
  businessName: 'IrieAuto',
  goal:
    'Reach people who asked about servicing their vehicle, find out what the car needs, and book them into the shop this week.',
  opener: "Hi {name}, I'm calling from IrieAuto about your vehicle service — do you have a quick minute?",
  talkingPoints: [
    'Free 42-point digital inspection with any service booking.',
    'We send photos of anything we find before doing the work — no surprise charges.',
    'Same-week slots are open, and we can usually do pickup and drop-off in the Kingston area.',
  ],
  objections: [
    {
      objection: "I'm busy right now",
      response: 'Offer to call back at a time that suits them and let them pick the time.',
    },
    {
      objection: 'How much will it cost?',
      response:
        'Be honest that it depends on what the inspection finds, that the inspection itself is free, and that nothing gets done without their approval.',
    },
    {
      objection: 'I already have a mechanic',
      response: 'Respect it, ask if they want a second opinion on anything, and leave it there if not.',
    },
  ],
  successCriteria: 'A confirmed appointment day and time. Second best: permission to follow up with a text.',
  voiceStyle:
    'Warm, relaxed, unhurried Jamaican-friendly English. Sound like a person from the shop who is glad to help, not a script reader.',
}

interface Runtime {
  lastDialAt: number
  syncTimer: NodeJS.Timeout | null
}

class DialerEngine {
  private runtimes = new Map<string, Runtime>()
  private tickTimer: NodeJS.Timeout | null = null

  constructor() {
    sessionEvents.on('finished', (evt: { callId: string; campaignId: string; leadId: string; outcome: CallOutcome; durationSeconds: number }) => {
      this.applyOutcome(evt.campaignId, evt.leadId, evt.outcome, evt.callId)
    })
  }

  startLoop() {
    if (this.tickTimer) return
    this.tickTimer = setInterval(() => void this.tick(), 1000)
    this.tickTimer.unref?.()
  }

  stopLoop() {
    if (this.tickTimer) clearInterval(this.tickTimer)
    this.tickTimer = null
  }

  /* ------------------------------------------------------------ lifecycle */

  async createCampaign(input: {
    name: string
    script?: Partial<CampaignScript>
    spreadsheetId?: string
    tabName?: string
  }): Promise<Campaign> {
    const campaign: Campaign = {
      id: randomUUID(),
      name: input.name,
      state: 'idle',
      createdAt: new Date().toISOString(),
      script: { ...DEFAULT_SCRIPT, ...(input.script ?? {}) },
      sheet: {
        spreadsheetId: input.spreadsheetId || config.sheets.spreadsheetId,
        tabName: input.tabName || config.sheets.tabName,
      },
      stats: emptyStats(),
    }
    store.putCampaign(campaign)
    if (features.sheets && campaign.sheet.spreadsheetId) {
      try {
        await this.syncLeads(campaign.id)
      } catch (err) {
        log.warn('initial sheet sync failed', { err: String(err) })
      }
    }
    return campaign
  }

  async syncLeads(campaignId: string): Promise<{ imported: number; rejected: { rowNumber: number; name: string; reason: string }[] }> {
    const campaign = store.getCampaign(campaignId)
    if (!campaign) throw new Error('campaign not found')
    const { leads, rejected } = await readLeads(campaign.sheet.spreadsheetId, campaign.sheet.tabName)
    store.setLeads(campaignId, leads)
    store.recomputeStats(campaignId)
    return { imported: leads.length, rejected }
  }

  start(campaignId: string): Campaign {
    const campaign = store.getCampaign(campaignId)
    if (!campaign) throw new Error('campaign not found')

    const updated = store.updateCampaign(campaignId, {
      state: 'running',
      startedAt: campaign.startedAt ?? new Date().toISOString(),
      finishedAt: undefined,
    })!

    // Fresh rows become queued; already-dialed rows keep their disposition.
    for (const lead of store.listLeads(campaignId)) {
      if (lead.status === 'new') store.updateLead(campaignId, lead.id, { status: 'queued' })
    }

    this.runtimes.set(campaignId, { lastDialAt: 0, syncTimer: this.scheduleSync(campaignId) })
    this.startLoop()
    log.info('campaign started', { campaignId, name: campaign.name })
    return updated
  }

  pause(campaignId: string): Campaign | undefined {
    this.clearRuntime(campaignId)
    log.info('campaign paused', { campaignId })
    return store.updateCampaign(campaignId, { state: 'paused' })
  }

  stop(campaignId: string): Campaign | undefined {
    this.clearRuntime(campaignId)
    log.info('campaign stopped', { campaignId })
    return store.updateCampaign(campaignId, { state: 'idle' })
  }

  private clearRuntime(campaignId: string) {
    const rt = this.runtimes.get(campaignId)
    if (rt?.syncTimer) clearInterval(rt.syncTimer)
    this.runtimes.delete(campaignId)
  }

  private scheduleSync(campaignId: string): NodeJS.Timeout | null {
    if (!features.sheets || config.sheets.pollSeconds <= 0) return null
    const timer = setInterval(() => {
      this.syncLeads(campaignId).catch((err) => log.warn('sheet re-sync failed', { err: String(err) }))
    }, config.sheets.pollSeconds * 1000)
    timer.unref?.()
    return timer
  }

  /* ----------------------------------------------------------- dial loop */

  private async tick() {
    for (const campaign of store.listCampaigns()) {
      if (campaign.state !== 'running') continue
      try {
        await this.tickCampaign(campaign)
      } catch (err) {
        log.error('tick failed', { campaignId: campaign.id, err: String(err) })
      }
    }
  }

  private async tickCampaign(campaign: Campaign) {
    const rt = this.runtimes.get(campaign.id) ?? { lastDialAt: 0, syncTimer: null }
    this.runtimes.set(campaign.id, rt)

    const leads = store.listLeads(campaign.id)
    const inFlight = leads.filter((l) => l.status === 'calling').length

    if (inFlight >= config.dialer.maxConcurrent) return
    if (Date.now() - rt.lastDialAt < config.dialer.pacingSeconds * 1000) return

    const now = DateTime.utc()
    let candidate: Lead | undefined
    let anyRemaining = false

    for (const lead of leads) {
      if (lead.status === 'calling') continue
      if (TERMINAL_STATUSES.has(lead.status)) continue
      if (!RETRYABLE.has(lead.status)) continue
      if (lead.attempts >= config.dialer.maxAttempts) continue
      anyRemaining = true

      const verdict = checkCallable(lead, now)
      if (!verdict.ok) {
        // Park it until the window opens rather than checking it every second.
        if (verdict.retryAt && verdict.retryAt !== lead.nextEligibleAt) {
          store.updateLead(campaign.id, lead.id, { nextEligibleAt: verdict.retryAt })
        }
        continue
      }
      candidate = lead
      break
    }

    if (!candidate) {
      if (!anyRemaining && inFlight === 0) {
        this.clearRuntime(campaign.id)
        store.updateCampaign(campaign.id, { state: 'completed', finishedAt: new Date().toISOString() })
        store.recomputeStats(campaign.id)
        log.info('campaign completed', { campaignId: campaign.id })
      }
      return
    }

    rt.lastDialAt = Date.now()
    await this.dial(campaign, candidate)
  }

  private async dial(campaign: Campaign, lead: Lead) {
    const callId = randomUUID()
    const from = nextFromNumber()
    const attempts = lead.attempts + 1

    store.updateLead(campaign.id, lead.id, {
      status: 'calling',
      attempts,
      lastAttemptAt: new Date().toISOString(),
      nextEligibleAt: undefined,
    })

    store.putCall({
      id: callId,
      campaignId: campaign.id,
      leadId: lead.id,
      leadName: lead.name,
      phoneMasked: maskPhone(lead.phone),
      from,
      status: 'in_progress',
      startedAt: new Date().toISOString(),
      transcript: [],
    })

    registerPendingCall(callId, { campaign, lead })

    try {
      const sid = await placeCall({ to: lead.phone, from, callId })
      store.updateCall(callId, { providerCallSid: sid })
      store.recomputeStats(campaign.id)
      log.info('dialing', { campaignId: campaign.id, leadId: lead.id, attempt: attempts })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      log.error('could not place call', { leadId: lead.id, err: message })
      store.updateCall(callId, { status: 'failed', endedAt: new Date().toISOString(), error: message })
      // Twilio rejects unreachable numbers outright — that is a bad number, not a retry.
      const isPermanent = /invalid|not a valid phone number|unsubscribed|blacklist/i.test(message)
      this.applyOutcome(campaign.id, lead.id, {
        result: isPermanent ? 'bad_number' : 'failed',
        summary: `Call could not be placed: ${message}`,
        sentiment: 'neutral',
      }, callId)
    }
  }

  /** Dial one specific lead right now, skipping only the pacing/concurrency limits. */
  async dialNow(campaignId: string, leadId: string): Promise<{ ok: boolean; reason?: string }> {
    const campaign = store.getCampaign(campaignId)
    const lead = store.getLead(campaignId, leadId)
    if (!campaign || !lead) return { ok: false, reason: 'lead not found' }
    // Compliance still applies — this bypasses convenience limits, not the rules.
    const verdict = checkCallable(lead)
    if (!verdict.ok) return { ok: false, reason: verdict.reason }
    await this.dial(campaign, lead)
    return { ok: true }
  }

  /**
   * Place a one-off call to a number you control, using a campaign's script.
   * This is how you hear the voice and pressure-test the script before a real run.
   */
  async dialTest(campaignId: string, phone: string, name: string): Promise<{ ok: boolean; reason?: string; callId?: string }> {
    const campaign = store.getCampaign(campaignId)
    if (!campaign) return { ok: false, reason: 'campaign not found' }
    const normalized = normalizePhone(phone)
    if (!normalized.valid) return { ok: false, reason: 'that number could not be parsed' }
    if (store.isDnc(normalized.e164)) return { ok: false, reason: 'that number is on the do-not-call list' }

    const lead: Lead = {
      id: `test-${randomUUID()}`,
      rowNumber: 0,
      name: name || 'Test call',
      phone: normalized.e164,
      rawPhone: phone,
      timezone: normalized.timezone,
      fields: {},
      status: 'queued',
      attempts: 0,
    }

    const callId = randomUUID()
    const from = nextFromNumber()
    store.putCall({
      id: callId,
      campaignId: campaign.id,
      leadId: lead.id,
      leadName: `${lead.name} (test)`,
      phoneMasked: maskPhone(lead.phone),
      from,
      status: 'in_progress',
      startedAt: new Date().toISOString(),
      transcript: [],
    })
    registerPendingCall(callId, { campaign, lead })

    try {
      const sid = await placeCall({ to: lead.phone, from, callId })
      store.updateCall(callId, { providerCallSid: sid })
      return { ok: true, callId }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      store.updateCall(callId, { status: 'failed', error: message, endedAt: new Date().toISOString() })
      return { ok: false, reason: message }
    }
  }

  /* -------------------------------------------------------- call results */

  /** Twilio status webhook for legs that never reached the media stream. */
  handleCallStatus(callId: string, status: string) {
    const call = store.getCall(callId)
    if (!call || call.status !== 'in_progress') return
    if (call.answeredAt) return // the session owns the outcome once audio started

    const map: Record<string, { result: LeadStatus; summary: string }> = {
      'no-answer': { result: 'no_answer', summary: 'Rang out with no answer.' },
      busy: { result: 'no_answer', summary: 'Line was busy.' },
      failed: { result: 'failed', summary: 'Carrier could not connect the call.' },
      canceled: { result: 'failed', summary: 'Call was cancelled before connecting.' },
    }
    const outcome = map[status]
    if (!outcome) return

    store.updateCall(callId, { status: status === 'no-answer' ? 'no_answer' : 'failed', endedAt: new Date().toISOString() })
    this.applyOutcome(call.campaignId, call.leadId, { ...outcome, sentiment: 'neutral' }, callId)
  }

  /**
   * When to try again. A lead who named a time gets that time — calling someone back
   * seconds after they asked for Friday is the fastest way to earn a complaint. An
   * unparseable answer falls back to the standard retry gap rather than to "now".
   */
  private nextAttemptAt(outcome: CallOutcome, lead: Lead): DateTime {
    const now = DateTime.utc()
    const fallback = now.plus({ minutes: config.dialer.retryMinutes })
    if (!outcome.callbackAt) return fallback

    const zone = lead.timezone || config.compliance.defaultTimezone
    const requested = DateTime.fromISO(outcome.callbackAt, { zone })
    if (!requested.isValid) {
      log.debug('callback time not parseable, using the standard retry gap', { leadId: lead.id })
      return fallback
    }
    // Never sooner than a few minutes out, and never accept a time already past.
    const floor = now.plus({ minutes: 15 })
    return requested.toUTC() < floor ? fallback : requested.toUTC()
  }

  /** Writes an outcome to the lead, schedules any retry, and pushes it to the sheet. */
  applyOutcome(campaignId: string, leadId: string, outcome: CallOutcome, callId?: string) {
    const campaign = store.getCampaign(campaignId)
    const lead = store.getLead(campaignId, leadId)
    if (!campaign || !lead) return

    const retryable = RETRYABLE.has(outcome.result) && lead.attempts < config.dialer.maxAttempts
    const nextEligibleAt = retryable ? this.nextAttemptAt(outcome, lead).toISO() ?? undefined : undefined

    store.updateLead(campaignId, leadId, {
      status: outcome.result,
      outcome,
      nextEligibleAt,
    })

    const call = callId ? store.getCall(callId) : undefined
    queueWriteBack(
      lead.rowNumber,
      {
        status: outcome.result,
        attempts: lead.attempts,
        lastCalled: DateTime.utc().setZone(lead.timezone).toFormat('yyyy-LL-dd HH:mm'),
        summary: outcome.summary,
        appointment: outcome.appointmentAt ?? '',
        recording: call?.recordingUrl ?? '',
      },
      campaign.sheet.spreadsheetId,
      campaign.sheet.tabName,
    )

    store.recomputeStats(campaignId)
  }
}

export const engine = new DialerEngine()
