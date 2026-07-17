import { useState } from 'react'
import { Plus, Printer, Send, Landmark, Banknote, Smartphone, Globe, CreditCard } from 'lucide-react'
import { Card, PageHeader, Chip, SegmentedControl, Plate } from '../components/ui'
import { jmd, shortDate } from '../lib/format'
import { invoices, customerById, vehicleById, invoiceTotal, shop, Invoice, PaymentMethod } from '../data/mock'

const STATUS_TONE: Record<Invoice['status'], 'green' | 'gold' | 'blue' | 'red' | 'gray'> = {
  paid: 'green', partial: 'gold', sent: 'blue', overdue: 'red', draft: 'gray',
}

const PAY_METHODS: { name: PaymentMethod; icon: typeof Smartphone; hint: string }[] = [
  { name: 'Lynk', icon: Smartphone, hint: 'Scan QR or @irieautoworks' },
  { name: 'NCB Quisk', icon: CreditCard, hint: '876-926-4410' },
  { name: 'Bank Transfer', icon: Landmark, hint: 'NCB 351-442-889 · Scotiabank 90114-22' },
  { name: 'PayPal', icon: Globe, hint: 'pay@irieautoworks.com' },
  { name: 'Cash', icon: Banknote, hint: 'At the front desk' },
]

const GCT = 0.15

