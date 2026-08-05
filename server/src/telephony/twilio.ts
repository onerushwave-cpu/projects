import twilio from 'twilio'
import type { Request, Response, NextFunction } from 'express'
import { config, features } from '../config.js'
import { logger } from '../logger.js'

const log = logger('twilio')

let client: twilio.Twilio | null = null

export function twilioClient(): twilio.Twilio {
  if (!client) {
    if (!features.telephony) throw new Error('Twilio is not configured')
    client = twilio(config.twilio.accountSid, config.twilio.authToken)
  }
  return client
}

let fromCursor = 0
/** Rotate caller IDs so one number does not carry the whole campaign. */
export function nextFromNumber(): string {
  const pool = config.twilio.fromNumbers
  if (pool.length === 0) throw new Error('No TWILIO_FROM_NUMBERS configured')
  const value = pool[fromCursor % pool.length]!
  fromCursor++
  return value
}

export interface PlaceCallOptions {
  to: string
  from: string
  /** Our own call record id, threaded through TwiML into the media stream. */
  callId: string
}

export async function placeCall(opts: PlaceCallOptions): Promise<string> {
  const base = config.publicBaseUrl
  const params = new URLSearchParams({ callId: opts.callId })

  const call = await twilioClient().calls.create({
    to: opts.to,
    from: opts.from,
    url: `${base}/twiml/outbound?${params}`,
    method: 'POST',
    statusCallback: `${base}/twiml/status?${params}`,
    statusCallbackMethod: 'POST',
    statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
    timeout: config.twilio.ringTimeout,
    ...(config.twilio.machineDetection
      ? {
          machineDetection: 'DetectMessageEnd' as const,
          // Async so the media stream starts immediately instead of waiting on AMD.
          asyncAmd: 'true',
          asyncAmdStatusCallback: `${base}/twiml/amd?${params}`,
          asyncAmdStatusCallbackMethod: 'POST' as const,
        }
      : {}),
    ...(config.compliance.recordCalls
      ? {
          record: true,
          recordingStatusCallback: `${base}/twiml/recording?${params}`,
          recordingStatusCallbackMethod: 'POST' as const,
        }
      : {}),
  })

  log.info('call placed', { callId: opts.callId, sid: call.sid })
  return call.sid
}

/** TwiML that hands the call to our realtime voice pipeline. */
export function outboundTwiml(callId: string): string {
  const VoiceResponse = twilio.twiml.VoiceResponse
  const response = new VoiceResponse()
  const connect = response.connect()
  const stream = connect.stream({ url: `${config.publicWsUrl}/media` })
  stream.parameter({ name: 'callId', value: callId })
  return response.toString()
}

/** TwiML that bridges the caller to a human. */
export function transferTwiml(message: string): string {
  const VoiceResponse = twilio.twiml.VoiceResponse
  const response = new VoiceResponse()
  if (message) response.say({ voice: 'Polly.Joanna' }, message)
  if (config.twilio.transferTo) {
    response.dial({ callerId: config.twilio.fromNumbers[0] }, config.twilio.transferTo)
  } else {
    response.say({ voice: 'Polly.Joanna' }, 'Sorry, no one is available right now. Someone will call you back shortly.')
    response.hangup()
  }
  return response.toString()
}

export async function redirectToTransfer(callSid: string, message: string): Promise<void> {
  await twilioClient()
    .calls(callSid)
    .update({ twiml: transferTwiml(message) })
}

export async function hangUp(callSid: string): Promise<void> {
  try {
    await twilioClient().calls(callSid).update({ status: 'completed' })
  } catch (err) {
    // Already over on Twilio's side is a perfectly normal race, not an error.
    log.debug('hangup ignored', { sid: callSid, err: String(err) })
  }
}

/**
 * Twilio signs every webhook. Without this check anyone who learns your URL can
 * drive your dialer, so it stays on unless explicitly disabled for local testing.
 */
export function verifyTwilioSignature(req: Request, res: Response, next: NextFunction) {
  if (!config.twilio.validateSignature) return next()
  const signature = req.header('X-Twilio-Signature')
  const url = `${config.publicBaseUrl}${req.originalUrl}`
  const valid =
    typeof signature === 'string' &&
    twilio.validateRequest(config.twilio.authToken, signature, url, (req.body ?? {}) as Record<string, string>)
  if (!valid) {
    log.warn('rejected unsigned webhook', { path: req.path })
    res.status(403).send('invalid signature')
    return
  }
  next()
}
