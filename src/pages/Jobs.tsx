import { useState } from 'react'
import { Plus, Flame, User2, ChevronLeft, ChevronRight, Wrench } from 'lucide-react'
import { Card, PageHeader, Chip, Plate, SegmentedControl, Avatar, EmptyState } from '../components/ui'
import { NewJobModal } from '../components/forms'
import { jmd, shortDate } from '../lib/format'
import { useStore } from '../lib/store'
import { Job, JobStatus } from '../data/mock'

const COLUMNS: { key: JobStatus; label: string; accent: string }[] = [
  { key: 'intake', label: 'Intake', accent: '#93A1B3' },
  { key: 'diagnosing', label: 'Diagnosing', accent: '#2E77D0' },
  { key: 'in_progress', label: 'In Progress', accent: '#C08A10' },
  { key: 'waiting_parts', label: 'Waiting on Parts', accent: '#B3382C' },
  { key: 'ready', label: 'Ready', accent: '#1E7A4A' },
]

const TONE: Record<JobStatus, 'gray' | 'blue' | 'gold' | 'red' | 'green'> = {
  intake: 'gray', diagnosing: 'blue', in_progress: 'gold', waiting_parts: 'red', ready: 'green',
}

function JobCard({ job }: { job: Job }) {
  const { customerById, vehicleById, setJobStatus } = useStore()
  const v = vehicleById(job.vehicleId)
  const c = customerById(job.customerId)
  const colIdx = COLUMNS.findIndex((col) => col.key === job.status)

  return (
    <Card className="p-3.5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-semibold text-ink leading-snug">{job.title}</p>
        {job.priority === 'high' && (
          <span className="shrink-0 text-status-fail" title="High priority">
            <Flame size={14} aria-label="High priority" />
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 mt-2.5">
        {v && <Plate plate={v.plate} size="sm" />}
        <span className="text-[11px] text-ink-mute truncate">{v ? `${v.year} ${v.make} ${v.model}` : '—'}</span>
      </div>
      {job.notes && <p className="text-[11px] text-ink-mute mt-2 line-clamp-2">{job.notes}</p>}
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-ice-200">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-soft font-medium">
          <User2 size={12} className="text-ink-faint" aria-hidden />
          {job.techName}{job.bay ? ` · ${job.bay}` : ''}
        </span>
        <span className="text-[11px] font-semibold text-ink tabular">{jmd(job.estimate)}</span>
      </div>
      <div className="flex items-center justify-between mt-2.5">
        <p className="text-[10px] text-ink-faint">
          {c?.name} · promised {shortDate(job.promised)}
        </p>
        <div className="flex gap-1">
          <button
            onClick={() => setJobStatus(job.id, COLUMNS[colIdx - 1].key)}
            disabled={colIdx === 0}
            className="w-6 h-6 rounded-md grid place-items-center text-ink-faint hover:text-ink hover:bg-ice-100 disabled:opacity-30 transition-colors active:scale-90"
            aria-label="Move to previous stage"
            title={colIdx > 0 ? `Move to ${COLUMNS[colIdx - 1].label}` : undefined}
          >
            <ChevronLeft size={13} />
          </button>
          <button
            onClick={() => setJobStatus(job.id, COLUMNS[colIdx + 1].key)}
            disabled={colIdx === COLUMNS.length - 1}
            className="w-6 h-6 rounded-md grid place-items-center text-azure-600 hover:text-azure-700 hover:bg-azure-50 disabled:opacity-30 disabled:text-ink-faint transition-colors active:scale-90"
            aria-label="Move to next stage"
            title={colIdx < COLUMNS.length - 1 ? `Move to ${COLUMNS[colIdx + 1].label}` : undefined}
          >
            <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </Card>
  )
}

export default function Jobs() {
  const { data } = useStore()
  const [view, setView] = useState<'board' | 'list'>('board')
  const [showNew, setShowNew] = useState(false)
  const jobs = data.jobs

  return (
    <div>
      <PageHeader
        title="Jobs"
        subtitle={
          jobs.length === 0
            ? 'No open work orders yet'
            : `${jobs.length} open work orders · ${jobs.filter((j) => j.priority === 'high').length} high priority`
        }
        actions={
          <>
            <SegmentedControl
              options={[
                { value: 'board' as const, label: 'Board' },
                { value: 'list' as const, label: 'List' },
              ]}
              value={view}
              onChange={setView}
            />
            <button className="btn-primary sheen" onClick={() => setShowNew(true)}>
              <Plus size={15} aria-hidden /> New job
            </button>
          </>
        }
      />

      {jobs.length === 0 ? (
        <Card className="animate-slide-up">
          <EmptyState
            title="Your job board is ready"
            body="Open your first work order and it appears here — move it across the board as work progresses."
          />
          <div className="text-center pb-10 -mt-6">
            <button className="btn-primary sheen" onClick={() => setShowNew(true)}>
              <Wrench size={14} aria-hidden /> Open your first job
            </button>
          </div>
        </Card>
      ) : view === 'board' ? (
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-4 px-4 md:mx-0 md:px-0">
          {COLUMNS.map((col, ci) => {
            const colJobs = jobs.filter((j) => j.status === col.key)
            return (
              <section key={col.key} className="kanban-col animate-slide-up" style={{ animationDelay: `${ci * 50}ms` }} aria-label={col.label}>
                <header className="flex items-center gap-2 px-1 pb-1">
                  <span className="w-2 h-2 rounded-full" style={{ background: col.accent }} aria-hidden />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-ink-soft">{col.label}</h2>
                  <span className="ml-auto text-[11px] font-bold text-ink-faint tabular bg-white rounded-md px-1.5 py-0.5 shadow-card">
                    {colJobs.length}
                  </span>
                </header>
                {colJobs.map((j) => <JobCard key={j.id} job={j} />)}
                {colJobs.length === 0 && (
                  <div className="rounded-xl border-2 border-dashed border-ice-300 py-8 text-center text-xs text-ink-faint">
                    Nothing here
                  </div>
                )}
              </section>
            )
          })}
        </div>
      ) : (
        <Card className="overflow-hidden animate-slide-up">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="bg-ice-50 border-b border-ice-200">
                <tr>
                  <th className="table-head">Job</th>
                  <th className="table-head">Vehicle</th>
                  <th className="table-head">Customer</th>
                  <th className="table-head">Tech</th>
                  <th className="table-head">Status</th>
                  <th className="table-head text-right">Estimate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ice-200">
                {jobs.map((j) => (
                  <JobRow key={j.id} job={j} />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showNew && <NewJobModal onClose={() => setShowNew(false)} />}
    </div>
  )
}

function JobRow({ job }: { job: Job }) {
  const { customerById, vehicleById, setJobStatus } = useStore()
  const v = vehicleById(job.vehicleId)
  const c = customerById(job.customerId)
  return (
    <tr className="hover:bg-ice-50 transition-colors">
      <td className="table-cell">
        <p className="font-medium text-ink flex items-center gap-1.5">
          {job.title}
          {job.priority === 'high' && <Flame size={13} className="text-status-fail shrink-0" aria-label="High priority" />}
        </p>
        <p className="text-[11px] text-ink-mute mt-0.5">promised {shortDate(job.promised)}</p>
      </td>
      <td className="table-cell">
        <div className="flex items-center gap-2">
          {v && <Plate plate={v.plate} size="sm" />}
          <span className="text-ink-soft text-[13px]">{v ? `${v.make} ${v.model}` : '—'}</span>
        </div>
      </td>
      <td className="table-cell">
        <div className="flex items-center gap-2">
          {c && <Avatar name={c.name} size={26} />}
          <span className="text-[13px] text-ink-soft">{c?.name}</span>
        </div>
      </td>
      <td className="table-cell text-[13px] text-ink-soft">{job.techName}</td>
      <td className="table-cell">
        <select
          value={job.status}
          onChange={(e) => setJobStatus(job.id, e.target.value as JobStatus)}
          className={`chip cursor-pointer border-0 focus:outline-none focus:ring-2 focus:ring-azure-400/60 ${
            { gray: 'bg-ice-100 text-ink-soft', blue: 'bg-azure-50 text-azure-700', gold: 'bg-gold-50 text-gold-700', red: 'bg-[#FBEAE8] text-[#8F2D23]', green: 'bg-forest-50 text-forest-700' }[TONE[job.status]]
          }`}
          aria-label={`Status for ${job.title}`}
        >
          {COLUMNS.map((cl) => (
            <option key={cl.key} value={cl.key}>{cl.label}</option>
          ))}
        </select>
      </td>
      <td className="table-cell text-right font-semibold tabular">{jmd(job.estimate)}</td>
    </tr>
  )
}
