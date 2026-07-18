import { ReactNode, useEffect } from 'react'
import { X } from 'lucide-react'

export function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center animate-fade-in" role="dialog" aria-modal="true" aria-label={title}>
      <button
        className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] cursor-default"
        onClick={onClose}
        aria-label="Close dialog"
        tabIndex={-1}
      />
      <div className="relative card3d w-full sm:max-w-[440px] max-h-[92vh] overflow-y-auto rounded-b-none sm:rounded-b-2xl p-5 md:p-6 animate-scale-in">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display font-bold text-lg text-ink">{title}</h2>
            {subtitle && <p className="text-xs text-ink-mute mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg grid place-items-center text-ink-faint hover:text-ink hover:bg-ice-100 transition-colors shrink-0"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-ink-soft mb-1.5">{label}</span>
      {children}
    </label>
  )
}

export const inputCls =
  'inset-well w-full px-3.5 py-2.5 text-sm bg-white placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-azure-400/60 rounded-xl'

export const selectCls = inputCls + ' appearance-none'
