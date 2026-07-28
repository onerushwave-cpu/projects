import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Modal, Field, inputCls, selectCls } from './Modal'
import { useStore, GCT_RATE } from '../lib/store'
import { jmd, TODAY } from '../lib/format'
import { Invoice, InvoiceLine, PaymentMethod, invoiceTotal } from '../data/mock'

/* ---------------------------------------------------------------- customer */

export function AddCustomerModal({ onClose, onCreated }: { onClose: () => void; onCreated?: (id: string) => void }) {
  const { addCustomer } = useStore()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [area, setArea] = useState('')
  const [notes, setNotes] = useState('')

  return (
    <Modal title="Add customer" subtitle="A new customer file for your shop" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const c = addCustomer({ name: name.trim(), phone, email, area, notes })
          onCreated?.(c.id)
          onClose()
        }}
      >
        <Field label="Full name *">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Delroy Campbell" required autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone">
            <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(876) 555-0123" />
          </Field>
          <Field label="Area">
            <input className={inputCls} value={area} onChange={(e) => setArea(e.target.value)} placeholder="Half Way Tree" />
          </Field>
        </div>
        <Field label="Email">
          <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
        </Field>
        <Field label="Notes">
          <textarea className={inputCls + ' min-h-[70px]'} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything the team should know" />
        </Field>
        <button type="submit" className="btn-primary sheen w-full">Save customer</button>
      </form>
    </Modal>
  )
}

/* ----------------------------------------------------------------- vehicle */

export function AddVehicleModal({ onClose, customerId }: { onClose: () => void; customerId?: string }) {
  const { data, addVehicle } = useStore()
  const [owner, setOwner] = useState(customerId ?? data.customers[0]?.id ?? '')
  const [plate, setPlate] = useState('')
  const [make, setMake] = useState('')
  const [model, setModel] = useState('')
  const [year, setYear] = useState('2018')
  const [color, setColor] = useState('')
  const [mileage, setMileage] = useState('')

  return (
    <Modal title="Add vehicle" subtitle="Attach a vehicle to a customer" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!owner || !plate.trim() || !make.trim() || !model.trim()) return
          addVehicle({
            customerId: owner,
            plate: plate.trim().toUpperCase(),
            make: make.trim(), model: model.trim(),
            year: Number(year) || 2018, color: color || '—',
            engine: '—', transmission: '—',
            mileageKm: Number(mileage) || 0,
            fitnessExpiry: TODAY, regExpiry: TODAY,
          })
          onClose()
        }}
      >
        <Field label="Owner *">
          <select className={selectCls} value={owner} onChange={(e) => setOwner(e.target.value)} required>
            {data.customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Licence plate *">
            <input className={inputCls} value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="1234 AB" required autoFocus />
          </Field>
          <Field label="Year">
            <input type="number" className={inputCls} value={year} onChange={(e) => setYear(e.target.value)} min={1970} max={2030} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Make *">
            <input className={inputCls} value={make} onChange={(e) => setMake(e.target.value)} placeholder="Toyota" required />
          </Field>
          <Field label="Model *">
            <input className={inputCls} value={model} onChange={(e) => setModel(e.target.value)} placeholder="Probox" required />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Colour">
            <input className={inputCls} value={color} onChange={(e) => setColor(e.target.value)} placeholder="White" />
          </Field>
          <Field label="Odometer (km)">
            <input type="number" className={inputCls} value={mileage} onChange={(e) => setMileage(e.target.value)} min={0} />
          </Field>
        </div>
        <button type="submit" className="btn-primary sheen w-full" disabled={data.customers.length === 0}>
          Save vehicle
        </button>
        {data.customers.length === 0 && (
          <p className="text-[11px] text-status-warn text-center">Add a customer first — vehicles belong to customers.</p>
        )}
      </form>
    </Modal>
  )
}

/* --------------------------------------------------------------------- job */

