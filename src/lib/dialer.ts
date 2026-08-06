/**
 * Client for the AI voice dialer service in `server/`.
 *
 * The dialer needs a long-lived backend (Twilio media streams, Google Sheets,
 * realtime speech), so it cannot live in the static app. Point the app at a
 * running instance with VITE_DIALER_API; without one the page runs a local
 * simulation so the workflow is still explorable.
 */

export type LeadStatus =
  | 'new' | 'queued' | 'calling' | 'contacted' | 'interested' | 'booked'
  | 'not_interested' | 'callback' | 'voicemail' | 'no_answer' | 'bad_number'
  | 'do_not_call' | 'failed' | 'skipped'

export type CampaignState = 'idle' | 'running' | 'paused' | 'stopping' | 'completed'

export interface CampaignScript {
  agentName: string
  businessName: string
  goal: string
  opener: string
  talkingPoints: string[]
  objections: { objection: string; response: string }[]
  successCriteria: string
  voiceStyle: string
}

export interface CampaignStats {
  total: number; queued: number; inFlight: number; completed: number; answered: number
  booked: number; interested: number; notInterested: number; voicemail: number
  noAnswer: number; failed: number; optOuts: number; talkSeconds: number
}

export interface Campaign {
  id: string
  name: string
  state: CampaignState
  createdAt: string
  script: CampaignScript
  sheet: { spreadsheetId: string; tabName: string }
  stats: CampaignStats
}

export interface CallOutcome {
  result: LeadStatus
  summary: string
  appointmentAt?: string
  optOut?: boolean
  transferred?: boolean
  sentiment?: 'positive' | 'neutral' | 'negative'
}

export interface Lead {
  id: string
  rowNumber: number
  name: string
  phone: string
  timezone: string
  status: LeadStatus
  attempts: number
  lastAttemptAt?: string
  outcome?: CallOutcome
  fields: Record<string, string>
}

export interface TranscriptTurn {
  role: 'agent' | 'lead' | 'system'
  text: string
  at: string
}

export interface CallRecord {
  id: string
  campaignId: string
  leadId: string
  leadName: string
  phoneMasked: string
  status: 'in_progress' | 'completed' | 'no_answer' | 'busy' | 'failed' | 'canceled' | 'voicemail'
  startedAt: string
  durationSeconds?: number
  transcript: TranscriptTurn[]
  outcome?: CallOutcome
}

export interface DialerStatus {
  ok: boolean
  features: Record<string, boolean>
  missing: string[]
  compliance: {
    callWindow: string
    callDays: string
    maxAttempts: number
    retryHours: number
    aiDisclosure: string
    recording: boolean
    dncCount: number
  }
  dialer: { maxConcurrent: number; pacingSeconds: number; maxCallSeconds: number; liveCalls: number }
  voice: { voiceId: string; model: string }
  defaultScript: CampaignScript
}

const API = (import.meta.env.VITE_DIALER_API ?? '').replace(/\/+$/, '')
const TOKEN = import.meta.env.VITE_DIALER_TOKEN ?? ''

export const dialerConfigured = Boolean(API)

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}/api${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(body || `${res.status} ${res.statusText}`)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export const api = {
  status: () => request<DialerStatus>('/status'),
  campaigns: () => request<{ campaigns: Campaign[] }>('/campaigns'),
  campaign: (id: string) => request<{ campaign: Campaign; leads: Lead[]; calls: CallRecord[] }>(`/campaigns/${id}`),
  createCampaign: (body: { name: string; script?: Partial<CampaignScript>; spreadsheetId?: string; tabName?: string }) =>
    request<{ campaign: Campaign }>('/campaigns', { method: 'POST', body: JSON.stringify(body) }),
  updateScript: (id: string, script: Partial<CampaignScript>) =>
    request<{ campaign: Campaign }>(`/campaigns/${id}`, { method: 'PATCH', body: JSON.stringify({ script }) }),
  sync: (id: string) =>
    request<{ imported: number; rejected: { rowNumber: number; name: string; reason: string }[]; leads: Lead[] }>(
      `/campaigns/${id}/sync`,
      { method: 'POST' },
    ),
  start: (id: string) => request<{ campaign: Campaign }>(`/campaigns/${id}/start`, { method: 'POST' }),
  pause: (id: string) => request<{ campaign: Campaign }>(`/campaigns/${id}/pause`, { method: 'POST' }),
  stop: (id: string) => request<{ campaign: Campaign }>(`/campaigns/${id}/stop`, { method: 'POST' }),
  testCall: (id: string, phone: string, name: string) =>
    request<{ ok: boolean; reason?: string }>(`/campaigns/${id}/test-call`, {
      method: 'POST',
      body: JSON.stringify({ phone, name }),
    }),
  callLead: (id: string, leadId: string) =>
    request<{ ok: boolean; reason?: string }>(`/campaigns/${id}/leads/${leadId}/call`, { method: 'POST' }),
  dnc: () => request<{ entries: { phone: string; reason: string; addedAt: string; source: string }[] }>('/dnc'),
  addDnc: (phone: string, reason: string) =>
    request<{ ok: boolean }>('/dnc', { method: 'POST', body: JSON.stringify({ phone, reason }) }),
}

/** Live updates while a campaign runs. Returns an unsubscribe function. */
export function subscribe(handlers: {
  onCampaign?: (c: Campaign) => void
  onCall?: (c: CallRecord) => void
  onTranscript?: (t: { callId: string; turn: TranscriptTurn }) => void
  onLead?: (l: { campaignId: string; lead: Lead }) => void
  onError?: () => void
}): () => void {
  if (!API) return () => {}
  const url = `${API}/api/events${TOKEN ? `?token=${encodeURIComponent(TOKEN)}` : ''}`
  const source = new EventSource(url)
  const on = <T,>(name: string, fn?: (payload: T) => void) => {
    if (!fn) return
    source.addEventListener(name, (evt) => {
      try {
        fn(JSON.parse((evt as MessageEvent).data) as T)
      } catch {
        /* ignore malformed frame */
      }
    })
  }
  on('campaign', handlers.onCampaign)
  on('call', handlers.onCall)
  on('transcript', handlers.onTranscript)
  on('lead', handlers.onLead)
  source.onerror = () => handlers.onError?.()
  return () => source.close()
}

/* ------------------------------------------------------------------ labels */

export const STATUS_LABEL: Record<LeadStatus, string> = {
  new: 'New',
  queued: 'Queued',
  calling: 'On a call',
  contacted: 'Contacted',
  interested: 'Interested',
  booked: 'Booked',
  not_interested: 'Not interested',
  callback: 'Call back',
  voicemail: 'Voicemail',
  no_answer: 'No answer',
  bad_number: 'Bad number',
  do_not_call: 'Do not call',
  failed: 'Failed',
  skipped: 'Skipped',
}

export const STATUS_TONE: Record<LeadStatus, 'green' | 'gold' | 'red' | 'blue' | 'gray' | 'silver'> = {
  new: 'gray',
  queued: 'gray',
  calling: 'blue',
  contacted: 'blue',
  interested: 'green',
  booked: 'green',
  not_interested: 'silver',
  callback: 'gold',
  voicemail: 'gold',
  no_answer: 'gold',
  bad_number: 'red',
  do_not_call: 'red',
  failed: 'red',
  skipped: 'gray',
}

export function formatDuration(seconds?: number): string {
  if (!seconds) return '—'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

export function clockTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-JM', { hour: 'numeric', minute: '2-digit' })
}
