/**
 * Self-checks for the parts that decide who gets called and when. No test
 * framework — `npm test` runs this file directly.
 *
 * These are the rules that matter if they break: calling hours, opt-out
 * detection, retry timing, and number handling.
 */
import { DateTime } from 'luxon'
import { config } from './config.js'
import { checkCallWindow, detectHumanRequest, detectOptOut, nextWindowOpening, openingLine } from './compliance.js'
import { maskPhone, normalizePhone, phoneKey, timezoneForE164 } from './phone.js'

let failures = 0
let checks = 0

function check(label: string, actual: unknown, expected: unknown) {
  checks++
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (!ok) {
    failures++
    console.error(`  FAIL  ${label}\n        got  ${JSON.stringify(actual)}\n        want ${JSON.stringify(expected)}`)
  }
}

function group(name: string, fn: () => void) {
  console.log(`\n${name}`)
  const before = failures
  fn()
  console.log(`  ${failures === before ? 'ok' : 'FAILURES'}`)
}

/** A known-valid timestamp, so a bad fixture fails loudly rather than silently. */
function zoned(iso: string, zone: string): DateTime<true> {
  const d = DateTime.fromISO(iso, { zone })
  if (!d.isValid) throw new Error(`bad test fixture: ${iso} in ${zone}`)
  return d
}

const at = (iso: string): DateTime<true> => zoned(iso, 'utc')

group('phone numbers', () => {
  check('Jamaican local format', normalizePhone('(876) 555-0123').e164, '+18765550123')
  check('with country code', normalizePhone('1 876 555 0123').e164, '+18765550123')
  check('US number', normalizePhone('+1 212 555 0123').e164, '+12125550123')
  check('international', normalizePhone('+44 20 7946 0958').e164, '+442079460958')
  check('unparseable is rejected', normalizePhone('not a phone').valid, false)
  check('empty is rejected', normalizePhone('').valid, false)
  check('timezone: Jamaica', timezoneForE164('+18765550123'), 'America/Jamaica')
  check('timezone: Eastern', timezoneForE164('+12125550123'), 'America/New_York')
  check('timezone: Pacific', timezoneForE164('+14155550123'), 'America/Los_Angeles')
  check('timezone: UK', timezoneForE164('+442079460958'), 'Europe/London')
  check('unknown area code falls back', timezoneForE164('+19995550123'), config.compliance.defaultTimezone)
  check('mask hides the middle', maskPhone('+18765550123'), '+1 876 •••-0123')
  check('do-not-call key ignores formatting', phoneKey('+1 (876) 555-0123') === phoneKey('8765550123'), true)
})

group('opt-out detection', () => {
  for (const phrase of [
    'take me off your list',
    'DO NOT CALL me again',
    'stop calling',
    "don't call me back",
    'lose my number',
    'remove me from this list',
    'please unsubscribe',
  ]) {
    check(`opt-out: "${phrase}"`, detectOptOut(phrase), true)
  }
  // These are not opt-outs, and treating them as such would throw away good leads.
  for (const phrase of ["I'm not interested right now", 'call me tomorrow', 'yeah I can do Thursday']) {
    check(`not an opt-out: "${phrase}"`, detectOptOut(phrase), false)
  }
  check('asks for a human', detectHumanRequest('can I talk to a real person'), true)
  check('asks to be put through', detectHumanRequest('put me through to someone'), true)
  check('ordinary question is not a handoff', detectHumanRequest('how much does it cost'), false)
})

