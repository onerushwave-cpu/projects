import { Router, type Request, type Response, type NextFunction } from 'express'
import { DEFAULT_SCRIPT, engine } from '../campaign.js'
import { complianceSummary } from '../compliance.js'
import { config, features, missingForDialing } from '../config.js'
import { logger } from '../logger.js'
import { phoneKey } from '../phone.js'
import { describeSheet, flushWriteBacks } from '../sheets.js'
import { store } from '../store.js'
import { listVoices } from '../voice/tts.js'
import { liveSessionCount } from '../voice/session.js'

const log = logger('api')
export const apiRouter = Router()

/** Shared-secret auth. Skipped only when no token is set (local development). */
function requireToken(req: Request, res: Response, next: NextFunction) {
  if (!config.apiToken) return next()
  const header = req.header('Authorization') ?? ''
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : ''
  // EventSource cannot send headers, so the stream endpoint accepts ?token=.
  const token = bearer || String(req.query.token ?? '')
  if (token !== config.apiToken) {
    res.status(401).json({ error: 'unauthorized' })
    return
  }
  next()
}

apiRouter.use(requireToken)

/** Route params inside `wrap` lose their literal typing, so read them through this. */
const param = (req: Request, key: string): string => String(req.params[key] ?? '')

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response) => {
    fn(req, res).catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err)
      log.error('request failed', { path: req.path, err: message })
      if (!res.headersSent) res.status(500).json({ error: message })
    })
  }

/* ------------------------------------------------------------------ status */

apiRouter.get('/status', (_req, res) => {
  res.json({
    ok: true,
    features,
    missing: missingForDialing(),
    compliance: complianceSummary(),
    dialer: {
      maxConcurrent: config.dialer.maxConcurrent,
      pacingSeconds: config.dialer.pacingSeconds,
      maxCallSeconds: config.dialer.maxCallSeconds,
      liveCalls: liveSessionCount(),
    },
    voice: { voiceId: config.tts.voiceId, model: config.tts.modelId },
    defaultScript: DEFAULT_SCRIPT,
  })
})

apiRouter.get(
  '/sheet',
  wrap(async (req, res) => {
    const id = String(req.query.spreadsheetId ?? config.sheets.spreadsheetId)
    res.json(await describeSheet(id))
  }),
)

apiRouter.get(
  '/voices',
  wrap(async (_req, res) => {
    res.json({ voices: await listVoices() })
  }),
)

/* --------------------------------------------------------------- campaigns */

apiRouter.get('/campaigns', (_req, res) => {
  res.json({ campaigns: store.listCampaigns() })
})

apiRouter.post(
  '/campaigns',
  wrap(async (req, res) => {
    const { name, script, spreadsheetId, tabName } = req.body ?? {}
    if (!name) {
      res.status(400).json({ error: 'name is required' })
      return
    }
    const campaign = await engine.createCampaign({ name, script, spreadsheetId, tabName })
    res.status(201).json({ campaign })
  }),
)

apiRouter.get('/campaigns/:id', (req, res) => {
  const campaign = store.getCampaign(req.params.id)
  if (!campaign) {
    res.status(404).json({ error: 'not found' })
    return
  }
  res.json({ campaign, leads: store.listLeads(campaign.id), calls: store.listCalls(campaign.id, 50) })
})

apiRouter.patch('/campaigns/:id', (req, res) => {
  const campaign = store.getCampaign(req.params.id)
  if (!campaign) {
    res.status(404).json({ error: 'not found' })
    return
  }
  const { name, script, sheet } = req.body ?? {}
  const updated = store.updateCampaign(campaign.id, {
    ...(name ? { name } : {}),
    ...(script ? { script: { ...campaign.script, ...script } } : {}),
    ...(sheet ? { sheet: { ...campaign.sheet, ...sheet } } : {}),
  })
  res.json({ campaign: updated })
})

apiRouter.delete('/campaigns/:id', (req, res) => {
  engine.stop(req.params.id)
  store.deleteCampaign(req.params.id)
  res.sendStatus(204)
})

