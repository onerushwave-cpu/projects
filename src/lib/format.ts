export function jmd(amount: number, opts: { compact?: boolean } = {}): string {
  if (opts.compact) {
    if (Math.abs(amount) >= 1_000_000) return `J$${(amount / 1_000_000).toFixed(1)}M`
    if (Math.abs(amount) >= 1_000) return `J$${(amount / 1_000).toFixed(0)}K`
  }
  return `J$${amount.toLocaleString('en-JM', { maximumFractionDigits: 0 })}`
}

export function shortDate(iso: string): string {
  const d = new Date(iso + 'T12:00:00')
  return d.toLocaleDateString('en-JM', { month: 'short', day: 'numeric' })
}

export function fullDate(iso: string): string {
  const d = new Date(iso + 'T12:00:00')
  return d.toLocaleDateString('en-JM', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

export function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

/** Today inside the mock-data world. */
export const TODAY = '2026-07-16'

/** WhatsApp deep link — Jamaican numbers get the +1 prefix; without a
 *  number WhatsApp opens its share chooser. */
export function waLink(phone: string | undefined, text: string): string {
  const digits = (phone ?? '').replace(/\D/g, '')
  const target = digits.length === 10 ? `1${digits}` : digits
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`
}

/** tel: link for click-to-call. */
export function telLink(phone: string): string {
  return `tel:+1${phone.replace(/\D/g, '')}`
}
