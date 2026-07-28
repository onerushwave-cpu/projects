import { useMemo, useState } from 'react'
import { Plus, Phone, Mail, MapPin, ChevronRight, MessageSquare, CalendarPlus, UserPlus, Car } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Card, PageHeader, Chip, Plate, Avatar, SearchBox, EmptyState } from '../components/ui'
import { AddCustomerModal, AddVehicleModal, BookAppointmentModal, NewThreadModal } from '../components/forms'
import { jmd, shortDate } from '../lib/format'
import { useStore } from '../lib/store'

export default function Customers() {
  const { data, vehicleById } = useStore()
  const [q, setQ] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(data.customers[0]?.id ?? null)
  const [modal, setModal] = useState<'add' | 'vehicle' | 'book' | 'message' | null>(null)
  const navigate = useNavigate()

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return data.customers
    return data.customers.filter(
      (c) =>
        c.name.toLowerCase().includes(t) ||
        c.area.toLowerCase().includes(t) ||
        c.vehicleIds.some((vid) => vehicleById(vid)?.plate.toLowerCase().includes(t)),
    )
  }, [q, data.customers, vehicleById])

  const sel = data.customers.find((c) => c.id === selectedId) ?? data.customers[0] ?? null

  if (data.customers.length === 0) {
    return (
      <div>
        <PageHeader
          title="Customers"
          subtitle="Your customer files live here"
          actions={<button className="btn-primary sheen" onClick={() => setModal('add')}><Plus size={15} aria-hidden /> Add customer</button>}
        />
        <Card className="animate-slide-up">
          <EmptyState title="No customers yet" body="Add your first customer — vehicles, jobs, and invoices all connect to their file." />
          <div className="text-center pb-10 -mt-6">
            <button className="btn-primary sheen" onClick={() => setModal('add')}>
              <UserPlus size={14} aria-hidden /> Add your first customer
            </button>
          </div>
        </Card>
        {modal === 'add' && <AddCustomerModal onClose={() => setModal(null)} onCreated={setSelectedId} />}
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle={`${data.customers.length} on file · ${data.customers.filter((c) => c.tags.includes('VIP')).length} VIP · ${data.customers.filter((c) => c.tags.includes('Fleet')).length} fleet accounts`}
        actions={<button className="btn-primary sheen" onClick={() => setModal('add')}><Plus size={15} aria-hidden /> Add customer</button>}
      />

      <div className="grid lg:grid-cols-5 gap-5 items-start">
        {/* List */}
        <Card className="lg:col-span-2 overflow-hidden animate-slide-up">
          <div className="p-4 border-b border-ice-200">
            <SearchBox value={q} onChange={setQ} placeholder="Search name, area, or plate…" />
          </div>
          <div className="divide-y divide-ice-200 max-h-[620px] overflow-y-auto">
            {filtered.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors ${
                  c.id === sel?.id ? 'bg-azure-50/70' : 'hover:bg-ice-50'
                }`}
                aria-pressed={c.id === sel?.id}
              >
                <Avatar name={c.name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink flex items-center gap-2">
                    {c.name}
                    {c.tags.map((t) => (
                      <Chip key={t} tone={t === 'VIP' ? 'gold' : t === 'Fleet' ? 'blue' : 'silver'}>{t}</Chip>
                    ))}
                  </p>
                  <p className="text-xs text-ink-mute mt-0.5 truncate">
                    {c.area || '—'} · {c.vehicleIds.length} vehicle{c.vehicleIds.length === 1 ? '' : 's'} · last visit {shortDate(c.lastVisit)}
                  </p>
                </div>
                <ChevronRight size={15} className={`shrink-0 ${c.id === sel?.id ? 'text-azure-500' : 'text-ink-faint'}`} aria-hidden />
              </button>
            ))}
            {filtered.length === 0 && <EmptyState title="No customers found" body="Try a different name, area, or plate number." />}
          </div>
        </Card>

        {/* Profile */}
        {sel && (
          <div className="lg:col-span-3 space-y-5">
            <Card className="p-5 md:p-6 animate-slide-up">
              <div className="flex flex-wrap items-start gap-4">
                <Avatar name={sel.name} size={64} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display font-bold text-xl text-ink flex items-center gap-2 flex-wrap">
                    {sel.name}
                    {sel.tags.map((t) => (
                      <Chip key={t} tone={t === 'VIP' ? 'gold' : t === 'Fleet' ? 'blue' : 'silver'}>{t}</Chip>
                    ))}
                  </h2>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-2 text-[13px] text-ink-soft">
                    {sel.phone && <span className="inline-flex items-center gap-1.5"><Phone size={13} className="text-ink-faint" aria-hidden />{sel.phone}</span>}
                    {sel.email && <span className="inline-flex items-center gap-1.5"><Mail size={13} className="text-ink-faint" aria-hidden />{sel.email}</span>}
                    {sel.area && <span className="inline-flex items-center gap-1.5"><MapPin size={13} className="text-ink-faint" aria-hidden />{sel.area}</span>}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button className="btn-ghost !px-3" onClick={() => setModal('message')}><MessageSquare size={14} aria-hidden /> Message</button>
                  <button className="btn-primary !px-3" onClick={() => setModal('book')}><CalendarPlus size={14} aria-hidden /> Book</button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 mt-5">
                {[
                  { label: 'Lifetime spend', value: jmd(sel.lifetimeSpend, { compact: true }) },
                  { label: 'Visits', value: String(sel.visits) },
                  { label: 'Customer since', value: `${shortDate(sel.since)} ${sel.since.slice(0, 4)}` },
                ].map((s) => (
                  <div key={s.label} className="inset-well rounded-xl p-3.5 text-center">
                    <p className="font-display font-bold text-lg text-ink tabular leading-tight">{s.value}</p>
                    <p className="text-[11px] text-ink-mute mt-1">{s.label}</p>
                  </div>
                ))}
              </div>

              {sel.notes && (
                <div className="mt-5 rounded-xl bg-azure-50 border border-azure-100 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-azure-700 mb-1">Shop notes</p>
                  <p className="text-[13px] text-ink-soft leading-relaxed">{sel.notes}</p>
                </div>
              )}
            </Card>

            <Card className="overflow-hidden animate-slide-up">
              <div className="flex items-center justify-between px-5 pt-4 pb-3">
                <h3 className="font-semibold text-ink text-[15px]">Vehicles</h3>
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setModal('vehicle')}>
                  <Car size={13} aria-hidden /> Add vehicle
                </button>
              </div>
              <div className="divide-y divide-ice-200">
                {sel.vehicleIds.length === 0 && (
                  <p className="px-5 pb-5 text-xs text-ink-mute">No vehicles on file yet.</p>
                )}
                {sel.vehicleIds.map((vid) => {
                  const v = vehicleById(vid)
                  if (!v) return null
                  return (
                    <div key={vid} className="flex items-center gap-4 px-5 py-4 hover:bg-ice-50 transition-colors">
                      <Plate plate={v.plate} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-ink">{v.year} {v.make} {v.model}</p>
                        <p className="text-xs text-ink-mute mt-0.5">
                          {v.color} · {v.mileageKm.toLocaleString()} km
                        </p>
                      </div>
                      {v.history[0] && (
                        <div className="text-right">
                          <p className="text-xs text-ink-mute">last service</p>
                          <p className="text-[13px] font-semibold text-ink">{shortDate(v.history[0].date)}</p>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </Card>
          </div>
        )}
      </div>

      {modal === 'add' && <AddCustomerModal onClose={() => setModal(null)} onCreated={setSelectedId} />}
      {modal === 'vehicle' && sel && <AddVehicleModal onClose={() => setModal(null)} customerId={sel.id} />}
      {modal === 'book' && <BookAppointmentModal onClose={() => setModal(null)} />}
      {modal === 'message' && sel && (
        <NewThreadModal customerId={sel.id} onClose={() => setModal(null)} onCreated={() => navigate('/messages')} />
      )}
    </div>
  )
}
