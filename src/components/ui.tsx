import { ReactNode } from 'react'
import { initials } from '../lib/format'

export function Card({
  children,
  className = '',
  hover = false,
  onClick,
}: {
  children: ReactNode
  className?: string
  hover?: boolean
  onClick?: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={`card3d ${hover ? 'card3d-hover card3d-press cursor-pointer' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6 animate-slide-up">
      <div>
        <h1 className="text-2xl md:text-[28px] font-bold text-ink">{title}</h1>
        {subtitle && <p className="text-sm text-ink-mute mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5">{actions}</div>}
    </div>
  )
}

const chipStyles: Record<string, string> = {
  green: 'bg-forest-50 text-forest-700 border border-forest-100',
  gold: 'bg-gold-50 text-gold-700 border border-gold-100',
  red: 'bg-[#FBEAE8] text-[#8F2D23] border border-[#F3D3CF]',
  blue: 'bg-azure-50 text-azure-700 border border-azure-100',
  gray: 'bg-ice-100 text-ink-soft border border-ice-300',
  silver: 'bg-silver-100 text-silver-700 border border-silver-200',
}

export function Chip({ tone = 'gray', children }: { tone?: keyof typeof chipStyles; children: ReactNode }) {
  return <span className={`chip ${chipStyles[tone]}`}>{children}</span>
}

export function StatusDot({ tone }: { tone: 'green' | 'gold' | 'red' | 'blue' | 'gray' }) {
  const colors = {
    green: 'bg-status-good',
    gold: 'bg-status-warn',
    red: 'bg-status-fail',
    blue: 'bg-status-info',
    gray: 'bg-ink-faint',
  }
  return <span className={`inline-block w-1.5 h-1.5 rounded-full ${colors[tone]}`} aria-hidden />
}

const avatarHues = [152, 42, 210, 16, 262, 190, 330, 96]

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const hue = avatarHues[name.length % avatarHues.length]
  return (
    <div
      className="rounded-full grid place-items-center font-display font-semibold text-white shrink-0 select-none"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(145deg, hsl(${hue} 32% 42%), hsl(${hue} 38% 28%))`,
        boxShadow: `inset 0 1px 0 hsl(${hue} 40% 55% / 0.7), inset 0 -2px 3px hsl(${hue} 45% 15% / 0.5), 0 2px 5px rgba(31,37,33,0.18)`,
      }}
      aria-hidden
    >
      {initials(name)}
    </div>
  )
}

/** Jamaican licence plate — white plate, black characters, red island crest strip. */
export function Plate({ plate, size = 'md' }: { plate: string; size?: 'sm' | 'md' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#B9BDB6] bg-gradient-to-b from-white to-[#EAECE7] font-display font-bold text-ink tabular tracking-widest ${
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs'
      }`}
      style={{ boxShadow: 'inset 0 1px 0 #fff, inset 0 -1px 2px rgba(31,37,33,0.15), 0 1px 2px rgba(31,37,33,0.12)' }}
      title={`Licence plate ${plate}`}
    >
      <span className="w-1 self-stretch rounded-sm bg-gradient-to-b from-[#1E7A4A] via-[#D4AF37] to-[#1F2521]" aria-hidden />
      {plate}
    </span>
  )
}

export function Meter({ value, max, tone = 'green' }: { value: number; max: number; tone?: 'green' | 'gold' | 'red' }) {
  const pct = Math.min(100, Math.round((value / max) * 100))
  const fills = {
    green: 'bg-gradient-to-r from-forest-500 to-forest-400',
    gold: 'bg-gradient-to-r from-gold-500 to-gold-400',
    red: 'bg-gradient-to-r from-[#B3382C] to-[#C9584B]',
  }
  const tracks = { green: 'bg-forest-50', gold: 'bg-gold-50', red: 'bg-[#FBEAE8]' }
  return (
    <div className={`h-2 rounded-full overflow-hidden ${tracks[tone]}`} role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div
        className={`h-full rounded-full ${fills[tone]} transition-[width] duration-700`}
        style={{ width: `${pct}%`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)' }}
      />
    </div>
  )
}

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
}) {
  return (
    <div className="relative">
      <svg
        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
        width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"
        aria-hidden
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.2-3.2" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="inset-well w-full pl-10 pr-4 py-2.5 text-sm bg-ice-100 placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-azure-400/60 rounded-xl"
      />
    </div>
  )
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="inset-well inline-flex p-1 gap-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
            value === o.value
              ? 'bg-white text-ink shadow-card'
              : 'text-ink-mute hover:text-ink-soft active:scale-95'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="text-center py-14 px-6">
      <div className="mx-auto w-12 h-12 rounded-2xl inset-well grid place-items-center text-ink-faint mb-3">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </svg>
      </div>
      <p className="font-display font-semibold text-ink">{title}</p>
      <p className="text-sm text-ink-mute mt-1">{body}</p>
    </div>
  )
}
