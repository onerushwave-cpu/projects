import { EventEmitter } from 'node:events'
import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { config } from './config.js'
import { logger } from './logger.js'
import { phoneKey } from './phone.js'
import { emptyStats, type Campaign, type CallRecord, type DncEntry, type Lead } from './types.js'

const log = logger('store')

interface Snapshot {
  version: 1
  campaigns: Campaign[]
  leads: Record<string, Lead[]>
  calls: CallRecord[]
  dnc: DncEntry[]
}

/**
 * Small JSON-file store. The Google Sheet remains the system of record for leads;
 * this only has to survive a restart mid-campaign, so a debounced atomic snapshot
 * beats pulling in a database engine.
 */
class Store extends EventEmitter {
  private campaigns = new Map<string, Campaign>()
  private leads = new Map<string, Map<string, Lead>>()
  private calls = new Map<string, CallRecord>()
  private dnc = new Map<string, DncEntry>()
  private saveTimer: NodeJS.Timeout | null = null
  private readonly file: string

  constructor() {
    super()
    this.setMaxListeners(0)
    mkdirSync(config.dataDir, { recursive: true })
    this.file = join(config.dataDir, 'dialer.json')
    this.load()
  }

  private load() {
    if (!existsSync(this.file)) return
    try {
      const snap = JSON.parse(readFileSync(this.file, 'utf8')) as Snapshot
      for (const c of snap.campaigns ?? []) {
        // A campaign can never resume as "running" — the call legs died with the process.
        this.campaigns.set(c.id, { ...c, state: c.state === 'running' ? 'paused' : c.state })
      }
      for (const [campaignId, leads] of Object.entries(snap.leads ?? {})) {
        this.leads.set(campaignId, new Map(leads.map((l) => [l.id, l.status === 'calling' ? { ...l, status: 'queued' } : l])))
      }
      for (const call of snap.calls ?? []) {
        this.calls.set(call.id, call.status === 'in_progress' ? { ...call, status: 'failed', error: 'server restarted' } : call)
      }
      for (const entry of snap.dnc ?? []) this.dnc.set(phoneKey(entry.phone), entry)
      log.info('state restored', {
        campaigns: this.campaigns.size,
        calls: this.calls.size,
        dnc: this.dnc.size,
      })
    } catch (err) {
      log.error('could not read snapshot, starting empty', { err: String(err) })
    }
  }