export function NewJobModal({ onClose }: { onClose: () => void }) {
  const { data, addJob, customerById } = useStore()
  const [vehicleId, setVehicleId] = useState(data.vehicles[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [tech, setTech] = useState('')
  const [estimate, setEstimate] = useState('')
  const [priority, setPriority] = useState<'normal' | 'high'>('normal')
  const [notes, setNotes] = useState('')

  return (
    <Modal title="New job" subtitle="Open a work order" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          const vehicle = data.vehicles.find((v) => v.id === vehicleId)
          if (!vehicle || !title.trim()) return
          addJob({
            vehicleId, customerId: vehicle.customerId,
            title: title.trim(), status: 'intake',
            techName: tech.trim() || 'Unassigned',
            promised: TODAY,
            estimate: Number(estimate) || 0,
            priority, notes,
          })
          onClose()
        }}
      >
        <Field label="Vehicle *">
          <select className={selectCls} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} required>
            {data.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} — {v.make} {v.model} ({customerById(v.customerId)?.name})
              </option>
            ))}
          </select>
        </Field>
        <Field label="What needs doing? *">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Full service + brake check" required autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Technician">
            <input className={inputCls} value={tech} onChange={(e) => setTech(e.target.value)} placeholder="Unassigned" />
          </Field>
          <Field label="Estimate (J$)">
            <input type="number" className={inputCls} value={estimate} onChange={(e) => setEstimate(e.target.value)} min={0} />
          </Field>
        </div>
        <Field label="Priority">
          <select className={selectCls} value={priority} onChange={(e) => setPriority(e.target.value as 'normal' | 'high')}>
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </select>
        </Field>
        <Field label="Notes">
          <textarea className={inputCls + ' min-h-[60px]'} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <button type="submit" className="btn-primary sheen w-full" disabled={data.vehicles.length === 0}>
          Open job
        </button>
        {data.vehicles.length === 0 && (
          <p className="text-[11px] text-status-warn text-center">Add a vehicle first — jobs are opened against a vehicle.</p>
        )}
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------- appointment */

export function BookAppointmentModal({ onClose, date }: { onClose: () => void; date?: string }) {
  const { data, addAppointment, customerById } = useStore()
  const [vehicleId, setVehicleId] = useState(data.vehicles[0]?.id ?? '')
  const [when, setWhen] = useState(date ?? TODAY)
  const [time, setTime] = useState('09:00')
  const [service, setService] = useState('')
  const [duration, setDuration] = useState('60')

  return (
    <Modal title="Book appointment" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          const vehicle = data.vehicles.find((v) => v.id === vehicleId)
          if (!vehicle || !service.trim()) return
          addAppointment({
            date: when, time, customerId: vehicle.customerId, vehicleId,
            service: service.trim(), durationMin: Number(duration) || 60,
          })
          onClose()
        }}
      >
        <Field label="Vehicle *">
          <select className={selectCls} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} required>
            {data.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} — {v.make} {v.model} ({customerById(v.customerId)?.name})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Service *">
          <input className={inputCls} value={service} onChange={(e) => setService(e.target.value)} placeholder="e.g. Minor service" required autoFocus />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Date">
            <input type="date" className={inputCls} value={when} onChange={(e) => setWhen(e.target.value)} />
          </Field>
          <Field label="Time">
            <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
          <Field label="Minutes">
            <input type="number" className={inputCls} value={duration} onChange={(e) => setDuration(e.target.value)} min={15} step={15} />
          </Field>
        </div>
        <button type="submit" className="btn-primary sheen w-full" disabled={data.vehicles.length === 0}>
          Book it
        </button>
        {data.vehicles.length === 0 && (
          <p className="text-[11px] text-status-warn text-center">Add a customer and vehicle first.</p>
        )}
      </form>
    </Modal>
  )
}

/* -------------------------------------------------------------------- part */

