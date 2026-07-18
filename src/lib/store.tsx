import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react'
import {
  Customer, Vehicle, Job, Appointment, Invoice, Part, Thread, Inspection,
  InspectionResult, JobStatus, PaymentMethod, InvoiceLine,
  customers as seedCustomers, vehicles as seedVehicles, jobs as seedJobs,
  appointments as seedAppointments, invoices as seedInvoices, parts as seedParts,
  threads as seedThreads, inspection as seedInspection, invoiceTotal,
} from '../data/mock'
import { Plan } from './rbac'
import { useAuth } from './auth'
import { TODAY } from './format'

export interface ShopData {
  /** True when this workspace was seeded with the demo shop's data. */
  seeded: boolean
  /** Subscription tier controlling feature access. */
  plan: Plan
  customers: Customer[]
  vehicles: Vehicle[]
  jobs: Job[]
  appointments: Appointment[]
  invoices: Invoice[]
  parts: Part[]
  threads: Thread[]
  inspections: Inspection[]
}

function emptyData(): ShopData {
  return {
    seeded: false,
    plan: 'free',
    customers: [], vehicles: [], jobs: [], appointments: [],
    invoices: [], parts: [], threads: [], inspections: [],
  }
}

function demoData(): ShopData {
  return {
    seeded: true,
    plan: 'pro',
    customers: seedCustomers, vehicles: seedVehicles, jobs: seedJobs,
    appointments: seedAppointments, invoices: seedInvoices, parts: seedParts,
    threads: seedThreads, inspections: [seedInspection],
  }
}

export const GCT_RATE = 0.15

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

export const INSPECTION_TEMPLATE: { section: string; label: string }[] = [
  { section: 'Under Hood', label: 'Engine oil level & condition' },
  { section: 'Under Hood', label: 'Coolant level & hoses' },
  { section: 'Under Hood', label: 'Drive belt condition' },
  { section: 'Under Hood', label: 'Battery terminals & hold-down' },
  { section: 'Under Hood', label: 'Air filter element' },
  { section: 'Brakes & Tyres', label: 'Front pads & rotors' },
  { section: 'Brakes & Tyres', label: 'Rear brakes' },
  { section: 'Brakes & Tyres', label: 'Tyre tread depth (all four)' },
  { section: 'Brakes & Tyres', label: 'Spare tyre & jack kit' },
  { section: 'Fitness Checklist', label: 'Headlamps, brake & reverse lights' },
  { section: 'Fitness Checklist', label: 'Horn operation' },
  { section: 'Fitness Checklist', label: 'Handbrake travel & hold' },
  { section: 'Fitness Checklist', label: 'Windscreen & wiper condition' },
  { section: 'Fitness Checklist', label: 'Seatbelts & anchor points' },
  { section: 'Under Vehicle', label: 'Exhaust system & mounts' },
  { section: 'Under Vehicle', label: 'CV boots & joints' },
  { section: 'Under Vehicle', label: 'Suspension bushings & links' },
  { section: 'Under Vehicle', label: 'Fluid leaks (engine / trans / diff)' },
]

interface StoreValue {
  data: ShopData
  customerById: (id: string) => Customer | undefined
  vehicleById: (id: string) => Vehicle | undefined

  setPlan: (plan: Plan) => void
  addCustomer: (c: Omit<Customer, 'id' | 'vehicleIds' | 'lifetimeSpend' | 'visits' | 'since' | 'lastVisit' | 'tags'>) => Customer
  addVehicle: (v: Omit<Vehicle, 'id' | 'history' | 'hue'>) => Vehicle
  addJob: (j: Omit<Job, 'id' | 'createdAt' | 'bay'>) => Job
  setJobStatus: (jobId: string, status: JobStatus) => void
  addAppointment: (a: Omit<Appointment, 'id' | 'status'>) => Appointment
  addPart: (p: Omit<Part, 'id'>) => Part
  restockPart: (partId: string, qty: number) => void
  addInvoice: (inv: { customerId: string; vehicleId: string; kind: 'invoice' | 'estimate'; lines: InvoiceLine[] }) => Invoice
  recordPayment: (invoiceId: string, amount: number, method: PaymentMethod) => void
  addThread: (customerId: string, channel: Thread['channel'], firstMessage: string) => Thread
  sendMessage: (threadId: string, text: string) => void
  startInspection: (jobId: string, tech: string) => Inspection
  setInspectionResult: (inspectionId: string, itemId: string, result: InspectionResult, note?: string) => void
}