  /** Debounced so a burst of transcript turns costs one write. */
  private scheduleSave() {
    if (this.saveTimer) return
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      this.saveNow()
    }, 750)
    this.saveTimer.unref?.()
  }

  saveNow() {
    const snap: Snapshot = {
      version: 1,
      campaigns: [...this.campaigns.values()],
      leads: Object.fromEntries([...this.leads.entries()].map(([id, m]) => [id, [...m.values()]])),
      // Keep the tail — transcripts are the bulky part and old ones live in the sheet.
      calls: [...this.calls.values()].slice(-500),
      dnc: [...this.dnc.values()],
    }
    try {
      const tmp = `${this.file}.tmp`
      writeFileSync(tmp, JSON.stringify(snap), 'utf8')
      renameSync(tmp, this.file)
    } catch (err) {
      log.error('snapshot write failed', { err: String(err) })
    }
  }

  /* ------------------------------------------------------------- campaigns */

  listCampaigns(): Campaign[] {
    return [...this.campaigns.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  getCampaign(id: string): Campaign | undefined {
    return this.campaigns.get(id)
  }

  putCampaign(campaign: Campaign) {
    this.campaigns.set(campaign.id, campaign)
    this.scheduleSave()
    this.emit('campaign', campaign)
  }

  updateCampaign(id: string, patch: Partial<Campaign>): Campaign | undefined {
    const existing = this.campaigns.get(id)
    if (!existing) return undefined
    const next = { ...existing, ...patch }
    this.campaigns.set(id, next)
    this.scheduleSave()
    this.emit('campaign', next)
    return next
  }

  deleteCampaign(id: string) {
    this.campaigns.delete(id)
    this.leads.delete(id)
    this.scheduleSave()
  }

  /* ----------------------------------------------------------------- leads */

  setLeads(campaignId: string, leads: Lead[]) {
    const existing = this.leads.get(campaignId)
    const merged = new Map<string, Lead>()
    for (const lead of leads) {
      const prior = existing?.get(lead.id)
      // A re-sync must not undo dialing progress already made on a row.
      merged.set(lead.id, prior ? { ...lead, status: prior.status, attempts: prior.attempts, lastAttemptAt: prior.lastAttemptAt, nextEligibleAt: prior.nextEligibleAt, outcome: prior.outcome } : lead)
    }
    this.leads.set(campaignId, merged)
    this.scheduleSave()
    this.emit('leads', campaignId)
  }

  listLeads(campaignId: string): Lead[] {
    return [...(this.leads.get(campaignId)?.values() ?? [])].sort((a, b) => a.rowNumber - b.rowNumber)
  }

  getLead(campaignId: string, leadId: string): Lead | undefined {
    return this.leads.get(campaignId)?.get(leadId)
  }

  updateLead(campaignId: string, leadId: string, patch: Partial<Lead>): Lead | undefined {
    const map = this.leads.get(campaignId)
    const lead = map?.get(leadId)
    if (!map || !lead) return undefined
    const next = { ...lead, ...patch }
    map.set(leadId, next)
    this.scheduleSave()
    this.emit('lead', { campaignId, lead: next })
    return next
  }

  /* ----------------------------------------------------------------- calls */

  putCall(call: CallRecord) {
    this.calls.set(call.id, call)
    this.pruneCalls()
    this.scheduleSave()
    this.emit('call', call)
  }

  /**
   * Transcripts are the bulky part of a campaign and the sheet already has the
   * outcomes, so keep a rolling window in memory rather than every call ever made.
   */
  private pruneCalls() {
    const limit = 500
    if (this.calls.size <= limit) return
    for (const [id, call] of this.calls) {
      if (this.calls.size <= limit) break
      if (call.status === 'in_progress') continue // never evict a live call
      this.calls.delete(id)
    }
  }

  updateCall(id: string, patch: Partial<CallRecord>): CallRecord | undefined {
    const existing = this.calls.get(id)
    if (!existing) return undefined
    const next = { ...existing, ...patch }
    this.calls.set(id, next)
    this.scheduleSave()
    this.emit('call', next)
    return next
  }

  appendTranscript(id: string, turn: CallRecord['transcript'][number]) {
    const call = this.calls.get(id)
    if (!call) return
    call.transcript.push(turn)
    this.scheduleSave()
    this.emit('transcript', { callId: id, turn })
  }

  getCall(id: string): CallRecord | undefined {
    return this.calls.get(id)
  }

  findCallBySid(sid: string): CallRecord | undefined {
    for (const call of this.calls.values()) if (call.providerCallSid === sid) return call
    return undefined
  }

  listCalls(campaignId?: string, limit = 100): CallRecord[] {
    const all = [...this.calls.values()]
      .filter((c) => !campaignId || c.campaignId === campaignId)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    return all.slice(0, limit)
  }

  liveCalls(): CallRecord[] {
    return [...this.calls.values()].filter((c) => c.status === 'in_progress')
  }

  /* ------------------------------------------------------------------- dnc */

  isDnc(phone: string): boolean {
    return this.dnc.has(phoneKey(phone))
  }

  addDnc(entry: DncEntry) {
    const key = phoneKey(entry.phone)
    if (!key) return
    this.dnc.set(key, entry)
    this.scheduleSave()
    this.emit('dnc', entry)
    log.info('added to do-not-call list', { source: entry.source })
  }

  removeDnc(phone: string) {
    this.dnc.delete(phoneKey(phone))
    this.scheduleSave()
  }

  listDnc(): DncEntry[] {
    return [...this.dnc.values()].sort((a, b) => b.addedAt.localeCompare(a.addedAt))
  }

  /* ----------------------------------------------------------------- stats */

  recomputeStats(campaignId: string) {
    const campaign = this.campaigns.get(campaignId)
    if (!campaign) return
    const leads = this.listLeads(campaignId)
    const calls = [...this.calls.values()].filter((c) => c.campaignId === campaignId)
    const stats = emptyStats()
    stats.total = leads.length
    for (const lead of leads) {
      switch (lead.status) {
        case 'queued':
        case 'new':
          stats.queued++
          break
        case 'calling':
          stats.inFlight++
          break
        case 'booked':
          stats.booked++
          break
        case 'interested':
          stats.interested++
          break
        case 'not_interested':
          stats.notInterested++
          break
        case 'voicemail':
          stats.voicemail++
          break
        case 'no_answer':
          stats.noAnswer++
          break
        case 'failed':
        case 'bad_number':
          stats.failed++
          break
        case 'do_not_call':
          stats.optOuts++
          break
      }
    }
    for (const call of calls) {
      if (call.status !== 'in_progress') stats.completed++
      if (call.answeredAt) stats.answered++
      stats.talkSeconds += call.durationSeconds ?? 0
    }
    this.updateCampaign(campaignId, { stats })
  }
}

export const store = new Store()

process.on('exit', () => store.saveNow())
