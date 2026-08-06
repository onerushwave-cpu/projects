/**
 * Offline simulation of the dialer, used when VITE_DIALER_API is not configured.
 * It moves the same shapes the real API returns, so the page renders identically
 * whether it is watching a live campaign or this.
 */
import { customers } from '../data/mock'
import type { Campaign, CallRecord, DialerStatus, Lead, LeadStatus, TranscriptTurn, CampaignScript } from './dialer'

export const DEMO_SCRIPT: CampaignScript = {
  agentName: 'Simone',
  businessName: 'IrieAuto',
  goal: 'Reach people who asked about servicing their vehicle, find out what the car needs, and book them into the shop this week.',
  opener: "Hi {name}, I'm calling from IrieAuto about your vehicle service — do you have a quick minute?",
  talkingPoints: [
    'Free 42-point digital inspection with any service booking.',
    'We send photos of anything we find before doing the work — no surprise charges.',
    'Same-week slots are open, and pickup and drop-off is available around Kingston.',
  ],
  objections: [
    { objection: "I'm busy right now", response: 'Offer a callback and let them pick the time.' },
    { objection: 'How much will it cost?', response: 'Inspection is free; nothing gets done without their approval.' },
    { objection: 'I already have a mechanic', response: 'Respect it, offer a second opinion, leave it there if not.' },
  ],
  successCriteria: 'A confirmed appointment day and time. Second best: permission to follow up by text.',
  voiceStyle: 'Warm, relaxed, unhurried. Sound like a person from the shop who is glad to help, not a script reader.',
}

/** Mirrors the service defaults so the guardrails panel reads true in demo mode. */
export const DEMO_STATUS: DialerStatus = {
  ok: true,
  features: { sheets: false, telephony: false, llm: false, stt: false, tts: false, publicUrl: false },
  missing: [],
  compliance: {
    callWindow: '9am–8pm local to each lead',
    callDays: 'Mon, Tue, Wed, Thu, Fri, Sat',
    maxAttempts: 3,
    retryHours: 4,
    aiDisclosure: 'Quick heads up — this is an A.I. assistant calling on behalf of IrieAuto.',
    recording: false,
    dncCount: 0,
  },
  dialer: { maxConcurrent: 3, pacingSeconds: 8, maxCallSeconds: 300, liveCalls: 0 },
  voice: { voiceId: '', model: 'eleven_flash_v2_5' },
  defaultScript: DEMO_SCRIPT,
}

export interface DemoSnapshot {
  campaign: Campaign
  leads: Lead[]
  calls: CallRecord[]
}

type Outcome = { result: LeadStatus; summary: string; script: [TranscriptTurn['role'], string][]; appointment?: string }