export function AddPartModal({ onClose }: { onClose: () => void }) {
  const { addPart } = useStore()
  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [category, setCategory] = useState('General')
  const [supplier, setSupplier] = useState('')
  const [stock, setStock] = useState('0')
  const [reorderAt, setReorderAt] = useState('2')
  const [costPrice, setCostPrice] = useState('')
  const [sellPrice, setSellPrice] = useState('')

  return (
    <Modal title="Add part" subtitle="Track a stock item" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          addPart({
            name: name.trim(),
            sku: sku.trim() || name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 14),
            category, supplier: supplier || '—',
            stock: Number(stock) || 0, reorderAt: Number(reorderAt) || 1,
            costPrice: Number(costPrice) || 0, sellPrice: Number(sellPrice) || 0,
            location: '—',
          })
          onClose()
        }}
      >
        <Field label="Part name *">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Oil filter — Toyota 90915" required autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="SKU">
            <input className={inputCls} value={sku} onChange={(e) => setSku(e.target.value)} placeholder="auto" />
          </Field>
          <Field label="Category">
            <input className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} />
          </Field>
        </div>
        <Field label="Supplier">
          <input className={inputCls} value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. Tank-Weld Auto" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="In stock">
            <input type="number" className={inputCls} value={stock} onChange={(e) => setStock(e.target.value)} min={0} />
          </Field>
          <Field label="Reorder at">
            <input type="number" className={inputCls} value={reorderAt} onChange={(e) => setReorderAt(e.target.value)} min={1} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cost (J$)">
            <input type="number" className={inputCls} value={costPrice} onChange={(e) => setCostPrice(e.target.value)} min={0} />
          </Field>
          <Field label="Sell (J$)">
            <input type="number" className={inputCls} value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} min={0} />
          </Field>
        </div>
        <button type="submit" className="btn-primary sheen w-full">Save part</button>
      </form>
    </Modal>
  )
}

/* ----------------------------------------------------------------- invoice */

export function NewInvoiceModal({ onClose, kind: initialKind }: { onClose: () => void; kind?: 'invoice' | 'estimate' }) {
  const { data, addInvoice, customerById } = useStore()
  const [vehicleId, setVehicleId] = useState(data.vehicles[0]?.id ?? '')
  const [kind, setKind] = useState<'invoice' | 'estimate'>(initialKind ?? 'invoice')
  const [lines, setLines] = useState<InvoiceLine[]>([{ desc: '', qty: 1, unit: 0, type: 'labour' }])

  const subtotal = lines.reduce((s, l) => s + l.qty * l.unit, 0)

  function setLine(i: number, patch: Partial<InvoiceLine>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)))
  }

  return (
    <Modal title={kind === 'estimate' ? 'New estimate' : 'New invoice'} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          const vehicle = data.vehicles.find((v) => v.id === vehicleId)
          const valid = lines.filter((l) => l.desc.trim() && l.qty > 0)
          if (!vehicle || valid.length === 0) return
          addInvoice({ customerId: vehicle.customerId, vehicleId, kind, lines: valid })
          onClose()
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <select className={selectCls} value={kind} onChange={(e) => setKind(e.target.value as 'invoice' | 'estimate')}>
              <option value="invoice">Invoice</option>
              <option value="estimate">Estimate</option>
            </select>
          </Field>
          <Field label="Vehicle *">
            <select className={selectCls} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} required>
              {data.vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} · {customerById(v.customerId)?.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div>
          <p className="text-xs font-semibold text-ink-soft mb-1.5">Line items *</p>
          <div className="space-y-2">
            {lines.map((l, i) => (
              <div key={i} className="flex gap-2 items-center">
                <input
                  className={inputCls + ' flex-1'}
                  value={l.desc}
                  onChange={(e) => setLine(i, { desc: e.target.value })}
                  placeholder="Description"
                />
                <input
                  type="number" min={1}
                  className={inputCls + ' !w-14 !px-2 text-center'}
                  value={l.qty}
                  onChange={(e) => setLine(i, { qty: Number(e.target.value) || 1 })}
                  aria-label="Quantity"
                />
                <input
                  type="number" min={0}
                  className={inputCls + ' !w-24 !px-2'}
                  value={l.unit || ''}
                  onChange={(e) => setLine(i, { unit: Number(e.target.value) || 0 })}
                  placeholder="J$ unit"
                  aria-label="Unit price"
                />
                <button
                  type="button"
                  onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                  className="w-8 h-8 rounded-lg grid place-items-center text-ink-faint hover:text-status-fail shrink-0"
                  aria-label="Remove line"
                  disabled={lines.length === 1}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, { desc: '', qty: 1, unit: 0, type: 'part' }])}
            className="btn-ghost !px-3 !py-1.5 !text-xs mt-2"
          >
            <Plus size={13} aria-hidden /> Add line
          </button>
        </div>

        <div className="inset-well rounded-xl p-3.5 text-sm space-y-1">
          <div className="flex justify-between text-ink-soft"><span>Subtotal</span><span className="tabular">{jmd(subtotal)}</span></div>
          <div className="flex justify-between text-ink-soft"><span>GCT (15%)</span><span className="tabular">{jmd(Math.round(subtotal * GCT_RATE))}</span></div>
          <div className="flex justify-between font-bold text-ink"><span>Total</span><span className="tabular">{jmd(Math.round(subtotal * (1 + GCT_RATE)))}</span></div>
        </div>

        <button type="submit" className="btn-primary sheen w-full" disabled={data.vehicles.length === 0}>
          Create {kind}
        </button>
        {data.vehicles.length === 0 && (
          <p className="text-[11px] text-status-warn text-center">Add a customer and vehicle first.</p>
        )}
      </form>
    </Modal>
  )
}

