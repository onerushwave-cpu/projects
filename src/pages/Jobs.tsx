import { useState } from 'react'
import { Plus, Flame, User2 } from 'lucide-react'
import { Card, PageHeader, Chip, Plate, SegmentedControl, Avatar } from '../components/ui'
import { jmd, shortDate } from '../lib/format'
import { jobs, customerById, vehicleById, JobStatus } from '../data/mock'

const COLUMNS: { key: JobStatus; label: string; accent: string }[] = [
  { key: 'intake', label: 'Intake', accent: '#97A29B' },
  { key: 'diagnosing', label: 'Diagnosing', accent: '#3E6FB0' },
  { key: 'in_progress', label: 'In Progress', accent: '#C08A10' },
  { key: 'waiting_parts', label: 'Waiting on Parts', accent: '#B85C4A' },
  { key: 'ready', label: 'Ready', accent: '#1E7A4A' },
]

const TONE: Record<JobStatus, 'gray' | 'blue' | 'gold' | 'red' | 'green'> = {
  intake: 'gray', diagnosing: 'blue', in_progress: 'gold', waiting_parts: 'red', ready: 'green',
}

function JobCard({ jobId }: { jobId: string }) {
  const j = jobs.find((x) => x.id === jobId)!
  const v = vehicleById(j.vehicleId)
  const c = customerById(j.customerId)
  return (
    <Card hover className="p-3.5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-semibold text-ink leading-snug">{j.title}</p>
        {j.priority === 'high' && (
          <span className="shrink-0 text-status-fail" title="High priority">
            <Flame size={14} aria-label="High priority" />
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 mt-2.5">
        <Plate plate={v.plate} size="sm" />
        <span className="text-[11px] text-ink-mute truncate">{v.year} {v.make} {v.model}</span>
      </div>
      <p className="text-[11px] text-ink-mute mt-2 line-clamp-2">{j.notes}</p>
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-cream-200">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-soft font-medium">
          <User2 size={12} className="text-ink-faint" aria-hidden />
          {j.techName}{j.bay ? ` · ${j.bay}` : ''}
        </span>
        <span className="text-[11px] font-semibold text-ink tabular">{jmd(j.estimate)}</span>
      </div>
      <p className="text-[10px] text-ink-faint mt-1.5">
        {c.name} · promised {shortDate(j.promised)}
      </p>
    </Card>
  )
}

export default function Jobs() {
  const [view, setView] = useState<'board' | 'list'>('board')

  return (
    <div>
      <PageHeader
        title="Jobs"
        subtitle={`${jobs.length} open work orders · ${jobs.filter((j) => j.priority === 'high').length} high priority`}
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
            <button className="btn-gold gold-sheen">
              <Plus size={15} aria-hidden /> New job
            </button>
          </>
        }
      />

      {view === 'board' ? (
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
                {colJobs.map((j) => <JobCard key={j.id} jobId={j.id} />)}
                {colJobs.length === 0 && (
                  <div className="rounded-xl border-2 border-dashed border-cream-300 py-8 text-center text-xs text-ink-faint">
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
              <thead className="bg-cream-50 border-b border-cream-200">
                <tr>
                  <th className="table-head">Job</th>
                  <th className="table-head">Vehicle</th>
                  <th className="table-head">Customer</th>
                  <th className="table-head">Tech</th>
                  <th className="table-head">Status</th>
                  <th className="table-head text-right">Estimate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {jobs.map((j) => {
                  const v = vehicleById(j.vehicleId)
                  const c = customerById(j.customerId)
                  return (
                    <tr key={j.id} className="hover:bg-cream-50 transition-colors">
                      <td className="table-cell">
                        <p className="font-medium text-ink flex items-center gap-1.5">
                          {j.title}
                          {j.priority === 'high' && <Flame size={13} className="text-status-fail shrink-0" aria-label="High priority" />}
                        </p>
                        <p className="text-[11px] text-ink-mute mt-0.5">promised {shortDate(j.promised)}</p>
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center gap-2">
                          <Plate plate={v.plate} size="sm" />
                          <span className="text-ink-soft text-[13px]">{v.make} {v.model}</span>
                        </div>
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center gap-2">
                          <Avatar name={c.name} size={26} />
                          <span className="text-[13px] text-ink-soft">{c.name}</span>
                        </div>
                      </td>
                      <td className="table-cell text-[13px] text-ink-soft">{j.techName}</td>
                      <td className="table-cell">
                        <Chip tone={TONE[j.status]}>{COLUMNS.find((cl) => cl.key === j.status)!.label}</Chip>
                      </td>
                      <td className="table-cell text-right font-semibold tabular">{jmd(j.estimate)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