const CONVERSATIONS: Outcome[] = [
  {
    result: 'booked',
    summary: 'Wants the 60,000 km service. Booked Thursday 10am, will drop off before work.',
    appointment: 'Thursday 10:00am',
    script: [
      ['agent', "Quick heads up — this is an A.I. assistant calling on behalf of IrieAuto. Hi {first}, I'm calling about your vehicle service — do you have a quick minute?"],
      ['lead', 'Yeah, one minute. What is it about?'],
      ['agent', "You're coming up on the 60,000 service. I can get you a slot this week, and the 42-point inspection comes free with it."],
      ['lead', 'How long would it take?'],
      ['agent', "Half a day usually. Drop it off in the morning and we'd have you back the same afternoon."],
      ['lead', 'Thursday could work. Morning?'],
      ['agent', 'Thursday ten in the morning is open. Want me to hold it for you?'],
      ['lead', "Yeah, do that."],
      ['agent', "Done — Thursday at ten. You'll get a text with the details. Thanks, and enjoy your day."],
    ],
  },
  {
    result: 'callback',
    summary: 'Driving right now. Asked to be called back Friday afternoon.',
    script: [
      ['agent', "Quick heads up — this is an A.I. assistant calling on behalf of IrieAuto. Hi {first}, calling about your vehicle service — got a quick minute?"],
      ['lead', "I'm actually driving right now."],
      ['agent', "No problem at all. When's a better time to catch you?"],
      ['lead', 'Try me Friday afternoon.'],
      ['agent', "Friday afternoon it is. Drive safe."],
    ],
  },
  {
    result: 'interested',
    summary: 'Brakes making noise. Wants a quote by WhatsApp before committing to a slot.',
    script: [
      ['agent', "Quick heads up — this is an A.I. assistant calling on behalf of IrieAuto. Hi {first}, calling about your vehicle service."],
      ['lead', "Okay — actually the brakes have been making a noise."],
      ['agent', "Front or back, and is it a squeal or more of a grinding?"],
      ['lead', 'Front. Sort of a grinding.'],
      ['agent', "That usually means the pads are done. The inspection is free, so we'd confirm before touching anything."],
      ['lead', "Send me a price first on WhatsApp and I'll decide."],
      ['agent', "Will do — someone will send that across today. Thanks for your time."],
    ],
  },
  {
    result: 'not_interested',
    summary: 'Sold the vehicle last month. No longer relevant.',
    script: [
      ['agent', "Quick heads up — this is an A.I. assistant calling on behalf of IrieAuto. Hi {first}, calling about your vehicle service."],
      ['lead', 'I sold that car last month.'],
      ['agent', "Ah, congratulations on the sale — I'll take it off our list. Have a good one."],
    ],
  },
  {
    result: 'do_not_call',
    summary: 'Asked not to be contacted again. Number added to the do-not-call list.',
    script: [
      ['agent', "Quick heads up — this is an A.I. assistant calling on behalf of IrieAuto. Hi {first}, calling about—"],
      ['lead', 'Please take me off your list.'],
      ['agent', "Understood — I'll take you off our list and you won't hear from us again. Sorry for the interruption."],
      ['system', 'Number added to the do-not-call list.'],
    ],
  },
  {
    result: 'voicemail',
    summary: 'Reached voicemail; left a short message.',
    script: [
      ['system', 'Answering machine detected.'],
      ['agent', "Hi, this is Simone, an A.I. assistant calling from IrieAuto about your vehicle service. We'll try you another time. Thanks!"],
    ],
  },
  { result: 'no_answer', summary: 'Rang out with no answer.', script: [['system', 'No answer after 25 seconds of ringing.']] },
]

const nowIso = () => new Date().toISOString()

function maskDemo(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return `+1 ${digits.slice(0, 3)} •••-${digits.slice(-4)}`
}

