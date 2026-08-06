import 'dotenv/config'
import { readFileSync } from 'node:fs'

function str(key: string, fallback?: string): string {
  const v = process.env[key]?.trim()
  if (v) return v
  if (fallback !== undefined) return fallback
  return ''
}

function num(key: string, fallback: number): number {
  const v = Number(process.env[key])
  return Number.isFinite(v) ? v : fallback
}

function bool(key: string, fallback = false): boolean {
  const v = process.env[key]?.trim().toLowerCase()
  if (v === undefined || v === '') return fallback
  return v === '1' || v === 'true' || v === 'yes' || v === 'on'
}

function list(key: string): string[] {
  return str(key)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** `HH:MM` -> minutes since local midnight. */
export function parseClock(value: string, fallbackMinutes: number): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!m) return fallbackMinutes
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return fallbackMinutes
  return h * 60 + min
}

/**
 * The service account can be supplied three ways, in priority order:
 *   GOOGLE_SERVICE_ACCOUNT_JSON   raw JSON, or base64 of the JSON
 *   GOOGLE_APPLICATION_CREDENTIALS  path to the key file (also read by google-auth-library)
 *   (nothing)                     -> Sheets features stay disabled
 */
function loadServiceAccount(): { client_email: string; private_key: string } | null {
  const inline = str('GOOGLE_SERVICE_ACCOUNT_JSON')
  const raw = (() => {
    if (inline) {
      if (inline.startsWith('{')) return inline
      try {
        return Buffer.from(inline, 'base64').toString('utf8')
      } catch {
        return ''
      }
    }
    const path = str('GOOGLE_APPLICATION_CREDENTIALS')
    if (!path) return ''
    try {
      return readFileSync(path, 'utf8')
    } catch {
      return ''
    }
  })()
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { client_email?: string; private_key?: string }
    if (!parsed.client_email || !parsed.private_key) return null
    // Env vars commonly carry the key with literal \n sequences.
    return { client_email: parsed.client_email, private_key: parsed.private_key.replace(/\\n/g, '\n') }
  } catch {
    return null
  }
}

const publicBaseUrl = str('PUBLIC_BASE_URL').replace(/\/+$/, '')

