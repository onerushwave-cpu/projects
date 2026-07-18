import { useRef, useState } from 'react'
import { Plus, Gauge, ShieldCheck, Fuel, Cog } from 'lucide-react'
import { Card, PageHeader, Plate, Chip, SearchBox, EmptyState } from '../components/ui'
import { AddVehicleModal } from '../components/forms'
import { jmd, shortDate } from '../lib/format'
import { Vehicle } from '../data/mock'
import { useStore } from '../lib/store'

/** Card with a subtle pointer-tracked 3D tilt. */
function TiltCard({ v, ownerName, active, onClick }: { v: Vehicle; ownerName: string; active: boolean; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [style, setStyle] = useState<React.CSSProperties>({})

  return (
    <div className="tilt-wrap">
      <button
        ref={ref}
        onClick={onClick}
        onMouseMove={(e) => {
          const r = ref.current!.getBoundingClientRect()
          const px = (e.clientX - r.left) / r.width - 0.5
          const py = (e.clientY - r.top) / r.height - 0.5
          setStyle({
            transform: `rotateY(${px * 7}deg) rotateX(${-py * 7}deg) translateY(-3px)`,
            boxShadow: `${-px * 14}px ${12 + py * 8}px 30px rgba(31,37,33,0.14), inset 0 1px 0 rgba(255,255,255,0.9)`,
          })
        }}
        onMouseLeave={() => setStyle({})}
        className={`card3d w-full text-left overflow-hidden will-change-transform ${
          active ? 'ring-2 ring-azure-400' : ''
        }`}
        style={{ ...style, transition: 'transform 0.2s ease-out, box-shadow 0.2s ease-out' }}
        aria-pressed={active}
      >
        {/* vehicle art */}
        <div
          className="relative h-[110px] overflow-hidden"
          style={{
            background: `linear-gradient(140deg, hsl(${v.hue} 24% 90%), hsl(${v.hue} 20% 78%))`,
          }}
        >
          <svg viewBox="0 0 200 80" className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[170px]" aria-hidden>
            <path
              d="M30 62 L38 42 Q41 34 50 34 L82 32 L100 18 Q104 14 112 14 L138 14 Q146 14 150 20 L162 34 L176 38 Q184 40 184 48 L184 58 Q184 62 180 62 Z"
              fill={`hsl(${v.hue} 30% 38%)`}
            />
            <path d="M104 20 L138 20 Q143 20 146 24 L154 33 L102 33 Z" fill={`hsl(${v.hue} 35% 72%)`} opacity="0.9" />
            <circle cx="60" cy="62" r="11" fill="#2A2F2B" />
            <circle cx="60" cy="62" r="5" fill="#B9BDB6" />
            <circle cx="152" cy="62" r="11" fill="#2A2F2B" />
            <circle cx="152" cy="62" r="5" fill="#B9BDB6" />
          </svg>
          <span className="absolute top-2.5 right-2.5">
            <Plate plate={v.plate} size="sm" />
          </span>
        </div>
        <div className="p-4">
          <p className="font-display font-bold text-[15px] text-ink">
            {v.make} {v.model}
          </p>
          <p className="text-xs text-ink-mute mt-0.5">
            {v.year} · {v.color} · {ownerName}
          </p>
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-ice-200 text-[11px] text-ink-soft">
            <span className="inline-flex items-center gap-1"><Gauge size={12} className="text-ink-faint" aria-hidden />{(v.mileageKm / 1000).toFixed(0)}K km</span>
            <span className="inline-flex items-center gap-1"><ShieldCheck size={12} className="text-ink-faint" aria-hidden />fit {shortDate(v.fitnessExpiry)}</span>
          </div>
        </div>
      </button>
    </div>
  )
}

export default function Vehicles() {
  const { data, customerById } = useStore()
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState<string | null>(data.vehicles[0]?.id ?? null)
  const [showAdd, setShowAdd] = useState(false)
  const vehicles = data.vehicles
  const t = q.trim().toLowerCase()
  const filtered = t
    ? vehicles.filter((v) => `${v.make} ${v.model} ${v.plate}`.toLowerCase().includes(t))
    : vehicles
  const sel = vehicles.find((v) => v.id === selId) ?? vehicles[0] ?? null
  const owner = sel ? customerById(sel.customerId) : undefined
  const totalSpent = sel ? sel.history.reduce((s, h) => s + h.cost, 0) : 0

  if (vehicles.length === 0) {
    return (
      <div>
        <PageHeader
          title="Vehicles"
          subtitle="Every vehicle you service, with its full history"
          actions={<button className="btn-primary sheen" onClick={() => setShowAdd(true)}><Plus size={15} aria-hidden /> Add vehicle</button>}
        />
        <Card className="animate-slide-up">
          <EmptyState title="No vehicles yet" body="Add a customer's vehicle — its service history builds up automatically as you complete jobs." />
          <div className="text-center pb-10 -mt-6">
            <button className="btn-primary sheen" onClick={() => setShowAdd(true)}>
              <Plus size={14} aria-hidden /> Add your first vehicle
            </button>
          </div>
        </Card>
        {showAdd && <AddVehicleModal onClose={() => setShowAdd(false)} />}
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Vehicles"
        subtitle={`${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'} on file`}
        actions={<button className="btn-primary sheen" onClick={() => setShowAdd(true)}><Plus size={15} aria-hidden /> Add vehicle</button>}
      />

      <div className="mb-5 max-w-sm animate-slide-up">
        <SearchBox value={q} onChange={setQ} placeholder="Search make, model, or plate…" />
      </div>

      <div className="grid lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((v) => (
            <TiltCard
              key={v.id}
              v={v}
              ownerName={customerById(v.customerId)?.name ?? '—'}
              active={v.id === sel?.id}
              onClick={() => setSelId(v.id)}
            />
          ))}
        </div>

        {/* Detail */}
        {sel && (
        <Card className="p-5 animate-slide-up lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-ink">{sel.year} {sel.make} {sel.model}</h2>
            <Plate plate={sel.plate} size="sm" />
          </div>
          <p className="text-xs text-ink-mute mt-1">
            Owner: <span className="font-medium text-ink-soft">{owner?.name ?? '—'}</span>{owner?.phone ? ` · ${owner.phone}` : ''}
          </p>

          <div className="grid grid-cols-2 gap-2.5 mt-4">
            {[
              { icon: Fuel, label: 'Engine', value: sel.engine },
              { icon: Cog, label: 'Transmission', value: sel.transmission },
              { icon: Gauge, label: 'Odometer', value: `${sel.mileageKm.toLocaleString()} km` },
              { icon: ShieldCheck, label: 'Fitness', value: shortDate(sel.fitnessExpiry) + ' ' + sel.fitnessExpiry.slice(0, 4) },
            ].map((s) => (
              <div key={s.label} className="inset-well rounded-xl p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-faint inline-flex items-center gap-1">
                  <s.icon size={11} aria-hidden />{s.label}
                </p>
                <p className="text-[13px] font-semibold text-ink mt-1 leading-snug">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between mt-5 mb-2.5">
            <h3 className="font-semibold text-ink text-sm">Service history</h3>
            <Chip tone="green">{jmd(totalSpent, { compact: true })} total</Chip>
          </div>
          {sel.history.length === 0 && (
            <p className="text-xs text-ink-mute">No service history yet — completed jobs will appear here.</p>
          )}
          <ol className="relative border-l-2 border-ice-300 ml-1.5 space-y-4 pt-1">
            {sel.history.map((h) => (
              <li key={h.date} className="pl-4 relative">
                <span
                  className="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-gradient-to-b from-azure-400 to-azure-600 border-2 border-white"
                  style={{ boxShadow: '0 1px 3px rgba(10,61,42,0.4)' }}
                  aria-hidden
                />
                <p className="text-[13px] font-medium text-ink leading-snug">{h.service}</p>
                <p className="text-[11px] text-ink-mute mt-0.5 tabular">
                  {shortDate(h.date)} {h.date.slice(0, 4)} · {h.odoKm.toLocaleString()} km
                  {h.cost > 0 && <> · <span className="font-semibold text-ink-soft">{jmd(h.cost)}</span></>}
                </p>
              </li>
            ))}
          </ol>
        </Card>
        )}
      </div>

      {showAdd && <AddVehicleModal onClose={() => setShowAdd(false)} />}
    </div>
  )
}