export function createDemoEngine() {
  const leads: Lead[] = customers.slice(0, 12).map((c, i) => ({
    id: `r${i + 2}`,
    rowNumber: i + 2,
    name: c.name,
    phone: maskDemo(c.phone),
    timezone: 'America/Jamaica',
    status: 'queued' as LeadStatus,
    attempts: 0,
    fields: { Name: c.name, Area: c.area, Vehicle: c.notes.split('.')[0] ?? '', 'Last Visit': c.lastVisit },
  }))

  const campaign: Campaign = {
    id: 'demo',
    name: 'Service reminders — July',
    state: 'idle',
    createdAt: nowIso(),
    script: { ...DEMO_SCRIPT },
    sheet: { spreadsheetId: 'demo-sheet', tabName: 'Leads' },
    stats: {
      total: leads.length, queued: leads.length, inFlight: 0, completed: 0, answered: 0,
      booked: 0, interested: 0, notInterested: 0, voicemail: 0, noAnswer: 0, failed: 0, optOuts: 0, talkSeconds: 0,
    },
  }

  const calls: CallRecord[] = []
  const listeners = new Set<(s: DemoSnapshot) => void>()
  /** Per-call playback timers, tracked so unmounting mid-call does not leak them. */
  const stepTimers = new Set<number>()
  let timer: number | null = null
  let cursor = 0
  let conversationIndex = 0

  const emit = () => {
    recomputeStats()
    const snapshot: DemoSnapshot = {
      campaign: { ...campaign },
      leads: leads.map((l) => ({ ...l })),
      calls: calls.map((c) => ({ ...c, transcript: [...c.transcript] })),
    }
    listeners.forEach((fn) => fn(snapshot))
  }

  function recomputeStats() {
    const s = campaign.stats
    s.total = leads.length
    s.queued = leads.filter((l) => l.status === 'queued').length
    s.inFlight = leads.filter((l) => l.status === 'calling').length
    s.booked = leads.filter((l) => l.status === 'booked').length
    s.interested = leads.filter((l) => l.status === 'interested').length
    s.notInterested = leads.filter((l) => l.status === 'not_interested').length
    s.voicemail = leads.filter((l) => l.status === 'voicemail').length
    s.noAnswer = leads.filter((l) => l.status === 'no_answer').length
    s.optOuts = leads.filter((l) => l.status === 'do_not_call').length
    s.completed = calls.filter((c) => c.status !== 'in_progress').length
    s.answered = calls.filter((c) => c.transcript.some((t) => t.role === 'lead')).length
    s.talkSeconds = calls.reduce((sum, c) => sum + (c.durationSeconds ?? 0), 0)
  }

  function runCall(lead: Lead) {
    const conversation = CONVERSATIONS[conversationIndex % CONVERSATIONS.length]!
    conversationIndex++
    const first = lead.name.split(' ')[0] ?? lead.name

    lead.status = 'calling'
    lead.attempts += 1
    lead.lastAttemptAt = nowIso()

    const call: CallRecord = {
      id: `demo-call-${calls.length + 1}`,
      campaignId: campaign.id,
      leadId: lead.id,
      leadName: lead.name,
      phoneMasked: lead.phone,
      status: 'in_progress',
      startedAt: nowIso(),
      transcript: [],
    }
    calls.unshift(call)
    emit()

    let turn = 0
    const step = window.setInterval(() => {
      const line = conversation.script[turn]
      if (!line) {
        window.clearInterval(step)
        stepTimers.delete(step)
        call.status = conversation.result === 'no_answer' ? 'no_answer' : 'completed'
        call.durationSeconds = 18 + conversation.script.length * 7
        call.outcome = { result: conversation.result, summary: conversation.summary, appointmentAt: conversation.appointment }
        lead.status = conversation.result
        lead.outcome = call.outcome
        emit()
        return
      }
      const [role, text] = line
      call.transcript.push({ role, text: text.replace('{first}', first), at: nowIso() })
      turn++
      emit()
    }, 1400)
    stepTimers.add(step)
  }

  return {
    snapshot(): DemoSnapshot {
      return { campaign: { ...campaign }, leads: leads.map((l) => ({ ...l })), calls: calls.map((c) => ({ ...c })) }
    },
    subscribe(fn: (s: DemoSnapshot) => void) {
      listeners.add(fn)
      fn(this.snapshot())
      return () => listeners.delete(fn)
    },
    start() {
      if (timer) return
      campaign.state = 'running'
      emit()
      timer = window.setInterval(() => {
        const inFlight = leads.filter((l) => l.status === 'calling').length
        if (inFlight >= 2) return
        const next = leads.slice(cursor).find((l) => l.status === 'queued')
        if (!next) {
          campaign.state = 'completed'
          if (timer) window.clearInterval(timer)
          timer = null
          emit()
          return
        }
        cursor = leads.indexOf(next) + 1
        runCall(next)
      }, 4000)
    },
    pause() {
      if (timer) window.clearInterval(timer)
      timer = null
      campaign.state = 'paused'
      emit()
    },
    updateScript(patch: Partial<CampaignScript>) {
      Object.assign(campaign.script, patch)
      emit()
    },
    destroy() {
      if (timer) window.clearInterval(timer)
      timer = null
      for (const id of stepTimers) window.clearInterval(id)
      stepTimers.clear()
      listeners.clear()
    },
  }
}

export type DemoEngine = ReturnType<typeof createDemoEngine>