apiRouter.post(
  '/campaigns/:id/sync',
  wrap(async (req, res) => {
    const id = param(req, 'id')
    const result = await engine.syncLeads(id)
    res.json({ ...result, leads: store.listLeads(id) })
  }),
)

apiRouter.post('/campaigns/:id/start', (req, res) => {
  const missing = missingForDialing()
  if (missing.length) {
    res.status(409).json({ error: 'dialer is not fully configured', missing })
    return
  }
  try {
    res.json({ campaign: engine.start(req.params.id) })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) })
  }
})

apiRouter.post('/campaigns/:id/pause', (req, res) => {
  res.json({ campaign: engine.pause(req.params.id) })
})

apiRouter.post('/campaigns/:id/stop', (req, res) => {
  res.json({ campaign: engine.stop(req.params.id) })
})

apiRouter.get('/campaigns/:id/leads', (req, res) => {
  res.json({ leads: store.listLeads(req.params.id) })
})

apiRouter.post(
  '/campaigns/:id/leads/:leadId/call',
  wrap(async (req, res) => {
    const result = await engine.dialNow(param(req, 'id'), param(req, 'leadId'))
    res.status(result.ok ? 202 : 409).json(result)
  }),
)

/** Ring your own phone with this campaign's script — always do this before a real run. */
apiRouter.post(
  '/campaigns/:id/test-call',
  wrap(async (req, res) => {
    const { phone, name } = req.body ?? {}
    if (!phone) {
      res.status(400).json({ error: 'phone is required' })
      return
    }
    const result = await engine.dialTest(param(req, 'id'), String(phone), String(name ?? 'Test call'))
    res.status(result.ok ? 202 : 409).json(result)
  }),
)

/* ------------------------------------------------------------------ calls */

apiRouter.get('/calls', (req, res) => {
  const campaignId = req.query.campaignId ? String(req.query.campaignId) : undefined
  const limit = Math.min(Number(req.query.limit) || 50, 200)
  res.json({ calls: store.listCalls(campaignId, limit), live: store.liveCalls() })
})

apiRouter.get('/calls/:id', (req, res) => {
  const call = store.getCall(req.params.id)
  if (!call) {
    res.status(404).json({ error: 'not found' })
    return
  }
  res.json({ call })
})

/* -------------------------------------------------------------------- dnc */

apiRouter.get('/dnc', (_req, res) => {
  res.json({ entries: store.listDnc() })
})

apiRouter.post('/dnc', (req, res) => {
  const { phone, reason } = req.body ?? {}
  if (!phone) {
    res.status(400).json({ error: 'phone is required' })
    return
  }
  store.addDnc({ phone: String(phone), reason: String(reason ?? 'Added manually'), addedAt: new Date().toISOString(), source: 'manual' })
  res.status(201).json({ ok: true })
})

apiRouter.delete('/dnc/:phone', (req, res) => {
  store.removeDnc(phoneKey(req.params.phone))
  res.sendStatus(204)
})

apiRouter.post(
  '/flush',
  wrap(async (_req, res) => {
    await flushWriteBacks()
    res.json({ ok: true })
  }),
)

/* ------------------------------------------------------------------ stream */

/** Server-sent events: campaign stats, call state and live transcript turns. */
apiRouter.get('/events', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  res.write(': connected\n\n')

  const send = (type: string, payload: unknown) => {
    res.write(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`)
  }

  const onCampaign = (c: unknown) => send('campaign', c)
  const onCall = (c: unknown) => send('call', c)
  const onTranscript = (t: unknown) => send('transcript', t)
  const onLead = (l: unknown) => send('lead', l)

  store.on('campaign', onCampaign)
  store.on('call', onCall)
  store.on('transcript', onTranscript)
  store.on('lead', onLead)

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25_000)
  heartbeat.unref?.()

  req.on('close', () => {
    clearInterval(heartbeat)
    store.off('campaign', onCampaign)
    store.off('call', onCall)
    store.off('transcript', onTranscript)
    store.off('lead', onLead)
  })
})
