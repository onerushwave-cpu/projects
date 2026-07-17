import { useMemo, useRef, useState } from 'react'
import { Camera, Check, TriangleAlert, X, Eraser, Send, ImagePlus } from 'lucide-react'
import { Card, PageHeader, Chip, Plate, Meter } from '../components/ui'
import { inspection, customerById, vehicleById, InspectionResult } from '../data/mock'

function TriToggle({
  value,
  onChange,
}: {
  value: InspectionResult
  onChange: (v: InspectionResult) => void
}) {
  const opts: { key: Exclude<InspectionResult, null>; label: string; icon: typeof Check; on: string }[] = [
    { key: 'pass', label: 'Pass', icon: Check, on: 'bg-gradient-to-b from-forest-400 to-forest-600 text-white' },
    { key: 'warn', label: 'Warn', icon: TriangleAlert, on: 'bg-gradient-to-b from-gold-300 to-gold-500 text-ink' },
    { key: 'fail', label: 'Fail', icon: X, on: 'bg-gradient-to-b from-[#C9584B] to-[#9E3025] text-white' },
  ]
  return (
    <div className="tri-toggle" role="radiogroup" aria-label="Inspection result">
      {opts.map((o) => {
        const active = value === o.key
        const Icon = o.icon
        return (
          <button
            key={o.key}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(active ? null : o.key)}
            className={active ? o.on : 'bg-transparent'}
            style={
              active
                ? {
                    boxShadow:
                      o.key === 'fail'
                        ? '0 1px 2px rgba(80,20,14,0.4), 0 4px 8px rgba(158,48,37,0.3), inset 0 1px 0 rgba(255,190,180,0.4), inset 0 -2px 3px rgba(80,20,14,0.4)'
                        : o.key === 'pass'
                          ? '0 1px 2px rgba(4,29,20,0.4), 0 4px 8px rgba(30,122,74,0.3), inset 0 1px 0 rgba(168,207,187,0.45), inset 0 -2px 3px rgba(4,29,20,0.45)'
                          : '0 1px 2px rgba(92,65,9,0.35), 0 4px 8px rgba(192,138,16,0.3), inset 0 1px 0 rgba(255,235,180,0.6), inset 0 -2px 3px rgba(122,87,11,0.35)',
                  }
                : undefined
            }
          >
            <span className="inline-flex items-center gap-1">
              <Icon size={12} strokeWidth={3} aria-hidden />
              <span className="hidden sm:inline">{o.label}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function PhotoZone({ label }: { label: string }) {
  const [preview, setPreview] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <button
      onClick={() => inputRef.current?.click()}
      className={`relative rounded-xl overflow-hidden aspect-[4/3] w-full grid place-items-center transition-all duration-200 ${
        preview
          ? 'border border-ice-300 shadow-card'
          : 'border-2 border-dashed border-ice-300 hover:border-azure-400 hover:bg-azure-50/40 active:scale-[0.98]'
      }`}
      aria-label={`Upload ${label} photo`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) setPreview(URL.createObjectURL(f))
        }}
      />
      {preview ? (
        <>
          <img src={preview} alt={`${label} photo`} className="absolute inset-0 w-full h-full object-cover" />
          <span className="absolute bottom-1.5 left-1.5 chip bg-white/90 text-ink text-[10px]">{label}</span>
        </>
      ) : (
        <span className="flex flex-col items-center gap-1.5 text-ink-faint">
          <span className="w-9 h-9 rounded-xl inset-well grid place-items-center">
            <Camera size={16} aria-hidden />
          </span>
          <span className="text-[11px] font-medium">{label}</span>
        </span>
      )}
    </button>
  )
}

function SignaturePad() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [signed, setSigned] = useState(false)

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  return (
    <div>
      <div className="inset-well rounded-xl overflow-hidden relative" style={{ background: '#FBFDFF' }}>
        <canvas
          ref={canvasRef}
          width={560}
          height={160}
          className="w-full h-[160px] touch-none cursor-crosshair"
          onPointerDown={(e) => {
            drawing.current = true
            const ctx = canvasRef.current!.getContext('2d')!
            const p = pos(e)
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return
            const ctx = canvasRef.current!.getContext('2d')!
            const p = pos(e)
            ctx.lineTo(p.x, p.y)
            ctx.strokeStyle = '#1F2521'
            ctx.lineWidth = 2
            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'
            ctx.stroke()
            setSigned(true)
          }}
          onPointerUp={() => (drawing.current = false)}
          aria-label="Customer signature area"
        />
        {!signed && (
          <p className="absolute inset-0 grid place-items-center text-sm text-ink-faint pointer-events-none">
            Customer signs here
          </p>
        )}
      </div>
      <div className="flex items-center justify-between mt-2.5">
        <button
          className="btn-ghost !px-3 !py-1.5 text-xs"
          onClick={() => {
            const ctx = canvasRef.current!.getContext('2d')!
            ctx.clearRect(0, 0, 560, 160)
            setSigned(false)
          }}
        >
          <Eraser size={13} aria-hidden /> Clear
        </button>
        <p className="text-[11px] text-ink-mute">Delroy Campbell · authorises listed work</p>
      </div>
    </div>
  )
}

export default function Inspections() {
  const [items, setItems] = useState(inspection.items)
  const v = vehicleById(inspection.vehicleId)
  const c = customerById(inspection.customerId)

  const sections = useMemo(() => {
    const map = new Map<string, typeof items>()
    for (const it of items) {
      map.set(it.section, [...(map.get(it.section) ?? []), it])
    }
    return [...map.entries()]
  }, [items])

  const done = items.filter((i) => i.result !== null).length
  const fails = items.filter((i) => i.result === 'fail').length
  const warns = items.filter((i) => i.result === 'warn').length

  return (
    <div>
      <PageHeader
        title="Digital Inspection"
        subtitle={inspection.template}
        actions={
          <button className="btn-primary sheen">
            <Send size={14} aria-hidden /> Send report to customer
          </button>
        }
      />

      <div className="grid lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          {/* Vehicle summary */}
          <Card className="p-5 animate-slide-up">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Plate plate={v.plate} />
              <p className="font-semibold text-ink">{v.year} {v.make} {v.model}</p>
              <span className="text-sm text-ink-mute">{c.name} · Tech: {inspection.tech}</span>
              <span className="ml-auto flex items-center gap-2">
                {fails > 0 && <Chip tone="red">{fails} fail</Chip>}
                {warns > 0 && <Chip tone="gold">{warns} watch</Chip>}
                <Chip tone="green">{done}/{items.length} checked</Chip>
              </span>
            </div>
            <div className="mt-3">
              <Meter value={done} max={items.length} tone={fails > 0 ? 'red' : warns > 0 ? 'gold' : 'green'} />
            </div>
          </Card>

          {/* Checklist */}
          {sections.map(([section, list], si) => (
            <Card key={section} className="overflow-hidden animate-slide-up" >
              <h2 className="px-5 pt-4 pb-3 text-xs font-bold uppercase tracking-wider text-ink-mute border-b border-ice-200 bg-ice-50">
                {section}
              </h2>
              <div className="divide-y divide-ice-200">
                {list.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">{item.label}</p>
                      {item.note && <p className="text-xs text-ink-mute mt-0.5">{item.note}</p>}
                    </div>
                    <TriToggle
                      value={item.result}
                      onChange={(val) =>
                        setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, result: val } : p)))
                      }
                    />
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>

        {/* Right rail: photos + signature */}
        <div className="space-y-5 lg:sticky lg:top-24">
          <Card className="p-5 animate-slide-up">
            <h2 className="font-semibold text-ink text-[15px] mb-1 inline-flex items-center gap-2">
              <ImagePlus size={15} className="text-ink-mute" aria-hidden /> Condition photos
            </h2>
            <p className="text-xs text-ink-mute mb-3.5">Attach walkaround shots — customers see these in the report.</p>
            <div className="grid grid-cols-2 gap-3">
              <PhotoZone label="Before — front" />
              <PhotoZone label="Before — rear" />
              <PhotoZone label="After — front" />
              <PhotoZone label="After — rear" />
            </div>
          </Card>

          <Card className="p-5 animate-slide-up">
            <h2 className="font-semibold text-ink text-[15px] mb-3">Customer authorisation</h2>
            <SignaturePad />
          </Card>
        </div>
      </div>
    </div>
  )
}
