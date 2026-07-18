import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight, ArrowRight, TriangleAlert, Clock3, Wrench, CalendarDays,
  UserPlus, Car, ReceiptText, Check,
} from 'lucide-react'
import { Card, Chip, Avatar, Plate, StatusDot } from '../components/ui'
import { Sparkline, ColumnChart, CHART } from '../components/charts'
import { AddCustomerModal, AddVehicleModal, NewJobModal } from '../components/forms'
import { jmd, TODAY } from '../lib/format'
import { weekRevenue, carsPerWeek, invoiceTotal } from '../data/mock'
import { useStore, GCT_RATE } from '../lib/store'
import { useAuth } from '../lib/auth'

const STATUS_META: Record<string, { label: string; tone: 'green' | 'gold' | 'blue' | 'red' | 'gray' }> = {
  intake: { label: 'Intake', tone: 'gray' },
  diagnosing: { label: 'Diagnosing', tone: 'blue' },
  in_progress: { label: 'In progress', tone: 'gold' },
  waiting_parts: { label: 'Waiting on parts', tone: 'red' },
  ready: { label: 'Ready for pickup', tone: 'green' },
}

/* ---- First-run onboarding for a fresh workspace --------------------------- */

function GetStarted() {
  const { user } = useAuth()
  const { data } = useStore()
  const [modal, setModal] = useState<'customer' | 'vehicle' | 'job' | null>(null)
  const firstName = user?.name.split(' ')[0] ?? 'boss'

  const steps = [
    {
      key: 'customer', icon: UserPlus, title: 'Add your first customer',
      body: 'Name and number is enough to start.', done: data.customers.length > 0,
    },
    {
      key: 'vehicle', icon: Car, title: 'Add their vehicle',
      body: 'Plate, make, and model.', done: data.vehicles.length > 0,
    },
    {
      key: 'job', icon: Wrench, title: 'Open your first job',
      body: 'Put it on the board and track it to done.', done: data.jobs.length > 0,
    },
  ] as const

  const nextStep = steps.find((s) => !s.done)

  return (
    <div className="space-y-6">
      <section
        className="relative overflow-hidden rounded-3xl text-white animate-slide-up p-6 md:p-10"
        style={{
          background: 'linear-gradient(130deg, #4E92E4 0%, #2E77D0 45%, #194E93 100%)',
          boxShadow: '0 2px 4px rgba(16,46,87,0.25), 0 16px 40px rgba(25,78,147,0.30), inset 0 1px 0 rgba(216,233,252,0.45)',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(600px 300px at 85% 0%, rgba(255,255,255,0.16), transparent 60%)' }}
          aria-hidden
        />
        <div className="relative max-w-xl">
          <p className="text-[13px] font-medium text-azure-100/95">Welcome to IrieAuto, {firstName} 👋🏾</p>
          <h1 className="font-display font-bold text-[30px] md:text-[38px] leading-tight mt-2 text-white">
            Your shop, set up in three quick steps
          </h1>
          <p className="text-azure-100/85 mt-3 text-[15px]">
            This workspace is yours alone — everything you add is saved to your account.
          </p>
        </div>
      </section>

      <div className="grid md:grid-cols-3 gap-4">
        {steps.map((s, i) => (
          <Card key={s.key} className="p-5 animate-slide-up" hover={!s.done} onClick={!s.done ? () => setModal(s.key) : undefined}>
            <div className="flex items-center justify-between">
              <span
                className={`w-10 h-10 rounded-xl grid place-items-center ${
                  s.done ? 'bg-forest-50 text-forest-600' : 'text-white'
                }`}
                style={s.done ? undefined : { background: 'linear-gradient(145deg, #4E92E4, #1F5FB2)' }}
              >
                {s.done ? <Check size={17} strokeWidth={3} aria-hidden /> : <s.icon size={17} aria-hidden />}
              </span>
              <span className="text-[11px] font-bold text-ink-faint">STEP {i + 1}</span>
            </div>
            <p className={`font-semibold text-[15px] mt-3 ${s.done ? 'text-ink-mute line-through' : 'text-ink'}`}>{s.title}</p>
            <p className="text-xs text-ink-mute mt-1">{s.body}</p>
            {!s.done && nextStep?.key === s.key && (
              <p className="text-xs font-semibold text-azure-600 mt-3 inline-flex items-center gap-1">
                Start here <ArrowRight size={12} aria-hidden />
              </p>
            )}
          </Card>
        ))}
      </div>

      <Card className="p-5 animate-slide-up">
        <p className="text-sm text-ink-soft">
          Prefer to look around first? Head to{' '}
          <Link to="/jobs" className="font-semibold text-azure-600 hover:text-azure-700">Jobs</Link>,{' '}
          <Link to="/invoices" className="font-semibold text-azure-600 hover:text-azure-700">Invoices</Link>, or{' '}
          <Link to="/inventory" className="font-semibold text-azure-600 hover:text-azure-700">Inventory</Link>{' '}
          — every page has its own quick-add button.
        </p>
      </Card>

      {modal === 'customer' && <AddCustomerModal onClose={() => setModal(null)} />}
      {modal === 'vehicle' && <AddVehicleModal onClose={() => setModal(null)} />}
      {modal === 'job' && <NewJobModal onClose={() => setModal(null)} />}
    </div>
  )
}

/* ---- Working dashboard ----------------------------------------------------- */

export default function Dashboard() {
  const { user } = useAuth()
  const { data, customerById, vehicleById } = useStore()
  const firstName = user?.name.split(' ')[0] ?? 'boss'

  // Fresh workspaces get the guided start until the basics exist.
  if (!data.seeded && data.jobs.length === 0) {
    return <GetStarted />
  }

  const todayAppts = data.appointments.filter((a) => a.date === TODAY)
  const lowStock = data.parts.filter((p) => p.stock <= p.reorderAt)
  const activeJobs = data.jobs.filter((j) => j.status !== 'ready')
  const readyJobs = data.jobs.filter((j) => j.status === 'ready')

  const openInvoices = data.invoices.filter((i) => i.kind === 'invoice' && !['paid', 'draft'].includes(i.status))
  const outstanding = openInvoices.reduce(
    (s, i) => s + Math.round(invoiceTotal(i) * (1 + GCT_RATE)) - i.amountPaid, 0,
  )
  const collected = data.invoices.reduce((s, i) => s + i.amountPaid, 0)
  const todayRevenue = data.seeded ? 264500 : collected
  const weekTotal = data.seeded ? weekRevenue.reduce((s, d) => s + d.value, 0) : collected

  return (
    <div className="space-y-6">
      {/* ---- Hero ---- */}
      <section
        className="relative overflow-hidden rounded-3xl text-ice-50 animate-slide-up"
        style={{
          background: 'linear-gradient(130deg, #4E92E4 0%, #2E77D0 45%, #194E93 100%)',
          boxShadow: '0 2px 4px rgba(16,46,87,0.25), 0 16px 40px rgba(25,78,147,0.30), inset 0 1px 0 rgba(216,233,252,0.45)',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(600px 300px at 85% 0%, rgba(255,255,255,0.16), transparent 60%), radial-gradient(400px 260px at 10% 110%, rgba(255,255,255,0.08), transparent 60%)',
          }}
          aria-hidden
        />
        <div className="relative p-6 md:p-8 grid md:grid-cols-[1fr_auto] gap-6 items-end">
          <div>
            <p className="text-[13px] font-medium text-azure-100/95">Good afternoon, {firstName} 🇯🇲</p>
            <p className="text-sm text-azure-100/75 mt-0.5">Here's how the shop is running today.</p>
            <p className="font-display font-bold text-[44px] md:text-[52px] leading-none mt-4 tabular tracking-tight">
              {jmd(todayRevenue)}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2.5">
              <span className="text-sm text-azure-100/90">{data.seeded ? 'collected today' : 'collected so far'}</span>
              {data.seeded && (
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-white">
                  <ArrowUpRight size={15} aria-hidden /> 18% vs last Thursday
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2.5 mt-6">
              <Link to="/jobs" className="btn-light sheen">
                <Wrench size={15} aria-hidden /> Open job board
              </Link>
              <Link
                to="/appointments"
                className="btn text-ice-50 border border-white/20 hover:bg-white/10 transition-colors"
              >
                <CalendarDays size={15} aria-hidden /> Today's schedule
              </Link>
            </div>
          </div>
          {data.seeded && (
            <div className="hidden md:block w-[260px]">
              <div className="rounded-2xl p-4 border border-white/10" style={{ background: 'rgba(255,255,255,0.05)' }}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-azure-100/75">This week</p>
                <p className="font-display font-bold text-2xl mt-1 tabular">{jmd(weekTotal, { compact: true })}</p>
                <div className="mt-2 opacity-90">
                  <Sparkline data={weekRevenue.slice(0, 4).map((d) => d.value)} color="#FFFFFF" height={40} />
                </div>
                <p className="text-[11px] text-azure-100/70 mt-1.5">Mon – Thu, before today's close-out</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ---- Stat tiles ---- */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Cars in shop', value: String(activeJobs.length), sub: `${readyJobs.length} ready for pickup`,
            spark: data.seeded ? carsPerWeek.slice(-8) : undefined, color: CHART.blue, to: '/jobs',
          },
          {
            label: 'Appointments today', value: String(todayAppts.length),
            sub: todayAppts[0] ? `next at ${todayAppts[0].time}` : 'none booked',
            spark: data.seeded ? [3, 5, 4, 6, 4, 5, 4, todayAppts.length] : undefined, color: CHART.blue, to: '/appointments',
          },
          {
            label: 'Low stock items', value: String(lowStock.length), sub: lowStock.length ? 'reorder recommended' : 'all stocked',
            spark: data.seeded ? [2, 3, 3, 4, 5, 4, 5, lowStock.length] : undefined, color: CHART.violet, to: '/inventory',
          },
          {
            label: 'Outstanding', value: jmd(outstanding, { compact: true }), sub: `${openInvoices.length} invoice${openInvoices.length === 1 ? '' : 's'} open`,
            spark: data.seeded ? [220, 180, 195, 160, 172, 150, 128, 109] : undefined, color: CHART.silver, to: '/invoices',
          },
        ].map((t, i) => (
          <Link key={t.label} to={t.to} className="block" style={{ animationDelay: `${i * 60}ms` }}>
            <Card hover className="p-4 md:p-5 h-full animate-slide-up">
              <p className="text-xs font-medium text-ink-mute">{t.label}</p>
              <p className="font-display font-bold text-[26px] md:text-[30px] text-ink mt-1 leading-none">{t.value}</p>
              <p className="text-[11px] text-ink-mute mt-1.5">{t.sub}</p>
              {t.spark && (
                <div className="mt-2 -mx-1">
                  <Sparkline data={[...t.spark]} color={t.color} height={30} />
                </div>
              )}
            </Card>
          </Link>
        ))}
      </section>

      <div className="grid lg:grid-cols-5 gap-5">
        {/* ---- Today's jobs ---- */}
        <Card className="lg:col-span-3 animate-slide-up">
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 className="font-semibold text-ink text-[15px]">Jobs on the floor</h2>
            <Link to="/jobs" className="text-xs font-semibold text-azure-600 hover:text-azure-700 inline-flex items-center gap-1">
              View board <ArrowRight size={13} aria-hidden />
            </Link>
          </div>
          <div className="divide-y divide-ice-200">
            {data.jobs.slice(0, 5).map((j) => {
              const v = vehicleById(j.vehicleId)
              const c = customerById(j.customerId)
              const meta = STATUS_META[j.status]
              return (
                <div key={j.id} className="flex items-center gap-3.5 px-5 py-3.5 hover:bg-ice-50 transition-colors">
                  {c && <Avatar name={c.name} size={36} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink truncate">{j.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {v && <Plate plate={v.plate} size="sm" />}
                      <span className="text-xs text-ink-mute truncate">
                        {v ? `${v.year} ${v.make} ${v.model}` : ''} · {j.techName}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <Chip tone={meta.tone}>
                      <StatusDot tone={meta.tone === 'blue' ? 'blue' : meta.tone === 'gray' ? 'gray' : meta.tone} />
                      {meta.label}
                    </Chip>
                    <p className="text-[11px] text-ink-mute mt-1.5 tabular">{jmd(j.estimate)} est.</p>
                  </div>
                </div>
              )
            })}
          </div>
        </Card>

        {/* ---- Right rail ---- */}
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5 animate-slide-up">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-ink text-[15px]">Today's appointments</h2>
              <Link to="/appointments" className="text-xs font-semibold text-azure-600 hover:text-azure-700">
                All
              </Link>
            </div>
            <div className="space-y-2.5">
              {todayAppts.length === 0 && <p className="text-xs text-ink-mute py-3">Nothing booked for today.</p>}
              {todayAppts.map((a) => {
                const c = customerById(a.customerId)
                const v = vehicleById(a.vehicleId)
                return (
                  <div key={a.id} className="flex items-center gap-3 rounded-xl border border-ice-200 bg-ice-50 px-3 py-2.5">
                    <div className="inset-well rounded-lg px-2 py-1 text-center min-w-[52px]">
                      <p className="text-[13px] font-bold text-azure-700 tabular leading-tight">{a.time}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-ink truncate">{c?.name}</p>
                      <p className="text-[11px] text-ink-mute truncate">{a.service}{v ? ` · ${v.plate}` : ''}</p>
                    </div>
                    {a.status === 'pending' && (
                      <span className="ml-auto"><Chip tone="gold"><Clock3 size={11} aria-hidden />unconfirmed</Chip></span>
                    )}
                  </div>
                )
              })}
            </div>
          </Card>

          <Card className="p-5 animate-slide-up">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-ink text-[15px] inline-flex items-center gap-2">
                <TriangleAlert size={15} className="text-status-warn" aria-hidden /> Low stock
              </h2>
              <Link to="/inventory" className="text-xs font-semibold text-azure-600 hover:text-azure-700">
                Inventory
              </Link>
            </div>
            <div className="space-y-2.5">
              {lowStock.length === 0 && <p className="text-xs text-ink-mute py-3">Everything is above its reorder point.</p>}
              {lowStock.slice(0, 4).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-ink truncate">{p.name}</p>
                    <p className="text-[11px] text-ink-mute">{p.supplier}</p>
                  </div>
                  <Chip tone={p.stock <= Math.ceil(p.reorderAt / 2) ? 'red' : 'gold'}>
                    {p.stock} left
                  </Chip>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* ---- Week revenue (showcase data on the demo shop) ---- */}
      {data.seeded && (
        <Card className="p-5 md:p-6 animate-slide-up">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="font-semibold text-ink text-[15px]">Revenue this week</h2>
              <p className="text-xs text-ink-mute mt-0.5">Daily collections, JMD — today highlighted in deep blue</p>
            </div>
            <p className="font-display font-bold text-xl text-ink tabular">{jmd(weekTotal + todayRevenue, { compact: true })}</p>
          </div>
          <ColumnChart
            data={[...weekRevenue.slice(0, 3).map((d) => ({ label: d.label, value: d.value })), { label: 'Thu', value: todayRevenue }]}
            format={(v) => jmd(v)}
            highlightLast
            height={200}
          />
        </Card>
      )}
    </div>
  )
}