export const config = {
  port: num('PORT', 8787),
  /** Public https origin Twilio can reach (ngrok/Cloudflare tunnel in dev). */
  publicBaseUrl,
  /** wss:// origin derived from the public base url, used for Media Streams. */
  publicWsUrl: publicBaseUrl.replace(/^http/, 'ws'),
  /** Shared bearer token the dashboard sends on every API call. */
  apiToken: str('API_TOKEN'),
  corsOrigins: list('CORS_ORIGINS'),
  dataDir: str('DATA_DIR', '.data'),

  twilio: {
    accountSid: str('TWILIO_ACCOUNT_SID'),
    authToken: str('TWILIO_AUTH_TOKEN'),
    /** Caller ID(s). More than one number spreads volume; the dialer rotates them. */
    fromNumbers: list('TWILIO_FROM_NUMBERS').length ? list('TWILIO_FROM_NUMBERS') : list('TWILIO_FROM_NUMBER'),
    /** Number a live handoff rings. Leave empty to disable transfers. */
    transferTo: str('TWILIO_TRANSFER_TO'),
    /** Twilio answering-machine detection. Costs a little, saves a lot of voicemail. */
    machineDetection: bool('TWILIO_MACHINE_DETECTION', true),
    /** Seconds of ringing before the attempt is abandoned. */
    ringTimeout: num('TWILIO_RING_TIMEOUT', 25),
    /** Validate the X-Twilio-Signature header on webhooks (leave on in production). */
    validateSignature: bool('TWILIO_VALIDATE_SIGNATURE', true),
  },

  sheets: {
    serviceAccount: loadServiceAccount(),
    spreadsheetId: str('SHEET_ID'),
    /** Tab holding the leads. The header row is read from row 1. */
    tabName: str('SHEET_TAB', 'Leads'),
    /** Write outcomes back into the sheet as calls complete. */
    writeBack: bool('SHEET_WRITE_BACK', true),
    /** Re-read the sheet on this cadence while a campaign runs (seconds, 0 = off). */
    pollSeconds: num('SHEET_POLL_SECONDS', 120),
  },

  llm: {
    apiKey: str('ANTHROPIC_API_KEY'),
    model: str('ANTHROPIC_MODEL', 'claude-sonnet-5'),
    maxTokens: num('ANTHROPIC_MAX_TOKENS', 300),
  },

  stt: {
    apiKey: str('DEEPGRAM_API_KEY'),
    model: str('DEEPGRAM_MODEL', 'nova-3'),
    /** Silence (ms) that closes an utterance. Lower = snappier, more interruptions. */
    endpointingMs: num('DEEPGRAM_ENDPOINTING_MS', 300),
    utteranceEndMs: num('DEEPGRAM_UTTERANCE_END_MS', 1000),
  },

  tts: {
    apiKey: str('ELEVENLABS_API_KEY'),
    /** The cloned/custom voice. Create it in ElevenLabs, paste the voice id here. */
    voiceId: str('ELEVENLABS_VOICE_ID'),
    modelId: str('ELEVENLABS_MODEL_ID', 'eleven_flash_v2_5'),
    stability: num('ELEVENLABS_STABILITY', 0.45),
    similarityBoost: num('ELEVENLABS_SIMILARITY', 0.8),
    style: num('ELEVENLABS_STYLE', 0.35),
    speed: num('ELEVENLABS_SPEED', 1),
    useSpeakerBoost: bool('ELEVENLABS_SPEAKER_BOOST', true),
  },

  dialer: {
    /** Calls in flight at once. Keep at/below your agent capacity for transfers. */
    maxConcurrent: num('DIALER_MAX_CONCURRENT', 3),
    /** Seconds between placing calls, so you never machine-gun a carrier. */
    pacingSeconds: num('DIALER_PACING_SECONDS', 8),
    maxAttempts: num('DIALER_MAX_ATTEMPTS', 3),
    retryMinutes: num('DIALER_RETRY_MINUTES', 240),
    /** Hard cap on a single conversation before the dialer hangs up. */
    maxCallSeconds: num('DIALER_MAX_CALL_SECONDS', 300),
  },

  compliance: {
    /** Local-time window for the *lead's* timezone, not yours. */
    windowStartMinutes: parseClock(str('CALL_WINDOW_START', '09:00'), 9 * 60),
    windowEndMinutes: parseClock(str('CALL_WINDOW_END', '20:00'), 20 * 60),
    /** 0 = Sunday ... 6 = Saturday. Default: Monday-Saturday. */
    callableWeekdays: (list('CALL_WEEKDAYS').length ? list('CALL_WEEKDAYS') : ['1', '2', '3', '4', '5', '6']).map(Number),
    defaultTimezone: str('DEFAULT_TIMEZONE', 'America/Jamaica'),
    /** Spoken before anything else on every call. Editable, not removable. */
    aiDisclosure: str(
      'AI_DISCLOSURE',
      'Quick heads up — this is an A.I. assistant calling on behalf of IrieAuto.',
    ),
    recordCalls: bool('RECORD_CALLS', false),
    recordingNotice: str(
      'RECORDING_NOTICE',
      'This call is recorded for quality.',
    ),
  },
} as const

export type Config = typeof config

/** Feature gates — the server boots without every integration so you can wire it up one piece at a time. */
export const features = {
  sheets: Boolean(config.sheets.serviceAccount && config.sheets.spreadsheetId),
  telephony: Boolean(config.twilio.accountSid && config.twilio.authToken && config.twilio.fromNumbers.length),
  llm: Boolean(config.llm.apiKey),
  stt: Boolean(config.stt.apiKey),
  tts: Boolean(config.tts.apiKey && config.tts.voiceId),
  publicUrl: Boolean(config.publicBaseUrl),
}

export function missingForDialing(): string[] {
  const missing: string[] = []
  if (!features.publicUrl) missing.push('PUBLIC_BASE_URL')
  if (!features.telephony) missing.push('TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM_NUMBERS')
  if (!features.sheets) missing.push('GOOGLE_SERVICE_ACCOUNT_JSON / SHEET_ID')
  if (!features.llm) missing.push('ANTHROPIC_API_KEY')
  if (!features.stt) missing.push('DEEPGRAM_API_KEY')
  if (!features.tts) missing.push('ELEVENLABS_API_KEY / ELEVENLABS_VOICE_ID')
  return missing
}
