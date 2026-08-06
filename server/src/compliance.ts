import { DateTime } from 'luxon'
import { config } from './config.js'
import { store } from './store.js'
import type { Lead } from './types.js'

/**
 * Everything in here is a hard gate in front of the dialer, not advice. Outbound
 * calling is regulated (TCPA/TSR in the US, CRTC rules in Canada, and equivalents
 * elsewhere): calls belong inside local business hours, opt-outs have to stick, and
 * several jurisdictions now require an up-front disclosure that the caller is AI.
 * The dialer will not place a call that fails a check here.
 */

export interface CallabilityResult {
  ok: boolean
  reason?: string
  /** When the lead becomes callable again — used to schedule instead of drop. */
  retryAt?: string
}

export function checkCallable(lead: Lead, now = DateTime.utc()): CallabilityResult {
  if (!lead.phone) return { ok: false, reason: 'no usable phone number' }

  if (store.isDnc(lead.phone)) return { ok: false, reason: 'on the do-not-call list' }

  if (lead.status === 'do_not_call') return { ok: false, reason: 'lead opted out' }

  if (lead.attempts >= config.dialer.maxAttempts) {
    return { ok: false, reason: `reached the ${config.dialer.maxAttempts}-attempt cap` }
  }

  if (lead.nextEligibleAt) {
    const next = DateTime.fromISO(lead.nextEligibleAt, { zone: 'utc' })
    if (next.isValid && next > now) {
      return { ok: false, reason: 'waiting out the retry interval', retryAt: next.toISO() ?? undefined }
    }
  }

  return checkCallWindow(lead.timezone, now)
}

/** Is it a civil hour where the lead lives? */
export function checkCallWindow(timezone: string, now = DateTime.utc()): CallabilityResult {
  const zone = timezone || config.compliance.defaultTimezone
  const local = now.setZone(zone)
  if (!local.isValid) {
    // An unusable zone must not silently become "always callable".
    const fallback = now.setZone(config.compliance.defaultTimezone)
    return windowVerdict(fallback)
  }
  return windowVerdict(local)
}

function windowVerdict(local: DateTime): CallabilityResult {
  const { windowStartMinutes, windowEndMinutes, callableWeekdays } = config.compliance
  // Luxon: 1 = Monday .. 7 = Sunday. Config uses 0 = Sunday .. 6 = Saturday.
  const configWeekday = local.weekday === 7 ? 0 : local.weekday
  const minutes = local.hour * 60 + local.minute

  const dayAllowed = callableWeekdays.includes(configWeekday)
  const inWindow = minutes >= windowStartMinutes && minutes < windowEndMinutes

  if (dayAllowed && inWindow) return { ok: true }

  return {
    ok: false,
    reason: dayAllowed
      ? `outside calling hours (${local.toFormat('h:mm a')} in ${local.zoneName})`
      : `not a calling day (${local.toFormat('cccc')} in ${local.zoneName})`,
    retryAt: nextWindowOpening(local).toUTC().toISO() ?? undefined,
  }
}

/** The next moment the window is open in that zone. */
export function nextWindowOpening(local: DateTime): DateTime {
  const { windowStartMinutes, windowEndMinutes, callableWeekdays } = config.compliance
  let candidate = local
  for (let i = 0; i < 14; i++) {
    const configWeekday = candidate.weekday === 7 ? 0 : candidate.weekday
    if (callableWeekdays.includes(configWeekday)) {
      const minutes = candidate.hour * 60 + candidate.minute
      if (i === 0 && minutes < windowStartMinutes) {
        return candidate.startOf('day').plus({ minutes: windowStartMinutes })
      }
      if (i > 0) return candidate.startOf('day').plus({ minutes: windowStartMinutes })
      if (minutes < windowEndMinutes) return candidate
    }
    candidate = candidate.plus({ days: 1 }).startOf('day')
  }
  return local.plus({ days: 1 })
}

/**
 * Phrases that end the call and write the number to the do-not-call list.
 * Deliberately broad: a false positive costs one lead, a false negative is a violation.
 */
const OPT_OUT_PATTERNS: RegExp[] = [
  /\bdo not call\b/i,
  /\bdon'?t call( me| here| again| back)?\b/i,
  /\bstop calling\b/i,
  /\bquit calling\b/i,
  /\btake me off\b/i,
  /\bremove me\b/i,
  /\btake my (number|name) off\b/i,
  /\bnever call\b/i,
  /\bunsubscribe\b/i,
  /\bopt me out\b/i,
  /\blose my number\b/i,
  /\bdelete my (number|info|details)\b/i,
  /\bno more calls\b/i,
]

export function detectOptOut(text: string): boolean {
  if (!text) return false
  return OPT_OUT_PATTERNS.some((re) => re.test(text))
}

/** Phrases that mean "hand me to a person" — never worth arguing with. */
const HUMAN_REQUEST_PATTERNS: RegExp[] = [
  /\b(real|actual|live) (person|human|agent)\b/i,
  /\btalk to (a|someone|somebody|a real)\b/i,
  /\bspeak (to|with) (a|someone|somebody)\b/i,
  /\bget me a (person|human|manager)\b/i,
  /\bhuman being\b/i,
  /\bput me through\b/i,
  /\bis (there|anyone) (a )?(real )?(person|human)\b/i,
]

export function detectHumanRequest(text: string): boolean {
  if (!text) return false
  return HUMAN_REQUEST_PATTERNS.some((re) => re.test(text))
}

/**
 * The first thing said on every call. The operator can reword it in the campaign
 * script, but the AI disclosure is always prepended — that is the point of it.
 */
export function openingLine(opener: string): string {
  const parts = [config.compliance.aiDisclosure.trim()]
  if (config.compliance.recordCalls) parts.push(config.compliance.recordingNotice.trim())
  parts.push(opener.trim())
  return parts.filter(Boolean).join(' ')
}

export function recordOptOut(phone: string, reason: string, source: 'manual' | 'spoken' | 'import' = 'spoken') {
  store.addDnc({ phone, reason, addedAt: new Date().toISOString(), source })
}

export function complianceSummary() {
  const start = minutesToClock(config.compliance.windowStartMinutes)
  const end = minutesToClock(config.compliance.windowEndMinutes)
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return {
    callWindow: `${start}–${end} local to each lead`,
    callDays: config.compliance.callableWeekdays.map((d) => dayNames[d] ?? '?').join(', '),
    maxAttempts: config.dialer.maxAttempts,
    retryHours: Math.round((config.dialer.retryMinutes / 60) * 10) / 10,
    aiDisclosure: config.compliance.aiDisclosure,
    recording: config.compliance.recordCalls,
    dncCount: store.listDnc().length,
  }
}

function minutesToClock(total: number): string {
  const h = Math.floor(total / 60)
  const m = total % 60
  const suffix = h >= 12 ? 'pm' : 'am'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, '0')}${suffix}`
}
