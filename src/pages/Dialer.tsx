import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  PhoneCall, Play, Pause, RefreshCw, ShieldCheck, Sparkles, PhoneOutgoing,
  FileSpreadsheet, Clock, CircleSlash, Wand2, TriangleAlert, Radio,
} from 'lucide-react'
import { Card, PageHeader, Chip, EmptyState, SegmentedControl, Avatar, Meter } from '../components/ui'
import { Modal, Field, inputCls } from '../components/Modal'
import {
  api, dialerConfigured, subscribe, STATUS_LABEL, STATUS_TONE, formatDuration, clockTime,
  type Campaign, type CallRecord, type Lead, type CampaignScript, type DialerStatus,
} from '../lib/dialer'
import { createDemoEngine, DEMO_STATUS, type DemoEngine } from '../lib/dialerDemo'

type Tab = 'live' | 'leads' | 'script'

export default function Dialer() {
  const [tab, setTab] = useState<Tab>('live')
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [leads, setLeads] = useState<Lead[]>([])
  const [calls, setCalls] = useState<CallRecord[]>([])
  const [status, setStatus] = useState<DialerStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showScript, setShowScript] = useState(false)
  const [showTest, setShowTest] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const demo = useRef<DemoEngine | null>(null)

  /* ------------------------------------------------------- data plumbing */

  const refresh = useCallback(async (id: string) => {
    const detail = await api.campaign(id)
    setCampaign(detail.campaign)
    setLeads(detail.leads)
    setCalls(detail.calls)
  }, [])

  useEffect(() => {
    if (!dialerConfigured) {
      const engine = createDemoEngine()
      demo.current = engine
      setStatus(DEMO_STATUS)
      const off = engine.subscribe((snap) => {
        setCampaign(snap.campaign)
        setLeads(snap.leads)
        setCalls(snap.calls)
      })
      return () => {
        off()
        engine.destroy()
      }
    }

    let cancelled = false
    let unsubscribe = () => {}
    let poll: number | undefined

    ;(async () => {
      try {
        const [statusRes, campaignsRes] = await Promise.all([api.status(), api.campaigns()])
        if (cancelled) return
        setStatus(statusRes)

        const existing = campaignsRes.campaigns[0]
        const chosen = existing ?? (await api.createCampaign({ name: 'Service reminders' })).campaign
        await refresh(chosen.id)
        if (cancelled) return

        // SSE for the live transcript, plus a slow poll so a dropped stream self-heals.
        unsubscribe = subscribe({
          onCampaign: (c) => setCampaign((prev) => (prev && prev.id === c.id ? c : prev)),
          onCall: (c) =>
            setCalls((prev) => {
              // Update in place — an older call finishing must not jump to the top.
              const index = prev.findIndex((p) => p.id === c.id)
              if (index === -1) return [c, ...prev].slice(0, 50)
              const next = prev.slice()
              next[index] = c
              return next
            }),
          onTranscript: ({ callId, turn }) =>
            setCalls((prev) => prev.map((c) => (c.id === callId ? { ...c, transcript: [...c.transcript, turn] } : c))),
          onLead: ({ lead }) => setLeads((prev) => prev.map((l) => (l.id === lead.id ? lead : l))),
        })
        poll = window.setInterval(() => void refresh(chosen.id).catch(() => {}), 15000)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      }
    })()

    return () => {
      cancelled = true
      unsubscribe()
      if (poll) window.clearInterval(poll)
    }
  }, [refresh])

  /* ------------------------------------------------------------- actions */

  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(null), 4000)
  }

  const guard = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const running = campaign?.state === 'running'

  const toggleRun = () =>
    guard(async () => {
      if (!campaign) return
      if (!dialerConfigured) {
        running ? demo.current?.pause() : demo.current?.start()
        return
      }
      const res = running ? await api.pause(campaign.id) : await api.start(campaign.id)
      setCampaign(res.campaign)
      notify(running ? 'Campaign paused — calls in progress will finish.' : 'Campaign started.')
    })

  const syncSheet = () =>
    guard(async () => {
      if (!campaign) return
      if (!dialerConfigured) {
        notify('Demo mode — connect the dialer service to pull a real sheet.')
        return
      }
      const res = await api.sync(campaign.id)
      setLeads(res.leads)
      notify(
        `Imported ${res.imported} lead${res.imported === 1 ? '' : 's'}` +
          (res.rejected.length ? ` — ${res.rejected.length} row(s) skipped, see the Leads tab.` : '.'),
      )
    })

  const stats = campaign?.stats
  const reached = stats ? stats.booked + stats.interested : 0
  const dialed = stats ? stats.completed : 0

  /* --------------------------------------------------------------- render */

  if (!campaign) {
    return (
      <div>
        <PageHeader title="AI Dialer" subtitle="Call every lead in a Google Sheet with a human-sounding voice" />
        <Card className="animate-slide-up">
          <EmptyState
            title={error ? 'Could not reach the dialer service' : 'Connecting to the dialer…'}
            body={error ?? 'One moment.'}
          />
        </Card>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="AI Dialer"
        subtitle={`${campaign.name} · ${campaign.sheet.tabName} · ${STATE_LABEL[campaign.state]}`}
        actions={
          <>
            <button className="btn btn-light" onClick={syncSheet} disabled={busy}>
              <RefreshCw size={14} aria-hidden /> Sync sheet
            </button>
            <button className="btn btn-light" onClick={() => setShowTest(true)}>
              <PhoneOutgoing size={14} aria-hidden /> Test call
            </button>
            <button className="btn-primary sheen" onClick={toggleRun} disabled={busy}>
              {running ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
              {running ? 'Pause' : 'Start calling'}
            </button>
          </>
        }
      />

      {!dialerConfigured && (
        <Card className="mb-5 p-4 animate-slide-up border-l-4 border-l-azure-400">
          <div className="flex items-start gap-3">
            <Sparkles size={18} className="text-azure-600 shrink-0 mt-0.5" aria-hidden />
            <div className="text-sm">
              <p className="font-semibold text-ink">Demo mode</p>
              <p className="text-ink-mute mt-0.5">
                Showing a simulated run. Point <code className="tabular text-xs">VITE_DIALER_API</code> at the dialer
                service in <code className="tabular text-xs">server/</code> to dial real numbers from your sheet.
              </p>
            </div>
          </div>
        </Card>
      )}

      {status && status.missing.length > 0 && (
        <Card className="mb-5 p-4 animate-slide-up border-l-4 border-l-status-warn">
          <div className="flex items-start gap-3">
            <TriangleAlert size={18} className="text-status-warn shrink-0 mt-0.5" aria-hidden />
            <div className="text-sm">
              <p className="font-semibold text-ink">Setup not finished</p>
              <p className="text-ink-mute mt-0.5">Still needed before calls can be placed: {status.missing.join(', ')}.</p>
            </div>
          </div>
        </Card>
      )}

      {error && (
        <Card className="mb-5 p-4 animate-slide-up border-l-4 border-l-status-fail">
          <p className="text-sm text-ink">{error}</p>
        </Card>
      )}

      {/* ---------------------------------------------------------- stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatTile label="Queued" value={stats?.queued ?? 0} icon={Clock} tone="silver" />
        <StatTile label="On calls now" value={stats?.inFlight ?? 0} icon={Radio} tone="blue" live={running} />
        <StatTile label="Booked" value={stats?.booked ?? 0} icon={PhoneCall} tone="green" />
        <StatTile label="Opted out" value={stats?.optOuts ?? 0} icon={CircleSlash} tone="red" />
      </div>

      <Card className="mb-5 p-5 animate-slide-up">
        <div className="flex items-end justify-between gap-4 mb-2">
          <div>
            <p className="text-xs font-semibold text-ink-soft">Progress through the sheet</p>
            <p className="text-2xl font-display font-bold text-ink mt-1 tabular">
              {dialed}
              <span className="text-ink-faint text-base font-semibold"> / {stats?.total ?? 0} dialed</span>
            </p>
          </div>
          <div className="text-right text-sm">
            <p className="text-ink-mute">
              <span className="font-semibold text-ink tabular">{reached}</span> booked or interested
            </p>
            <p className="text-ink-faint text-xs mt-0.5">{formatDuration(stats?.talkSeconds)} of talk time</p>
          </div>
        </div>
        <Meter value={dialed} max={Math.max(stats?.total ?? 1, 1)} tone="green" />
      </Card>

      <div className="mb-5">
        <SegmentedControl<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'live', label: 'Live calls' },
            { value: 'leads', label: `Leads (${leads.length})` },
            { value: 'script', label: 'Voice & script' },
          ]}
        />
      </div>

      {tab === 'live' && <LiveTab calls={calls} status={status} script={campaign.script} />}
      {tab === 'leads' && (
        <LeadsTab
          leads={leads}
          onCall={(leadId) =>
            guard(async () => {
              if (!dialerConfigured) {
                notify('Demo mode — no real call was placed.')
                return
              }
              const res = await api.callLead(campaign.id, leadId)
              notify(res.ok ? 'Dialing now.' : `Not dialing: ${res.reason}`)
            })
          }
        />
      )}
      {tab === 'script' && (
        <ScriptTab script={campaign.script} status={status} onEdit={() => setShowScript(true)} />
      )}

      {showScript && (
        <ScriptModal
          script={campaign.script}
          onClose={() => setShowScript(false)}
          onSave={(patch) =>
            guard(async () => {
              if (!dialerConfigured) {
                demo.current?.updateScript(patch)
              } else {
                const res = await api.updateScript(campaign.id, patch)
                setCampaign(res.campaign)
              }
              setShowScript(false)
              notify('Script updated.')
            })
          }
        />
      )}

      {showTest && (
        <TestCallModal
          onClose={() => setShowTest(false)}
          onSend={(phone, name) =>
            guard(async () => {
              if (!dialerConfigured) {
                notify('Demo mode — connect the dialer service to place a real test call.')
                setShowTest(false)
                return
              }
              const res = await api.testCall(campaign.id, phone, name)
              notify(res.ok ? 'Calling you now — pick up and talk to it.' : `Could not call: ${res.reason}`)
              setShowTest(false)
            })
          }
        />
      )}

      {toast && (
        <div className="fixed bottom-24 lg:bottom-8 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
          <div className="card3d px-4 py-3 text-sm text-ink shadow-lg">{toast}</div>
        </div>
      )}
    </div>
  )
}

const STATE_LABEL: Record<Campaign['state'], string> = {
  idle: 'not running',
  running: 'running',
  paused: 'paused',
  stopping: 'stopping',
  completed: 'finished',
}

/* ------------------------------------------------------------------ tiles */

function StatTile({
  label,
  value,
  icon: Icon,
  tone,
  live,
}: {
  label: string
  value: number
  icon: typeof PhoneCall
  tone: 'silver' | 'blue' | 'green' | 'red'
  live?: boolean
}) {
  const tones = {
    silver: 'text-silver-700 bg-silver-100',
    blue: 'text-azure-700 bg-azure-50',
    green: 'text-forest-700 bg-forest-50',
    red: 'text-[#8F2D23] bg-[#FBEAE8]',
  }
  return (
    <Card className="p-4 animate-slide-up">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${tones[tone]}`}>
          <Icon size={17} aria-hidden />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-ink-mute uppercase tracking-wide flex items-center gap-1.5">
            {label}
            {live && value > 0 && <span className="w-1.5 h-1.5 rounded-full bg-status-info animate-pulse" aria-hidden />}
          </p>
          <p className="text-xl font-display font-bold text-ink tabular leading-tight">{value}</p>
        </div>
      </div>
    </Card>
  )
}

/* -------------------------------------------------------------- live tab */

function LiveTab({
  calls,
  status,
  script,
}: {
  calls: CallRecord[]
  status: DialerStatus | null
  script: CampaignScript
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const active = calls.find((c) => c.id === selected) ?? calls[0] ?? null
  const transcriptRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight, behavior: 'smooth' })
  }, [active?.transcript.length])

  return (
    <div className="grid lg:grid-cols-3 gap-5 items-start">
      <Card className="overflow-hidden animate-slide-up">
        <div className="px-4 py-3 border-b border-ice-200">
          <p className="text-xs font-semibold text-ink-soft uppercase tracking-wide">Calls</p>
        </div>
        <div className="divide-y divide-ice-200 max-h-[560px] overflow-y-auto">
          {calls.length === 0 && <EmptyState title="No calls yet" body="Press Start calling to work through the sheet." />}
          {calls.map((call) => (
            <button
              key={call.id}
              onClick={() => setSelected(call.id)}
              className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors ${
                active?.id === call.id ? 'bg-azure-50' : 'hover:bg-ice-100'
              }`}
            >
              <Avatar name={call.leadName} size={34} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink truncate">{call.leadName}</p>
                <p className="text-[11px] text-ink-faint tabular truncate">
                  {call.phoneMasked} · {clockTime(call.startedAt)}
                </p>
              </div>
              {call.status === 'in_progress' ? (
                <Chip tone="blue">
                  <span className="w-1.5 h-1.5 rounded-full bg-status-info animate-pulse mr-1" aria-hidden />
                  Live
                </Chip>
              ) : (
                <Chip tone={call.outcome ? STATUS_TONE[call.outcome.result] : 'gray'}>
                  {call.outcome ? STATUS_LABEL[call.outcome.result] : 'Done'}
                </Chip>
              )}
            </button>
          ))}
        </div>
      </Card>

      <Card className="lg:col-span-2 overflow-hidden animate-slide-up">
        {!active ? (
          <EmptyState title="Nothing to show yet" body="Live transcripts appear here as the assistant talks to people." />
        ) : (
          <>
            <div className="px-5 py-4 border-b border-ice-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display font-semibold text-ink truncate">{active.leadName}</p>
                <p className="text-xs text-ink-faint tabular">
                  {active.phoneMasked} · {formatDuration(active.durationSeconds)}
                </p>
              </div>
              {active.outcome && (
                <Chip tone={STATUS_TONE[active.outcome.result]}>{STATUS_LABEL[active.outcome.result]}</Chip>
              )}
            </div>

            <div ref={transcriptRef} className="px-5 py-4 space-y-3 max-h-[420px] overflow-y-auto">
              {active.transcript.length === 0 && (
                <p className="text-sm text-ink-faint text-center py-8">Connecting…</p>
              )}
              {active.transcript.map((turn, i) => (
                <div key={i} className={`flex ${turn.role === 'lead' ? 'justify-start' : 'justify-end'}`}>
                  {turn.role === 'system' ? (
                    <p className="mx-auto text-[11px] text-ink-faint bg-ice-100 rounded-full px-3 py-1">{turn.text}</p>
                  ) : (
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm ${
                        turn.role === 'lead'
                          ? 'bg-ice-100 text-ink rounded-bl-md'
                          : 'bg-azure-600 text-white rounded-br-md'
                      }`}
                    >
                      <p className="text-[10px] uppercase tracking-wide opacity-70 mb-0.5">
                        {turn.role === 'lead' ? 'Lead' : script.agentName}
                      </p>
                      {turn.text}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {active.outcome && (
              <div className="px-5 py-4 border-t border-ice-200 bg-ice-100/60">
                <p className="text-xs font-semibold text-ink-soft mb-1">Outcome written back to the sheet</p>
                <p className="text-sm text-ink">{active.outcome.summary}</p>
                {active.outcome.appointmentAt && (
                  <p className="text-sm text-forest-700 font-semibold mt-1.5">📅 {active.outcome.appointmentAt}</p>
                )}
              </div>
            )}
          </>
        )}
      </Card>

      {status && (
        <Card className="lg:col-span-3 p-5 animate-slide-up">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck size={16} className="text-forest-600" aria-hidden />
            <p className="font-display font-semibold text-ink">Guardrails in force</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <Guardrail label="Calling hours" value={status.compliance.callWindow} />
            <Guardrail label="Calling days" value={status.compliance.callDays} />
            <Guardrail
              label="Attempts per lead"
              value={`${status.compliance.maxAttempts}, ${status.compliance.retryHours}h apart`}
            />
            <Guardrail label="Do-not-call list" value={`${status.compliance.dncCount} number(s)`} />
          </div>
          <p className="text-xs text-ink-mute mt-4 pt-4 border-t border-ice-200">
            <span className="font-semibold text-ink-soft">Spoken first on every call:</span> “
            {status.compliance.aiDisclosure}”
          </p>
        </Card>
      )}
    </div>
  )
}

function Guardrail({ label, value }: { label: string; value: string }) {
  return (
    <div className="inset-well px-3.5 py-3 rounded-xl">
      <p className="text-[11px] font-semibold text-ink-mute uppercase tracking-wide">{label}</p>
      <p className="text-ink font-semibold mt-0.5">{value}</p>
    </div>
  )
}

/* ------------------------------------------------------------- leads tab */

function LeadsTab({ leads, onCall }: { leads: Lead[]; onCall: (leadId: string) => void }) {
  const [filter, setFilter] = useState('')
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return leads
    return leads.filter((l) => l.name.toLowerCase().includes(q) || l.phone.includes(q))
  }, [leads, filter])

  return (
    <Card className="overflow-hidden animate-slide-up">
      <div className="px-4 py-3 border-b border-ice-200 flex items-center gap-3">
        <FileSpreadsheet size={15} className="text-ink-faint" aria-hidden />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter leads"
          className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-ink-faint"
        />
        <span className="text-xs text-ink-faint tabular">{filtered.length} rows</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-ink-mute border-b border-ice-200">
              <th className="px-4 py-2.5 font-semibold">Row</th>
              <th className="px-4 py-2.5 font-semibold">Lead</th>
              <th className="px-4 py-2.5 font-semibold">Number</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold">Tries</th>
              <th className="px-4 py-2.5 font-semibold">Last outcome</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-ice-200">
            {filtered.map((lead) => (
              <tr key={lead.id} className="hover:bg-ice-100/60">
                <td className="px-4 py-3 text-ink-faint tabular text-xs">{lead.rowNumber}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink">{lead.name}</p>
                  <p className="text-[11px] text-ink-faint">{lead.timezone}</p>
                </td>
                <td className="px-4 py-3 tabular text-ink-soft text-xs">{lead.phone}</td>
                <td className="px-4 py-3">
                  <Chip tone={STATUS_TONE[lead.status]}>{STATUS_LABEL[lead.status]}</Chip>
                </td>
                <td className="px-4 py-3 tabular text-ink-soft">{lead.attempts}</td>
                <td className="px-4 py-3 text-ink-mute max-w-[280px]">
                  <p className="truncate">{lead.outcome?.summary ?? '—'}</p>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    className="btn btn-light text-xs"
                    onClick={() => onCall(lead.id)}
                    disabled={lead.status === 'calling' || lead.status === 'do_not_call'}
                  >
                    <PhoneOutgoing size={13} aria-hidden /> Call
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <EmptyState title="No leads" body="Sync the sheet to pull rows in." />}
      </div>
    </Card>
  )
}

/* ------------------------------------------------------------ script tab */

function ScriptTab({
  script,
  status,
  onEdit,
}: {
  script: CampaignScript
  status: DialerStatus | null
  onEdit: () => void
}) {
  return (
    <div className="grid lg:grid-cols-3 gap-5 items-start">
      <Card className="lg:col-span-2 p-5 animate-slide-up">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <p className="font-display font-semibold text-ink">What the assistant says</p>
            <p className="text-xs text-ink-mute mt-0.5">
              The disclosure is always spoken first — everything below follows it.
            </p>
          </div>
          <button className="btn btn-light" onClick={onEdit}>
            <Wand2 size={14} aria-hidden /> Edit
          </button>
        </div>

        <div className="inset-well rounded-xl px-4 py-3 mb-4">
          <p className="text-[11px] font-semibold text-ink-mute uppercase tracking-wide mb-1">Always spoken first</p>
          <p className="text-sm text-ink">
            “{status?.compliance.aiDisclosure ?? 'Quick heads up — this is an A.I. assistant calling on behalf of IrieAuto.'}”
          </p>
        </div>

        <ScriptRow label="Opening line" value={script.opener} />
        <ScriptRow label="Goal of the call" value={script.goal} />
        <ScriptRow label="Voice direction" value={script.voiceStyle} />
        <ScriptRow label="What counts as a win" value={script.successCriteria} />

        <p className="text-[11px] font-semibold text-ink-mute uppercase tracking-wide mt-5 mb-2">Talking points</p>
        <ul className="space-y-1.5">
          {script.talkingPoints.map((point, i) => (
            <li key={i} className="text-sm text-ink flex gap-2">
              <span className="text-azure-500 mt-0.5" aria-hidden>
                •
              </span>
              {point}
            </li>
          ))}
        </ul>

        <p className="text-[11px] font-semibold text-ink-mute uppercase tracking-wide mt-5 mb-2">If they push back</p>
        <div className="space-y-2">
          {script.objections.map((o, i) => (
            <div key={i} className="inset-well rounded-xl px-3.5 py-2.5">
              <p className="text-sm font-semibold text-ink">“{o.objection}”</p>
              <p className="text-xs text-ink-mute mt-0.5">{o.response}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5 animate-slide-up">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles size={16} className="text-gold-600" aria-hidden />
          <p className="font-display font-semibold text-ink">The voice</p>
        </div>
        <p className="text-sm text-ink-mute">
          Speech is generated in your own cloned voice at telephone quality, streamed word by word so replies start
          before the sentence is finished. The assistant stops talking the moment the other person does.
        </p>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-mute">Voice model</dt>
            <dd className="text-ink font-semibold tabular">{status?.voice.model ?? 'eleven_flash_v2_5'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-mute">Voice ID</dt>
            <dd className="text-ink font-semibold tabular truncate max-w-[140px]">
              {status?.voice.voiceId || 'not set'}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-mute">Max call length</dt>
            <dd className="text-ink font-semibold tabular">
              {Math.round((status?.dialer.maxCallSeconds ?? 300) / 60)} min
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-mute">Calls at once</dt>
            <dd className="text-ink font-semibold tabular">{status?.dialer.maxConcurrent ?? 3}</dd>
          </div>
        </dl>
        <p className="text-xs text-ink-faint mt-4 pt-4 border-t border-ice-200">
          Clone the voice in ElevenLabs from a recording you have the right to use, then paste its voice ID into the
          dialer service.
        </p>
      </Card>
    </div>
  )
}

function ScriptRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="mb-3">
      <p className="text-[11px] font-semibold text-ink-mute uppercase tracking-wide">{label}</p>
      <p className="text-sm text-ink mt-0.5">{value}</p>
    </div>
  )
}

/* ---------------------------------------------------------------- modals */

function ScriptModal({
  script,
  onClose,
  onSave,
}: {
  script: CampaignScript
  onClose: () => void
  onSave: (patch: Partial<CampaignScript>) => void
}) {
  const [agentName, setAgentName] = useState(script.agentName)
  const [opener, setOpener] = useState(script.opener)
  const [goal, setGoal] = useState(script.goal)
  const [voiceStyle, setVoiceStyle] = useState(script.voiceStyle)
  const [talkingPoints, setTalkingPoints] = useState(script.talkingPoints.join('\n'))

  return (
    <Modal title="Edit the script" subtitle="Changes apply to the next call placed" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          onSave({
            agentName: agentName.trim() || script.agentName,
            opener: opener.trim(),
            goal: goal.trim(),
            voiceStyle: voiceStyle.trim(),
            talkingPoints: talkingPoints.split('\n').map((s) => s.trim()).filter(Boolean),
          })
        }}
      >
        <Field label="Assistant's name">
          <input className={inputCls} value={agentName} onChange={(e) => setAgentName(e.target.value)} />
        </Field>
        <Field label="Opening line — {name} becomes the lead's first name">
          <textarea className={inputCls + ' min-h-[70px]'} value={opener} onChange={(e) => setOpener(e.target.value)} />
        </Field>
        <Field label="Goal of the call">
          <textarea className={inputCls + ' min-h-[70px]'} value={goal} onChange={(e) => setGoal(e.target.value)} />
        </Field>
        <Field label="Voice direction">
          <textarea className={inputCls + ' min-h-[60px]'} value={voiceStyle} onChange={(e) => setVoiceStyle(e.target.value)} />
        </Field>
        <Field label="Talking points — one per line">
          <textarea
            className={inputCls + ' min-h-[90px]'}
            value={talkingPoints}
            onChange={(e) => setTalkingPoints(e.target.value)}
          />
        </Field>
        <p className="text-[11px] text-ink-mute">
          The AI disclosure is spoken before your opening line on every call and cannot be removed here — it is set in
          the dialer service.
        </p>
        <button type="submit" className="btn-primary sheen w-full">
          Save script
        </button>
      </form>
    </Modal>
  )
}

function TestCallModal({ onClose, onSend }: { onClose: () => void; onSend: (phone: string, name: string) => void }) {
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('Test call')

  return (
    <Modal title="Call yourself first" subtitle="Hear the voice and the script before any lead does" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!phone.trim()) return
          onSend(phone.trim(), name.trim())
        }}
      >
        <Field label="Your number *">
          <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(876) 555-0123" required autoFocus />
        </Field>
        <Field label="Name to greet">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <p className="text-[11px] text-ink-mute">
          Only call a number you own. The assistant will open with the AI disclosure, exactly as a lead would hear it.
        </p>
        <button type="submit" className="btn-primary sheen w-full">
          <PhoneOutgoing size={15} aria-hidden /> Call me now
        </button>
      </form>
    </Modal>
  )
}