const StoreContext = createContext<StoreValue | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const storageKey = user ? `irieauto.data.${user.email}` : null

  const [data, setData] = useState<ShopData>(emptyData)

  // Load (or initialise) the signed-in user's workspace.
  useEffect(() => {
    if (!storageKey || !user) return
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as ShopData
        setData({ ...parsed, plan: parsed.plan ?? (parsed.seeded ? 'pro' : 'free') })
        return
      }
    } catch {
      /* corrupted storage falls through to a fresh workspace */
    }
    setData(user.provider === 'demo' ? demoData() : emptyData())
  }, [storageKey, user])

  const update = useCallback(
    (fn: (d: ShopData) => ShopData) => {
      setData((prev) => {
        const next = fn(prev)
        if (storageKey) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(next))
          } catch {
            /* quota exceeded — keep in-memory state */
          }
        }
        return next
      })
    },
    [storageKey],
  )

  const value = useMemo<StoreValue>(() => {
    const customerById = (id: string) => data.customers.find((c) => c.id === id)
    const vehicleById = (id: string) => data.vehicles.find((v) => v.id === id)

    return {
      data,
      customerById,
      vehicleById,

      setPlan(plan) {
        update((d) => ({ ...d, plan }))
      },

      addCustomer(c) {
        const customer: Customer = {
          ...c, id: uid('c'), vehicleIds: [], lifetimeSpend: 0, visits: 0,
          since: TODAY, lastVisit: TODAY, tags: ['New'],
        }
        update((d) => ({ ...d, customers: [customer, ...d.customers] }))
        return customer
      },

      addVehicle(v) {
        const vehicle: Vehicle = { ...v, id: uid('v'), history: [], hue: Math.floor(Math.random() * 360) }
        update((d) => ({
          ...d,
          vehicles: [vehicle, ...d.vehicles],
          customers: d.customers.map((c) =>
            c.id === v.customerId ? { ...c, vehicleIds: [...c.vehicleIds, vehicle.id] } : c,
          ),
        }))
        return vehicle
      },

      addJob(j) {
        const job: Job = { ...j, id: uid('j'), createdAt: TODAY, bay: null }
        update((d) => ({ ...d, jobs: [job, ...d.jobs] }))
        return job
      },

      setJobStatus(jobId, status) {
        update((d) => ({ ...d, jobs: d.jobs.map((j) => (j.id === jobId ? { ...j, status } : j)) }))
      },

      addAppointment(a) {
        const appt: Appointment = { ...a, id: uid('a'), status: 'confirmed' }
        update((d) => ({ ...d, appointments: [...d.appointments, appt] }))
        return appt
      },

      addPart(p) {
        const part: Part = { ...p, id: uid('p') }
        update((d) => ({ ...d, parts: [part, ...d.parts] }))
        return part
      },

      restockPart(partId, qty) {
        update((d) => ({
          ...d,
          parts: d.parts.map((p) => (p.id === partId ? { ...p, stock: p.stock + qty } : p)),
        }))
      },

      addInvoice({ customerId, vehicleId, kind, lines }) {
        const seq = 1000 + data.invoices.length + 1
        const invoice: Invoice = {
          id: uid('i'),
          number: `${kind === 'estimate' ? 'EST' : 'INV'}-${seq}`,
          customerId, vehicleId, kind, lines,
          date: TODAY, due: TODAY,
          status: kind === 'estimate' ? 'draft' : 'sent',
          paidVia: null, amountPaid: 0,
        }
        update((d) => ({ ...d, invoices: [invoice, ...d.invoices] }))
        return invoice
      },

      recordPayment(invoiceId, amount, method) {
        update((d) => ({
          ...d,
          invoices: d.invoices.map((inv) => {
            if (inv.id !== invoiceId) return inv
            const total = Math.round(invoiceTotal(inv) * (1 + GCT_RATE))
            const amountPaid = Math.min(total, inv.amountPaid + amount)
            return {
              ...inv,
              amountPaid,
              paidVia: method,
              kind: 'invoice',
              status: amountPaid >= total ? 'paid' : 'partial',
            }
          }),
          customers: d.customers.map((c) => {
            const inv = d.invoices.find((i) => i.id === invoiceId)
            if (!inv || c.id !== inv.customerId) return c
            return { ...c, lifetimeSpend: c.lifetimeSpend + amount, lastVisit: TODAY }
          }),
        }))
      },

      addThread(customerId, channel, firstMessage) {
        const thread: Thread = {
          id: uid('t'), customerId, channel, unread: 0,
          messages: [{ from: 'shop', text: firstMessage, at: `${TODAY} ${new Date().toTimeString().slice(0, 5)}` }],
        }
        update((d) => ({ ...d, threads: [thread, ...d.threads] }))
        return thread
      },

      sendMessage(threadId, text) {
        update((d) => ({
          ...d,
          threads: d.threads.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  unread: 0,
                  messages: [...t.messages, { from: 'shop' as const, text, at: `${TODAY} ${new Date().toTimeString().slice(0, 5)}` }],
                }
              : t,
          ),
        }))
      },

      startInspection(jobId, tech) {
        const job = data.jobs.find((j) => j.id === jobId)!
        const inspection: Inspection = {
          id: uid('insp'),
          jobId,
          vehicleId: job.vehicleId,
          customerId: job.customerId,
          template: 'Standard 18-point inspection',
          startedAt: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
          tech,
          items: INSPECTION_TEMPLATE.map((t, i) => ({ id: `it${i}`, section: t.section, label: t.label, result: null })),
        }
        update((d) => ({ ...d, inspections: [inspection, ...d.inspections] }))
        return inspection
      },

      setInspectionResult(inspectionId, itemId, result, note) {
        update((d) => ({
          ...d,
          inspections: d.inspections.map((insp) =>
            insp.id === inspectionId
              ? {
                  ...insp,
                  items: insp.items.map((it) =>
                    it.id === itemId ? { ...it, result, note: note ?? it.note } : it,
                  ),
                }
              : insp,
          ),
        }))
      },
    }
  }, [data, update])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside <DataProvider>')
  return ctx
}
