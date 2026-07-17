import { useLayoutEffect, useRef, useState } from 'react'

/** Chart palette — validated (dataviz six checks) against white card surface. */
export const CHART = {
  blue: '#2E77D0',
  gold: '#C08A10',
  green: '#1E7A4A',
  violet: '#8A5BC8',
  /** De-emphasis / benchmark hue — not a categorical slot. */
  silver: '#8494A6',
  deep: '#194E93',
  grid: '#E8EEF5',
  axis: '#93A1B3',
  text: '#465363',
  surface: '#FFFFFF',
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver((entries) => setW(entries[0].contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, w }
}

function niceTicks(max: number, count = 4): number[] {
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const ticks: number[] = []
  for (let v = 0; v <= max + 0.001; v += step) ticks.push(v)
  return ticks
}

// ---------------------------------------------------------------------------

export function Sparkline({
  data,
  color = CHART.blue,
  height = 36,
}: {
  data: number[]
  color?: string
  height?: number
}) {
  const { ref, w } = useWidth<HTMLDivElement>()
  const max = Math.max(...data)
  const min = Math.min(...data)
  const span = max - min || 1
  const pts = data.map((v, i) => ({
    x: (i / (data.length - 1)) * (w - 8) + 4,
    y: 4 + (1 - (v - min) / span) * (height - 8),
  }))
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <div ref={ref} className="w-full" style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} aria-hidden>
          <path d={path} fill="none" stroke={color} strokeOpacity={0.4} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={last.x} cy={last.y} r={4} fill={color} stroke={CHART.surface} strokeWidth={2} />
        </svg>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------

export function ColumnChart({
  data,
  height = 220,
  color = CHART.blue,
  format,
  highlightLast = false,
}: {
  data: { label: string; value: number }[]
  height?: number
  color?: string
  format: (v: number) => string
  highlightLast?: boolean
}) {
  const { ref, w } = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const padL = 46
  const padB = 24
  const padT = 14
  const max = Math.max(...data.map((d) => d.value)) * 1.08 || 1
  const ticks = niceTicks(max)
  const plotW = w - padL - 8
  const plotH = height - padT - padB
  const band = plotW / data.length
  const barW = Math.min(24, band * 0.55)

  return (
    <div ref={ref} className="w-full relative" style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label="Column chart">
          {ticks.map((t) => {
            const y = padT + (1 - t / max) * plotH
            return (
              <g key={t}>
                <line x1={padL} x2={w - 8} y1={y} y2={y} stroke={CHART.grid} strokeWidth={1} />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize={10} fill={CHART.axis} className="tabular">
                  {t >= 1_000_000 ? `${t / 1_000_000}M` : t >= 1000 ? `${t / 1000}K` : t}
                </text>
              </g>
            )
          })}
          {data.map((d, i) => {
            const h = (d.value / max) * plotH
            const x = padL + i * band + (band - barW) / 2
            const y = padT + plotH - h
            const dim = hover !== null && hover !== i
            const fill = highlightLast && i === data.length - 1 ? CHART.deep : color
            return (
              <g key={d.label}>
                <rect
                  x={padL + i * band} y={padT} width={band} height={plotH + padB} fill="transparent"
                  onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
                />
                {h > 0 && (
                  <path
                    d={`M${x},${y + h} L${x},${y + 4} Q${x},${y} ${x + 4},${y} L${x + barW - 4},${y} Q${x + barW},${y} ${x + barW},${y + 4} L${x + barW},${y + h} Z`}
                    fill={fill}
                    opacity={dim ? 0.35 : 1}
                    style={{ transition: 'opacity 0.15s ease' }}
                    pointerEvents="none"
                  />
                )}
                <text
                  x={padL + i * band + band / 2} y={height - 6} textAnchor="middle" fontSize={10}
                  fill={CHART.axis} fontWeight={hover === i ? 600 : 400}
                >
                  {d.label}
                </text>
              </g>
            )
          })}
        </svg>
      )}
      {hover !== null && w > 0 && (
        <ChartTip x={padL + hover * ((w - padL - 8) / data.length) + ((w - padL - 8) / data.length) / 2} w={w}>
          <p className="text-[11px] text-ink-mute">{data[hover].label}</p>
          <p className="text-sm font-semibold text-ink tabular">{format(data[hover].value)}</p>
        </ChartTip>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------

export function HBarChart({
  data,
  color = CHART.blue,
  format,
}: {
  data: { label: string; value: number }[]
  color?: string
  format: (v: number) => string
}) {
  const max = Math.max(...data.map((d) => d.value)) || 1
  return (
    <div className="space-y-3.5">
      {data.map((d) => (
        <div key={d.label} className="group">
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-xs font-medium text-ink-soft">{d.label}</span>
            <span className="text-xs font-semibold text-ink tabular">{format(d.value)}</span>
          </div>
          <div className="h-3 rounded-full bg-ice-100 overflow-hidden shadow-pressed">
            <div
              className="h-full rounded-full transition-[width] duration-700 group-hover:brightness-110"
              style={{
                width: `${(d.value / max) * 100}%`,
                background: `linear-gradient(180deg, ${color}E6, ${color})`,
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------

export function LineChart({
  series,
  labels,
  height = 240,
  format,
}: {
  series: { name: string; color: string; values: number[] }[]
  labels: string[]
  height?: number
  format: (v: number) => string
}) {
  const { ref, w } = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const padL = 46
  const padB = 24
  const padT = 14
  const max = Math.max(...series.flatMap((s) => s.values)) * 1.08 || 1
  const ticks = niceTicks(max)
  const plotW = w - padL - 14
  const plotH = height - padT - padB
  const xAt = (i: number) => padL + (i / (labels.length - 1)) * plotW
  const yAt = (v: number) => padT + (1 - v / max) * plotH

  return (
    <div className="w-full">
      <div className="flex items-center gap-4 mb-3" role="list" aria-label="Series legend">
        {series.map((s) => (
          <span key={s.name} role="listitem" className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft">
            <span className="w-3 h-[3px] rounded-full" style={{ background: s.color }} aria-hidden />
            {s.name}
          </span>
        ))}
      </div>
      <div ref={ref} className="w-full relative" style={{ height }}>
        {w > 0 && (
          <svg
            width={w}
            height={height}
            role="img"
            aria-label={`Line chart: ${series.map((s) => s.name).join(' vs ')}`}
            onMouseLeave={() => setHover(null)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              const rel = e.clientX - rect.left - padL
              const idx = Math.round((rel / plotW) * (labels.length - 1))
              setHover(Math.max(0, Math.min(labels.length - 1, idx)))
            }}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={w - 14} y1={yAt(t)} y2={yAt(t)} stroke={CHART.grid} strokeWidth={1} />
                <text x={padL - 8} y={yAt(t) + 3.5} textAnchor="end" fontSize={10} fill={CHART.axis} className="tabular">
                  {t >= 1_000_000 ? `${(t / 1_000_000).toFixed(1).replace(/\.0$/, '')}M` : t >= 1000 ? `${t / 1000}K` : t}
                </text>
              </g>
            ))}
            {labels.map((l, i) =>
              i % Math.ceil(labels.length / 8) === 0 ? (
                <text key={l + i} x={xAt(i)} y={height - 6} textAnchor="middle" fontSize={10} fill={CHART.axis}>
                  {l}
                </text>
              ) : null,
            )}
            {hover !== null && (
              <line x1={xAt(hover)} x2={xAt(hover)} y1={padT} y2={padT + plotH} stroke={CHART.axis} strokeWidth={1} strokeDasharray="none" opacity={0.45} />
            )}
            {series.map((s, si) => {
              const path = s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ')
              return (
                <g key={s.name}>
                  {si === 0 && (
                    <path
                      d={`${path} L${xAt(s.values.length - 1)},${padT + plotH} L${xAt(0)},${padT + plotH} Z`}
                      fill={s.color}
                      opacity={0.1}
                    />
                  )}
                  <path d={path} fill="none" stroke={s.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                  {hover !== null && (
                    <circle cx={xAt(hover)} cy={yAt(s.values[hover])} r={4.5} fill={s.color} stroke={CHART.surface} strokeWidth={2} />
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {hover !== null && w > 0 && (
          <ChartTip x={xAt(hover)} w={w}>
            <p className="text-[11px] text-ink-mute mb-1">{labels[hover]}</p>
            {series.map((s) => (
              <p key={s.name} className="flex items-center gap-1.5 text-xs text-ink">
                <span className="w-2 h-2 rounded-full inline-block" style={{ background: s.color }} aria-hidden />
                <span className="text-ink-mute">{s.name}</span>
                <span className="font-semibold tabular ml-auto pl-3">{format(s.values[hover])}</span>
              </p>
            ))}
          </ChartTip>
        )}
      </div>
    </div>
  )
}

function ChartTip({ x, w, children }: { x: number; w: number; children: React.ReactNode }) {
  const flip = x > w - 150
  return (
    <div
      className="absolute top-1 pointer-events-none z-10 rounded-xl bg-white border border-ice-200 px-3 py-2 shadow-card-lift min-w-[120px] animate-fade-in"
      style={flip ? { right: w - x + 10 } : { left: x + 10 }}
    >
      {children}
    </div>
  )
}
