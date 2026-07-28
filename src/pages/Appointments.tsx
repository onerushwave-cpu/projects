import { useState } from 'react'
import { Plus, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'
import { Card, PageHeader, Chip, SegmentedControl, Avatar, EmptyState } from '../components/ui'
import { BookAppointmentModal } from '../components/forms'
import { fullDate, TODAY } from '../lib/format'
import { useStore } from '../lib/store'

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function iso(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export default function Appointments() {
  const { data, customerById, vehicleById } = useStore()
  const appointments = data.appointments
  const [view, setView] = useState<'calendar' | 'list'>('calendar')
  const [selected, setSelected] = useState(TODAY)
  const [booking, setBooking] = useState<string | null>(null)
  const [monthCursor, setMonthCursor] = useState({ year: 2026, month: 6 }) // July 2026

  const { year, month } = monthCursor
  const firstDow = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const monthName = new Date(year, month, 1).toLocaleDateString('en-JM', { month: 'long', year: 'numeric' })
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  function shiftMonth(delta: number) {
    setMonthCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  const byDate = (date: string) => appointments.filter((a) => a.date === date).sort((a, b) => a.time.localeCompare(b.time))
  const dayAppts = byDate(selected)
  const upcoming = [...appointments].filter((a) => a.date >= TODAY).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))

  return (
    <div>
      <PageHeader
        title="Appointments"
        subtitle={`${byDate(TODAY).length} today · ${upcoming.length} upcoming this month`}
        actions={
          <>
            <SegmentedControl
              options={[
                { value: 'calendar' as const, label: 'Calendar' },
                { value: 'list' as const, label: 'List' },
              ]}
              value={view}
              onChange={setView}
            />
            <button className="btn-primary sheen" onClick={() => setBooking(selected)}><Plus size={15} aria-hidden /> Book</button>
          </>
        }
      />

      {view === 'calendar' ? (
        <div className="grid lg:grid-cols-3 gap-5 items-start">
          <Card className="lg:col-span-2 p-4 md:p-5 animate-slide-up">
            <div className="flex items-center justify-between mb-4 px-1">
              <h2 className="font-display font-bold text-lg text-ink">{monthName}</h2>
              <div className="flex gap-1.5">
                <button onClick={() => shiftMonth(-1)} className="w-8 h-8 rounded-lg btn-ghost !p-0 grid place-items-center" aria-label="Previous month">
                  <ChevronLeft size={15} />
                </button>
                <button onClick={() => shiftMonth(1)} className="w-8 h-8 rounded-lg btn-ghost !p-0 grid place-items-center" aria-label="Next month">
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 md:gap-1.5">
              {DOW.map((d) => (
                <div key={d} className="text-center text-[10px] font-bold uppercase tracking-wider text-ink-faint py-1.5">
                  {d}
                </div>
              ))}
              {cells.map((day, i) => {
                if (day === null) return <div key={`e${i}`} />
                const date = iso(year, month, day)
                const appts = byDate(date)
                const isToday = date === TODAY
                const isSel = date === selected
                return (
                  <button
                    key={date}
                    onClick={() => setSelected(date)}
                    className={`relative rounded-xl aspect-square md:aspect-[5/4] p-1.5 text-left transition-all duration-150 active:scale-95 ${
                      isSel
                        ? 'bg-gradient-to-b from-azure-400 to-azure-600 text-white shadow-btn-azure'
                        : isToday
                          ? 'bg-azure-50 border border-azure-200 text-ink hover:border-azure-400'
                          : 'bg-ice-50 border border-ice-200 text-ink-soft hover:border-ice-400 hover:bg-white'
                    }`}
                    aria-label={`${fullDate(date)}, ${appts.length} appointments`}
                    aria-pressed={isSel}
                  >
                    <span className={`text-xs font-semibold tabular ${isSel ? 'text-white' : isToday ? 'text-azure-700' : ''}`}>
                      {day}
                    </span>
                    {appts.length > 0 && (
                      <span className="absolute bottom-1.5 left-1.5 right-1.5 flex gap-0.5 flex-wrap">
                        {appts.slice(0, 3).map((a) => (
                          <span
                            key={a.id}
                            className={`h-1 flex-1 rounded-full ${isSel ? 'bg-white/80' : 'bg-azure-400'}`}
                            aria-hidden
                          />
                        ))}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </Card>

          <Card className="p-5 animate-slide-up lg:sticky lg:top-24">
            <h2 className="font-semibold text-ink text-[15px]">{fullDate(selected)}</h2>
            <p className="text-xs text-ink-mute mt-0.5 mb-4">
              {dayAppts.length === 0 ? 'No appointments booked' : `${dayAppts.length} appointment${dayAppts.length > 1 ? 's' : ''}`}
            </p>
            <div className="space-y-3">
              {dayAppts.map((a) => {
                const c = customerById(a.customerId)
                const v = vehicleById(a.vehicleId)
                return (
                  <div key={a.id} className="rounded-xl border border-ice-200 bg-ice-50 p-3.5 card3d-hover transition-all">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-azure-700 tabular">{a.time}</span>
                      <Chip tone={a.status === 'confirmed' ? 'green' : a.status === 'pending' ? 'gold' : 'red'}>
                        {a.status === 'no_show' ? 'no-show' : a.status}
                      </Chip>
                    </div>
                    <p className="text-sm font-medium text-ink mt-2">{a.service}</p>
                    <div className="flex items-center gap-2 mt-2">
                      {c && <Avatar name={c.name} size={24} />}
                      <p className="text-xs text-ink-mute">{c?.name} · {v?.plate} · {a.durationMin} min</p>
                    </div>
                  </div>
                )
              })}
              {dayAppts.length === 0 && (
                <button
                  onClick={() => setBooking(selected)}
                  className="w-full rounded-xl border-2 border-dashed border-ice-300 py-8 text-xs font-medium text-ink-faint hover:border-azure-400 hover:text-azure-600 hover:bg-azure-50/40 transition-all"
                >
                  + Book this day
                </button>
              )}
            </div>
          </Card>
        </div>
      ) : (
        <Card className="overflow-hidden animate-slide-up">
          <div className="divide-y divide-ice-200">
            {upcoming.map((a) => {
              const c = customerById(a.customerId)
              const v = vehicleById(a.vehicleId)
              return (
                <div key={a.id} className="flex items-center gap-4 px-5 py-4 hover:bg-ice-50 transition-colors">
                  <div className="inset-well rounded-xl px-3 py-2 text-center min-w-[74px]">
                    <p className="text-[11px] font-bold text-ink-mute uppercase">{fullDate(a.date).split(',')[0]}</p>
                    <p className="text-sm font-bold text-azure-700 tabular">{a.time}</p>
                  </div>
                  {c && <Avatar name={c.name} size={38} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink truncate">{a.service}</p>
                    <p className="text-xs text-ink-mute mt-0.5 truncate">
                      {c?.name}{v ? ` · ${v.year} ${v.make} ${v.model} (${v.plate})` : ''}
                    </p>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1 text-xs text-ink-mute">
                    <Clock3 size={12} aria-hidden /> {a.durationMin} min
                  </span>
                  <Chip tone={a.status === 'confirmed' ? 'green' : a.status === 'pending' ? 'gold' : 'red'}>
                    {a.status === 'no_show' ? 'no-show' : a.status}
                  </Chip>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {booking && <BookAppointmentModal date={booking} onClose={() => setBooking(null)} />}
    </div>
  )
}