/* ----------------------------------------------------------------- payment */

const METHODS: PaymentMethod[] = ['Lynk', 'NCB Quisk', 'Bank Transfer', 'PayPal', 'Cash']

export function RecordPaymentModal({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const { recordPayment, customerById } = useStore()
  const total = useMemo(() => Math.round(invoiceTotal(invoice) * (1 + GCT_RATE)), [invoice])
  const balance = total - invoice.amountPaid
  const [amount, setAmount] = useState(String(balance))
  const [method, setMethod] = useState<PaymentMethod>('Lynk')
  const customer = customerById(invoice.customerId)

  return (
    <Modal
      title="Record payment"
      subtitle={`${invoice.number} · ${customer?.name ?? ''} · balance ${jmd(balance)}`}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          const amt = Math.round(Number(amount))
          if (!amt || amt <= 0) return
          recordPayment(invoice.id, Math.min(amt, balance), method)
          onClose()
        }}
      >
        <Field label="Amount received (J$) *">
          <input
            type="number" min={1} max={balance}
            className={inputCls} value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required autoFocus
          />
        </Field>
        <div className="flex gap-2">
          {[0.5, 1].map((f) => (
            <button
              key={f} type="button"
              onClick={() => setAmount(String(Math.round(balance * f)))}
              className="btn-ghost !px-3 !py-1.5 !text-xs"
            >
              {f === 1 ? 'Full balance' : 'Half'}
            </button>
          ))}
        </div>
        <Field label="Payment method *">
          <div className="grid grid-cols-2 gap-2">
            {METHODS.map((m) => (
              <button
                key={m} type="button"
                onClick={() => setMethod(m)}
                className={`rounded-xl border px-3 py-2.5 text-[13px] font-semibold transition-all active:scale-95 ${
                  method === m
                    ? 'border-azure-400 bg-azure-50 text-azure-700 shadow-card'
                    : 'border-ice-300 bg-white text-ink-soft hover:border-ice-400'
                }`}
                aria-pressed={method === m}
              >
                {m}
              </button>
            ))}
          </div>
        </Field>
        <button type="submit" className="btn-primary sheen w-full">
          Record {jmd(Math.round(Number(amount) || 0))} via {method}
        </button>
        <p className="text-[11px] text-ink-faint text-center">
          The invoice status updates automatically — paid in full or partial.
        </p>
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------------ thread */

export function NewThreadModal({ onClose, onCreated, customerId: presetCustomerId }: { onClose: () => void; onCreated?: (id: string) => void; customerId?: string }) {
  const { data, addThread } = useStore()
  const [customerId, setCustomerId] = useState(presetCustomerId ?? data.customers[0]?.id ?? '')
  const [channel, setChannel] = useState<'WhatsApp' | 'SMS' | 'In-app'>('WhatsApp')
  const [message, setMessage] = useState('')

  return (
    <Modal title="New conversation" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!customerId || !message.trim()) return
          const t = addThread(customerId, channel, message.trim())
          onCreated?.(t.id)
          onClose()
        }}
      >
        <Field label="Customer *">
          <select className={selectCls} value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
            {data.customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Channel">
          <select className={selectCls} value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)}>
            <option>WhatsApp</option>
            <option>SMS</option>
            <option>In-app</option>
          </select>
        </Field>
        <Field label="First message *">
          <textarea className={inputCls + ' min-h-[70px]'} value={message} onChange={(e) => setMessage(e.target.value)} required autoFocus />
        </Field>
        <button type="submit" className="btn-primary sheen w-full" disabled={data.customers.length === 0}>
          Send
        </button>
        {data.customers.length === 0 && (
          <p className="text-[11px] text-status-warn text-center">Add a customer first.</p>
        )}
      </form>
    </Modal>
  )
}