group('calling window', () => {
  // 2026-08-05 is a Wednesday. Jamaica is UTC-5 year round.
  check('9am local is allowed', checkCallWindow('America/Jamaica', at('2026-08-05T14:00:00Z')).ok, true)
  check('8:59am local is too early', checkCallWindow('America/Jamaica', at('2026-08-05T13:59:00Z')).ok, false)
  check('7:59pm local is allowed', checkCallWindow('America/Jamaica', at('2026-08-06T00:59:00Z')).ok, true)
  check('8pm local is too late', checkCallWindow('America/Jamaica', at('2026-08-06T01:00:00Z')).ok, false)
  check('Sunday is not a calling day', checkCallWindow('America/Jamaica', at('2026-08-09T17:00:00Z')).ok, false)
  // Same instant, different leads: noon Eastern vs 9am Pacific.
  check('noon Eastern is allowed', checkCallWindow('America/New_York', at('2026-08-05T16:00:00Z')).ok, true)
  check('9am Pacific is allowed', checkCallWindow('America/Los_Angeles', at('2026-08-05T16:00:00Z')).ok, true)
  check('6am Pacific is too early', checkCallWindow('America/Los_Angeles', at('2026-08-05T13:00:00Z')).ok, false)
  // An unusable timezone must never read as "always callable".
  check('invalid timezone fails closed', checkCallWindow('Not/AZone', at('2026-08-05T06:00:00Z')).ok, false)

  const reopen = checkCallWindow('America/Los_Angeles', at('2026-08-05T13:00:00Z')).retryAt
  check('blocked call is rescheduled to the window opening', reopen, '2026-08-05T16:00:00.000Z')
  check(
    'after hours rolls to the next morning',
    nextWindowOpening(zoned('2026-08-04T21:00:00', 'America/Jamaica')).toUTC().toISO(),
    '2026-08-05T14:00:00.000Z',
  )
})

group('retry scheduling', () => {
  // Mirrors DialerEngine.nextAttemptAt. A lead who names a time gets that time;
  // anything unparseable waits the standard gap rather than redialing immediately.
  const now = at('2026-08-05T15:00:00Z')
  const nextAttempt = (callbackAt: string | undefined, zone: string): DateTime => {
    const fallback = now.plus({ minutes: config.dialer.retryMinutes })
    if (!callbackAt) return fallback
    const requested = DateTime.fromISO(callbackAt, { zone: zone || config.compliance.defaultTimezone })
    if (!requested.isValid) return fallback
    const floor = now.plus({ minutes: 15 })
    return requested.toUTC() < floor ? fallback : requested.toUTC()
  }
  const minutesOut = (d: DateTime) => Math.round(d.diff(now, 'minutes').minutes)

  check('no callback time uses the standard gap', minutesOut(nextAttempt(undefined, 'America/Jamaica')), config.dialer.retryMinutes)
  check('a named time is honoured', nextAttempt('2026-08-07T14:00:00', 'America/Jamaica').toISO(), '2026-08-07T19:00:00.000Z')
  check('free text falls back instead of dialing now', minutesOut(nextAttempt('Friday afternoon', 'America/Jamaica')), config.dialer.retryMinutes)
  check('a time in the past falls back', minutesOut(nextAttempt('2026-08-04T14:00:00', 'America/Jamaica')), config.dialer.retryMinutes)
  check('too-soon callback falls back', minutesOut(nextAttempt('2026-08-05T10:05:00', 'America/Jamaica')), config.dialer.retryMinutes)
  check('90 minutes out is honoured', minutesOut(nextAttempt('2026-08-05T11:30:00', 'America/Jamaica')), 90)
  check("callback uses the lead's timezone", nextAttempt('2026-08-05T14:00:00', 'America/Los_Angeles').toISO(), '2026-08-05T21:00:00.000Z')
})

group('AI disclosure', () => {
  const line = openingLine('Hi Marcia, calling about your Probox.')
  check('disclosure comes first', line.startsWith(config.compliance.aiDisclosure.trim()), true)
  check('the opener is kept', line.includes('Probox'), true)
  check('an empty opener still discloses', openingLine('').trim(), config.compliance.aiDisclosure.trim())
})

console.log(`\n${checks - failures}/${checks} checks passed`)
if (failures > 0) {
  console.error(`${failures} FAILED`)
  process.exit(1)
}
