import { Router } from 'express'
import { engine } from '../campaign.js'
import { logger } from '../logger.js'
import { store } from '../store.js'
import { outboundTwiml, verifyTwilioSignature } from '../telephony/twilio.js'
import { getSession } from '../voice/session.js'

const log = logger('twiml')
export const twimlRouter = Router()

twimlRouter.use(verifyTwilioSignature)

function callIdOf(req: { query: Record<string, unknown> }): string {
  return String(req.query.callId ?? '')
}

/** Twilio fetches this the moment the call connects; it hands the leg to our voice pipeline. */
twimlRouter.post('/outbound', (req, res) => {
  const callId = callIdOf(req)
  res.type('text/xml').send(outboundTwiml(callId))
})

twimlRouter.post('/status', (req, res) => {
  const callId = callIdOf(req)
  const status = String(req.body?.CallStatus ?? '')
  log.debug('status callback', { callId, status })
  engine.handleCallStatus(callId, status)
  res.sendStatus(204)
})

/** Async answering-machine detection lands here once Twilio has decided. */
twimlRouter.post('/amd', (req, res) => {
  const callId = callIdOf(req)
  const answeredBy = String(req.body?.AnsweredBy ?? '')
  log.info('amd result', { callId, answeredBy })
  void getSession(callId)?.handleAnsweredBy(answeredBy)
  res.sendStatus(204)
})

twimlRouter.post('/recording', (req, res) => {
  const callId = callIdOf(req)
  const url = String(req.body?.RecordingUrl ?? '')
  if (url) store.updateCall(callId, { recordingUrl: `${url}.mp3` })
  res.sendStatus(204)
})
