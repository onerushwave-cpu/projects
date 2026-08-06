import { createServer } from 'node:http'
import cors from 'cors'
import express from 'express'
import { WebSocketServer } from 'ws'
import { engine } from './campaign.js'
import { config, features, missingForDialing } from './config.js'
import { logger } from './logger.js'
import { apiRouter } from './routes/api.js'
import { twimlRouter } from './routes/twiml.js'
import { flushWriteBacks } from './sheets.js'
import { store } from './store.js'
import { attachMediaStream } from './voice/session.js'

const log = logger('server')

const app = express()
app.disable('x-powered-by')

app.use(
  cors({
    origin: config.corsOrigins.length ? config.corsOrigins : true,
    credentials: false,
  }),
)

// Twilio posts form-encoded webhooks; the dashboard posts JSON.
app.use('/twiml', express.urlencoded({ extended: false }), twimlRouter)
app.use('/api', express.json({ limit: '1mb' }), apiRouter)

app.get('/health', (_req, res) => {
  res.json({ ok: true, features, missing: missingForDialing() })
})

const server = createServer(app)

/** Twilio Media Streams connect here — one socket per call leg. */
const wss = new WebSocketServer({ noServer: true })
wss.on('connection', (ws) => attachMediaStream(ws))

server.on('upgrade', (req, socket, head) => {
  if (!req.url?.startsWith('/media')) {
    socket.destroy()
    return
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
})

server.listen(config.port, () => {
  log.info(`dialer listening on :${config.port}`, {
    publicBaseUrl: config.publicBaseUrl || '(not set)',
    features,
  })
  const missing = missingForDialing()
  if (missing.length) {
    log.warn('running in setup mode — these are still needed before calls can be placed', { missing })
  }
  engine.startLoop()
})

async function shutdown(signal: string) {
  log.info(`${signal} received, shutting down`)
  engine.stopLoop()
  try {
    await flushWriteBacks()
  } catch {
    /* best effort */
  }
  store.saveNow()
  server.close(() => process.exit(0))
  // Don't hang forever on a stuck socket.
  setTimeout(() => process.exit(0), 8000).unref()
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
