export type LeadStatus =
  | 'new'
  | 'queued'
  | 'calling'
  | 'contacted'
  | 'interested'
  | 'booked'
  | 'not_interested'
  | 'callback'
  | 'voicemail'
  | 'no_answer'
  | 'bad_number'
  | 'do_not_call'
  | 'failed'
  | 'skipped'

/** Terminal statuses are never re-queued by the dialer. */
export const TERMINAL_STATUSES: ReadonlySet<LeadStatus> = new Set<LeadStatus>([
  'booked',
  'not_interested',
  'bad_number',
  'do_not_call',
  'skipped',
])

export interface Lead {
  /** Stable id: sheet row number, so write-back always finds its row again. */
  id: string
  rowNumber: number
  name: string
  /** E.164, normalised on ingest. Empty when the raw value could not be parsed. */
  phone: string
  rawPhone: string
  email?: string
  company?: string
  /** IANA zone. Sheet column wins; otherwise inferred from the number. */
  timezone: string
  /** Anything else in the row, keyed by header — available to the agent as context. */
  fields: Record<string, string>
  status: LeadStatus
  attempts: number
  lastAttemptAt?: string
  nextEligibleAt?: string
  notes?: string
  outcome?: CallOutcome
}

export type CallDisposition =
  | 'completed'
  | 'no_answer'
  | 'busy'
  | 'failed'
  | 'canceled'
  | 'voicemail'
  | 'in_progress'

export interface CallOutcome {
  /** What the conversation actually achieved. */
  result: LeadStatus
  summary: string
  appointmentAt?: string
  callbackAt?: string
  optOut?: boolean
  transferred?: boolean
  sentiment?: 'positive' | 'neutral' | 'negative'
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
  /** Masked for display; the full number never leaves the server. */
  phoneMasked: string
  from: string
  providerCallSid?: string
  status: CallDisposition
  startedAt: string
  answeredAt?: string
  endedAt?: string
  durationSeconds?: number
  recordingUrl?: string
  transcript: TranscriptTurn[]
  outcome?: CallOutcome
  error?: string
  costEstimate?: number
}

export type CampaignState = 'idle' | 'running' | 'paused' | 'stopping' | 'completed'

export interface CampaignScript {
  /** Who the voice says it is. */
  agentName: string
  businessName: string
  /** One paragraph: why we are calling and what a win looks like. */
  goal: string
  /** The opening line after the AI disclosure. */
  opener: string
  /** Bullet points the agent should work in when relevant. */
  talkingPoints: string[]
  /** Objections and the preferred response. */
  objections: { objection: string; response: string }[]
  /** What counts as success, in the agent's own words. */
  successCriteria: string
  /** Voice direction: pacing, warmth, accent notes. */
  voiceStyle: string
}

export interface Campaign {
  id: string
  name: string
  state: CampaignState
  createdAt: string
  startedAt?: string
  finishedAt?: string
  script: CampaignScript
  /** Sheet coordinates this campaign pulls from. */
  sheet: { spreadsheetId: string; tabName: string }
  stats: CampaignStats
}

export interface CampaignStats {
  total: number
  queued: number
  inFlight: number
  completed: number
  answered: number
  booked: number
  interested: number
  notInterested: number
  voicemail: number
  noAnswer: number
  failed: number
  optOuts: number
  talkSeconds: number
}

export function emptyStats(): CampaignStats {
  return {
    total: 0,
    queued: 0,
    inFlight: 0,
    completed: 0,
    answered: 0,
    booked: 0,
    interested: 0,
    notInterested: 0,
    voicemail: 0,
    noAnswer: 0,
    failed: 0,
    optOuts: 0,
    talkSeconds: 0,
  }
}

export interface DncEntry {
  phone: string
  reason: string
  addedAt: string
  source: 'manual' | 'spoken' | 'import'
}
