import { ButtonHTMLAttributes, ReactNode } from 'react'

export interface LightBeamButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  className?: string
  /** Three colors for the rotating beam: start → peak → end. */
  gradientColors?: [string, string, string]
}

/**
 * LightBeamButton — a button with a rotating light-beam border, driven by a
 * CSS @property angle animation (hardware-accelerated, 60fps). Ported from
 * the reference component; framer-motion/clsx replaced with plain CSS so it
 * matches the app's zero-dependency interaction style. Designed for dark
 * surfaces (used on the deep-blue Elite spotlight panel).
 */
export function LightBeamButton({
  children,
  className = '',
  gradientColors = ['#7FB3F0', '#EAF3FE', '#7FB3F0'], // azure → ice-white → azure
  ...props
}: LightBeamButtonProps) {
  const gradientString = `conic-gradient(from var(--gradient-angle), transparent 0%, ${gradientColors[0]} 40%, ${gradientColors[1]} 50%, ${gradientColors[2]} 55%, transparent 62%, transparent 100%)`

  return (
    <>
      <style>{`
        @property --gradient-angle {
          syntax: "<angle>";
          initial-value: 0deg;
          inherits: false;
        }
        @keyframes border-spin {
          from { --gradient-angle: 0deg; }
          to { --gradient-angle: 360deg; }
        }
        .animate-border-spin {
          animation: border-spin 2.4s linear infinite;
        }
        .lightbeam-btn {
          transition: transform 0.15s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease;
        }
        .lightbeam-btn:hover { transform: scale(1.02); }
        .lightbeam-btn:active { transform: scale(0.98); }
      `}</style>

      <button
        className={`lightbeam-btn group relative isolate overflow-hidden rounded-full px-8 py-3 text-sm font-semibold text-white shadow-[0_0_20px_-5px_rgba(78,146,228,0.45)] hover:shadow-[0_0_28px_-5px_rgba(127,179,240,0.65)] ${className}`}
        style={{ background: 'transparent' }}
        {...props}
      >
        <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>

        {/* Rotating gradient border */}
        <span
          aria-hidden
          className="absolute inset-0 -z-20 rounded-full animate-border-spin"
          style={{ '--gradient-angle': '0deg', background: gradientString } as React.CSSProperties}
        />

        {/* Inner fill (keeps text readable, reveals only a 1px beam ring) */}
        <span aria-hidden className="absolute inset-[1.5px] -z-10 rounded-full" style={{ background: '#0A1F3B' }} />

        {/* Hover shine */}
        <span
          aria-hidden
          className="absolute inset-0 -z-10 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          style={{ background: 'radial-gradient(circle at 50% 0%, rgba(127,179,240,0.22) 0%, transparent 60%)' }}
        />
      </button>
    </>
  )
}

export default LightBeamButton
