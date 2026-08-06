import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'
import { config } from './config.js'

/**
 * Best-effort NANP area code -> IANA timezone, used only to decide whether it is a
 * civil hour where the lead lives. Two escape hatches keep this honest:
 *   - a `timezone` column in the sheet always wins
 *   - anything unmapped falls back to DEFAULT_TIMEZONE
 * Area codes do get reassigned and a few straddle zone lines, so treat the window
 * as a courtesy margin, not a legal guarantee.
 */
const ZONE_AREA_CODES: Record<string, number[]> = {
  'America/New_York': [
    202, 203, 207, 212, 215, 216, 220, 223, 227, 229, 234, 240, 252, 260, 267, 272, 276, 301, 302, 304, 305, 309,
    315, 317, 321, 326, 330, 332, 336, 339, 347, 351, 352, 380, 386, 401, 404, 407, 410, 412, 413, 419, 423, 434,
    440, 443, 445, 463, 470, 475, 478, 484, 502, 508, 513, 516, 517, 518, 540, 551, 561, 567, 570, 571, 574, 578,
    582, 585, 586, 603, 606, 607, 609, 610, 614, 616, 617, 619, 626, 631, 636, 640, 646, 656, 657, 659, 667, 678,
    680, 681, 689, 703, 704, 706, 716, 717, 718, 724, 727, 732, 734, 740, 743, 754, 757, 762, 765, 770, 771, 772,
    774, 781, 786, 802, 803, 804, 810, 812, 813, 814, 826, 828, 835, 838, 839, 840, 843, 845, 848, 854, 856, 857,
    859, 862, 863, 864, 865, 878, 904, 908, 910, 912, 914, 917, 919, 929, 930, 934, 937, 941, 943, 947, 948, 954,
    959, 971, 973, 978, 980, 984, 989,
    // Ontario + Quebec
    226, 249, 289, 343, 365, 367, 382, 416, 418, 437, 438, 450, 468, 514, 519, 548, 579, 581, 613, 647, 683, 705,
    742, 807, 819, 873, 905, 942,
  ],
  'America/Chicago': [
    205, 210, 214, 217, 218, 224, 225, 228, 251, 254, 256, 262, 274, 281, 309, 312, 314, 316, 318, 319, 320, 325,
    327, 331, 334, 337, 346, 361, 402, 405, 409, 414, 417, 430, 432, 447, 458, 469, 479, 501, 504, 507, 512, 515,
    531, 534, 539, 557, 563, 572, 573, 580, 601, 605, 608, 612, 615, 618, 620, 629, 630, 641, 651, 660, 662, 682,
    701, 708, 712, 713, 715, 726, 730, 731, 737, 763, 769, 773, 779, 785, 806, 815, 816, 817, 830, 832, 847, 850,
    861, 870, 872, 901, 903, 913, 918, 920, 925, 931, 936, 940, 945, 952, 956, 972, 975, 979, 985,
    // Manitoba
    204, 431,
  ],
  'America/Regina': [306, 639],
  'America/Denver': [
    303, 307, 308, 368, 385, 403, 406, 435, 505, 575, 587, 719, 720, 780, 801, 825, 970, 983,
  ],
  'America/Phoenix': [480, 520, 602, 623, 928],
  'America/Boise': [208, 986],
  'America/Los_Angeles': [
    206, 209, 213, 236, 250, 253, 279, 310, 323, 341, 350, 360, 408, 415, 424, 425, 442, 503, 509, 510, 530, 541,
    559, 562, 564, 604, 628, 650, 661, 669, 672, 702, 707, 714, 725, 747, 760, 775, 778, 805, 818, 820, 831, 858,
    909, 916, 935, 949, 951, 971,
  ],
  'America/Anchorage': [907],
  'Pacific/Honolulu': [808],
  // Caribbean + territories
  'America/Jamaica': [876, 658],
  'America/Nassau': [242],
  'Atlantic/Bermuda': [441],
  'America/Puerto_Rico': [787, 939, 340, 284, 264, 268, 246, 473, 664, 721, 758, 767, 784, 869, 1721],
  'America/Santo_Domingo': [809, 829, 849],
  'America/Port_of_Spain': [868],
  'America/Grand_Turk': [649],
  'America/Cayman': [345],
  'Pacific/Guam': [671, 670],
  'Pacific/Pago_Pago': [684],
}

const AREA_CODE_TO_ZONE = new Map<number, string>()
for (const [zone, codes] of Object.entries(ZONE_AREA_CODES)) {
  for (const code of codes) if (!AREA_CODE_TO_ZONE.has(code)) AREA_CODE_TO_ZONE.set(code, zone)
}

/** Country calling code -> a representative zone, for non-NANP numbers. */
const COUNTRY_ZONE: Record<string, string> = {
  '44': 'Europe/London',
  '353': 'Europe/Dublin',
  '33': 'Europe/Paris',
  '49': 'Europe/Berlin',
  '34': 'Europe/Madrid',
  '39': 'Europe/Rome',
  '31': 'Europe/Amsterdam',
  '52': 'America/Mexico_City',
  '55': 'America/Sao_Paulo',
  '54': 'America/Argentina/Buenos_Aires',
  '57': 'America/Bogota',
  '61': 'Australia/Sydney',
  '64': 'Pacific/Auckland',
  '91': 'Asia/Kolkata',
  '81': 'Asia/Tokyo',
  '65': 'Asia/Singapore',
  '27': 'Africa/Johannesburg',
  '234': 'Africa/Lagos',
  '254': 'Africa/Nairobi',
}

export interface NormalizedPhone {
  e164: string
  valid: boolean
  timezone: string
  /** Mobile / fixed line when the library can tell — useful for pacing decisions. */
  type?: string
}

/**
 * Turn whatever the sheet holds — `(876) 555-0123`, `876-555-0123`, `18765550123` —
 * into E.164, and guess the lead's timezone.
 */
export function normalizePhone(raw: string, defaultCountry: CountryCode = 'JM'): NormalizedPhone {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return { e164: '', valid: false, timezone: config.compliance.defaultTimezone }

  const parsed = parsePhoneNumberFromString(trimmed, defaultCountry)
  if (!parsed || !parsed.isValid()) {
    return { e164: '', valid: false, timezone: config.compliance.defaultTimezone }
  }

  const e164 = parsed.number
  return {
    e164,
    valid: true,
    timezone: timezoneForE164(e164),
    type: parsed.getType(),
  }
}

export function timezoneForE164(e164: string): string {
  const digits = e164.replace(/\D/g, '')
  if (digits.startsWith('1') && digits.length === 11) {
    const area = Number(digits.slice(1, 4))
    const zone = AREA_CODE_TO_ZONE.get(area)
    if (zone) return zone
    return config.compliance.defaultTimezone
  }
  for (let len = 3; len >= 1; len--) {
    const cc = digits.slice(0, len)
    const zone = COUNTRY_ZONE[cc]
    if (zone) return zone
  }
  return config.compliance.defaultTimezone
}

/** `+18765550123` -> `+1 876 •••-0123`. Full numbers stay server-side. */
export function maskPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '')
  if (digits.length < 6) return '•••'
  const last4 = digits.slice(-4)
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 ${digits.slice(1, 4)} •••-${last4}`
  }
  const head = digits.slice(0, digits.length - 4)
  const prefix = head.length > 4 ? head.slice(0, head.length - 3) : head
  return `+${prefix} •••-${last4}`
}

/** Digits-only key so `+1 876 555 0123` and `8765550123` hit the same DNC row. */
export function phoneKey(value: string): string {
  const digits = (value ?? '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) return digits.slice(1)
  return digits
}