export default function Invoices() {
  const [filter, setFilter] = useState<'all' | 'invoice' | 'estimate'>('all')
  const [selId, setSelId] = useState(invoices[0].id)
  const list = invoices.filter((i) => filter === 'all' || i.kind === filter)
  const sel = invoices.find((i) => i.id === selId)!
  const c = customerById(sel.customerId)
  const v = vehicleById(sel.vehicleId)
  const subtotal = invoiceTotal(sel)
  const gct = Math.round(subtotal * GCT)
  const total = subtotal + gct
  const balance = total - sel.amountPaid

  const outstanding = invoices
    .filter((i) => i.kind === 'invoice' && i.status !== 'paid' && i.status !== 'draft')
    .reduce((s, i) => s + invoiceTotal(i) * (1 + GCT) - i.amountPaid, 0)

  return (
    <div>
      <PageHeader
        title="Invoices & Estimates"
        subtitle={`${jmd(Math.round(outstanding))} outstanding across ${invoices.filter((i) => i.status === 'overdue' || i.status === 'partial' || i.status === 'sent').length} open documents`}
        actions={
          <>
            <SegmentedControl
              options={[
                { value: 'all' as const, label: 'All' },
                { value: 'invoice' as const, label: 'Invoices' },
                { value: 'estimate' as const, label: 'Estimates' },
              ]}
              value={filter}
              onChange={(f) => {
                setFilter(f)
                const first = invoices.find((i) => f === 'all' || i.kind === f)
                if (first) setSelId(first.id)
              }}
            />
            <button className="btn-gold gold-sheen"><Plus size={15} aria-hidden /> New</button>
          </>
        }
      />

      <div className="grid lg:grid-cols-5 gap-5 items-start">
        {/* List */}
        <Card className="lg:col-span-2 overflow-hidden animate-slide-up">
          <div className="divide-y divide-cream-200 max-h-[680px] overflow-y-auto">
            {list.map((inv) => {
              const cc = customerById(inv.customerId)
              return (
                <button
                  key={inv.id}
                  onClick={() => setSelId(inv.id)}
                  className={`w-full px-4 py-3.5 text-left transition-colors ${inv.id === selId ? 'bg-forest-50/70' : 'hover:bg-cream-50'}`}
                  aria-pressed={inv.id === selId}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-ink tabular">{inv.number}</span>
                    <Chip tone={STATUS_TONE[inv.status]}>{inv.status}</Chip>
                  </div>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-xs text-ink-mute truncate">{cc.name} · {shortDate(inv.date)}</span>
                    <span className="text-[13px] font-semibold text-ink tabular">
                      {jmd(Math.round(invoiceTotal(inv) * (1 + GCT)))}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </Card>

        {/* Document */}
        <div className="lg:col-span-3 space-y-5">
          <Card className="overflow-hidden animate-slide-up">
            {/* Letterhead */}
            <div
              className="px-6 py-5 text-cream-50 flex flex-wrap items-start justify-between gap-3"
              style={{ background: 'linear-gradient(120deg, #0E4E31, #072B1E)' }}
            >
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-xl bg-cream-50 p-1 grid place-items-center shrink-0">
                  <img src="logo.svg" alt="IrieAuto logo" className="w-full h-full object-contain" draggable={false} />
                </span>
                <div>
                  <p className="font-display font-bold text-lg">
                    Irie<span className="text-gold-400">Auto</span> · {sel.kind === 'estimate' ? 'Estimate' : 'Invoice'}
                  </p>
                  <p className="text-xs text-forest-200/80 mt-1">{shop.name} · {shop.address}</p>
                  <p className="text-xs text-forest-200/80">{shop.phone} · TRN {shop.trn}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-display font-bold text-xl tabular">{sel.number}</p>
                <p className="text-xs text-forest-200/80 mt-1">Issued {shortDate(sel.date)} · Due {shortDate(sel.due)}</p>
              </div>
            </div>

            <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-cream-200 bg-cream-50">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">Billed to</p>
                <p className="text-sm font-semibold text-ink mt-0.5">{c.name}</p>
                <p className="text-xs text-ink-mute">{c.phone} · {c.area}</p>
              </div>
              <div className="flex items-center gap-2.5">
                <Plate plate={v.plate} size="sm" />
                <span className="text-xs text-ink-soft">{v.year} {v.make} {v.model}</span>
              </div>
            </div>

            {/* Lines */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px]">
                <thead>
                  <tr className="border-b border-cream-200">
                    <th className="table-head">Description</th>
                    <th className="table-head text-right">Qty</th>
                    <th className="table-head text-right">Unit</th>
                    <th className="table-head text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-200">
                  {sel.lines.map((l, i) => (
                    <tr key={i}>
                      <td className="table-cell">
                        <span className="text-ink">{l.desc}</span>
                        <Chip tone={l.type === 'labour' ? 'sage' : 'gray'}>{l.type}</Chip>
                      </td>
                      <td className="table-cell text-right tabular text-ink-soft">{l.qty}</td>
                      <td className="table-cell text-right tabular text-ink-soft">{jmd(l.unit)}</td>
                      <td className="table-cell text-right tabular font-medium text-ink">{jmd(l.qty * l.unit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="px-6 py-4 bg-cream-50 border-t border-cream-200">
              <div className="ml-auto max-w-[280px] space-y-1.5 text-sm">
                <div className="flex justify-between text-ink-soft"><span>Subtotal</span><span className="tabular">{jmd(subtotal)}</span></div>
                <div className="flex justify-between text-ink-soft"><span>GCT (15%)</span><span className="tabular">{jmd(gct)}</span></div>
                <div className="flex justify-between font-bold text-ink text-base pt-1.5 border-t border-cream-300">
                  <span>Total</span><span className="tabular">{jmd(total)}</span>
                </div>
                {sel.amountPaid > 0 && (
                  <>
                    <div className="flex justify-between text-forest-600 font-medium">
                      <span>Paid{sel.paidVia ? ` · ${sel.paidVia}` : ''}</span>
                      <span className="tabular">−{jmd(sel.amountPaid)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-ink">
                      <span>Balance</span><span className="tabular">{jmd(balance)}</span>
                    </div>
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5 mt-5">
                <button className="btn-gold gold-sheen"><Send size={14} aria-hidden /> Send via WhatsApp</button>
                <button className="btn-ghost"><Printer size={14} aria-hidden /> Print</button>
              </div>
            </div>
          </Card>

          {/* Payment methods */}
          <Card className="p-5 animate-slide-up">
            <h3 className="font-semibold text-ink text-[15px] mb-3">Accepted payment methods</h3>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {PAY_METHODS.map((m) => (
                <div
                  key={m.name}
                  className={`flex items-center gap-3 rounded-xl border p-3 transition-all ${
                    sel.paidVia === m.name
                      ? 'border-gold-300 bg-gold-50 shadow-card'
                      : 'border-cream-200 bg-cream-50'
                  }`}
                >
                  <span className="w-9 h-9 rounded-lg inset-well grid place-items-center text-forest-600">
                    <m.icon size={16} aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-ink flex items-center gap-2">
                      {m.name}
                      {sel.paidVia === m.name && <Chip tone="gold">used</Chip>}
                    </p>
                    <p className="text-[11px] text-ink-mute truncate">{m.hint}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
