// Mock data for IrieAuto — Irie Auto Works, 12 Molynes Road, Kingston 10.
// All amounts in Jamaican dollars (JMD).

export type JobStatus = 'intake' | 'diagnosing' | 'in_progress' | 'waiting_parts' | 'ready'
export type InvoiceStatus = 'paid' | 'partial' | 'sent' | 'overdue' | 'draft'
export type PaymentMethod = 'Lynk' | 'NCB Quisk' | 'Bank Transfer' | 'PayPal' | 'Cash'
export type InspectionResult = 'pass' | 'warn' | 'fail' | null

export interface Customer {
  id: string
  name: string
  phone: string
  email: string
  area: string
  since: string
  tags: string[]
  vehicleIds: string[]
  lifetimeSpend: number
  visits: number
  lastVisit: string
  notes: string
}

export interface Vehicle {
  id: string
  customerId: string
  plate: string
  make: string
  model: string
  year: number
  color: string
  engine: string
  transmission: string
  mileageKm: number
  fitnessExpiry: string
  regExpiry: string
  hue: number // placeholder art tint
  history: { date: string; service: string; cost: number; odoKm: number }[]
}

export interface Job {
  id: string
  vehicleId: string
  customerId: string
  title: string
  status: JobStatus
  techName: string
  bay: string | null
  promised: string
  estimate: number
  priority: 'normal' | 'high'
  createdAt: string
  notes: string
}

export interface Appointment {
  id: string
  date: string
  time: string
  customerId: string
  vehicleId: string
  service: string
  durationMin: number
  status: 'confirmed' | 'pending' | 'no_show'
}

export interface InvoiceLine {
  desc: string
  qty: number
  unit: number
  type: 'labour' | 'part'
}

export interface Invoice {
  id: string
  number: string
  customerId: string
  vehicleId: string
  date: string
  due: string
  status: InvoiceStatus
  lines: InvoiceLine[]
  paidVia: PaymentMethod | null
  amountPaid: number
  kind: 'invoice' | 'estimate'
}

export interface Part {
  id: string
  sku: string
  name: string
  category: string
  supplier: string
  stock: number
  reorderAt: number
  costPrice: number
  sellPrice: number
  location: string
}

export interface Thread {
  id: string
  customerId: string
  channel: 'WhatsApp' | 'SMS' | 'In-app'
  unread: number
  messages: { from: 'shop' | 'customer'; text: string; at: string }[]
}

export interface InspectionItem {
  id: string
  section: string
  label: string
  result: InspectionResult
  note?: string
}

export interface Inspection {
  id: string
  jobId: string
  vehicleId: string
  customerId: string
  template: string
  startedAt: string
  tech: string
  items: InspectionItem[]
}

// ---------------------------------------------------------------------------

export const shop = {
  name: 'Irie Auto Works',
  address: '12 Molynes Road, Kingston 10',
  phone: '(876) 926-4410',
  email: 'service@irieautoworks.com',
  trn: '001-482-763',
}

export const customers: Customer[] = [
  {
    id: 'c1', name: 'Delroy Campbell', phone: '(876) 371-2284', email: 'delroy.campbell@gmail.com',
    area: 'Half Way Tree', since: '2022-03-14', tags: ['Fleet', 'VIP'],
    vehicleIds: ['v1', 'v7'], lifetimeSpend: 486500, visits: 19, lastVisit: '2026-07-10',
    notes: 'Runs three route taxis. Prefers WhatsApp. Always pays via Lynk same day.',
  },
  {
    id: 'c2', name: 'Marcia Bennett', phone: '(876) 542-8817', email: 'marcia.bennett@yahoo.com',
    area: 'Constant Spring', since: '2023-08-02', tags: ['VIP'],
    vehicleIds: ['v2'], lifetimeSpend: 312400, visits: 11, lastVisit: '2026-07-14',
    notes: 'Works at NCB Atrium. Drop-off before 8:30am only.',
  },
  {
    id: 'c3', name: "O'Neil Grant", phone: '(876) 819-3345', email: 'oneil.grant@hotmail.com',
    area: 'Portmore', since: '2024-01-20', tags: [],
    vehicleIds: ['v3'], lifetimeSpend: 98750, visits: 5, lastVisit: '2026-06-28',
    notes: 'Commutes over the causeway daily — high mileage, keep an eye on CVT fluid.',
  },
  {
    id: 'c4', name: 'Keisha Simpson', phone: '(876) 470-6621', email: 'keisha.simpson@gmail.com',
    area: 'Barbican', since: '2021-11-05', tags: ['VIP'],
    vehicleIds: ['v4'], lifetimeSpend: 654200, visits: 24, lastVisit: '2026-07-15',
    notes: 'Referred four customers. Send birthday discount in October.',
  },
  {
    id: 'c5', name: 'Andre Chin', phone: '(876) 298-1104', email: 'andre.chin@outlook.com',
    area: 'Liguanea', since: '2024-06-30', tags: [],
    vehicleIds: ['v5'], lifetimeSpend: 74300, visits: 4, lastVisit: '2026-05-19',
    notes: 'Very particular about OEM parts only.',
  },
  {
    id: 'c6', name: 'Donovan Reid', phone: '(876) 883-7752', email: 'dreid.transport@gmail.com',
    area: 'Spanish Town', since: '2020-02-11', tags: ['Fleet'],
    vehicleIds: ['v6', 'v9'], lifetimeSpend: 1128900, visits: 41, lastVisit: '2026-07-12',
    notes: 'Reid Transport Ltd — two Hiace on school runs. Monthly account, bank transfer.',
  },
  {
    id: 'c7', name: 'Simone Whyte', phone: '(876) 564-9910', email: 'simone.whyte@gmail.com',
    area: 'Mona', since: '2025-02-17', tags: ['New'],
    vehicleIds: ['v8'], lifetimeSpend: 41200, visits: 2, lastVisit: '2026-07-08',
    notes: 'UWI lecturer. Found us through Keisha Simpson.',
  },
  {
    id: 'c8', name: 'Ricardo Foster', phone: '(876) 336-4478', email: 'rfoster876@gmail.com',
    area: 'Stony Hill', since: '2023-04-09', tags: [],
    vehicleIds: ['v10'], lifetimeSpend: 187600, visits: 8, lastVisit: '2026-07-16',
    notes: 'Weekend mechanic himself — only brings the tough jobs.',
  },
]

export const vehicles: Vehicle[] = [
  {
    id: 'v1', customerId: 'c1', plate: '2847 GK', make: 'Toyota', model: 'Probox', year: 2018,
    color: 'White', engine: '1.5L 1NZ-FE', transmission: 'Automatic', mileageKm: 187420,
    fitnessExpiry: '2026-11-30', regExpiry: '2026-11-30', hue: 152,
    history: [
      { date: '2026-07-10', service: 'Front brake pads + rotors skimmed', cost: 28400, odoKm: 186900 },
      { date: '2026-04-22', service: 'Full service — oil, filters, plugs', cost: 24800, odoKm: 179300 },
      { date: '2026-01-15', service: 'CV joint replacement (left outer)', cost: 31200, odoKm: 171050 },
    ],
  },
  {
    id: 'v2', customerId: 'c2', plate: '5163 HD', make: 'Honda', model: 'Fit Hybrid', year: 2020,
    color: 'Pearl Blue', engine: '1.5L LEB Hybrid', transmission: 'CVT', mileageKm: 64210,
    fitnessExpiry: '2027-02-28', regExpiry: '2027-02-28', hue: 210,
    history: [
      { date: '2026-07-14', service: 'A/C compressor replacement', cost: 86500, odoKm: 64180 },
      { date: '2026-02-03', service: 'Minor service + cabin filter', cost: 16900, odoKm: 58400 },
    ],
  },
  {
    id: 'v3', customerId: 'c3', plate: '8206 GT', make: 'Nissan', model: 'Tiida Latio', year: 2016,
    color: 'Silver', engine: '1.5L HR15DE', transmission: 'CVT', mileageKm: 214880,
    fitnessExpiry: '2026-08-31', regExpiry: '2026-08-31', hue: 220,
    history: [
      { date: '2026-06-28', service: 'CVT fluid exchange + valve body clean', cost: 42700, odoKm: 213500 },
      { date: '2026-03-11', service: 'Front suspension bushings', cost: 38900, odoKm: 205600 },
    ],
  },
  {
    id: 'v4', customerId: 'c4', plate: '1490 JB', make: 'Toyota', model: 'Harrier', year: 2021,
    color: 'Black', engine: '2.0L M20A-FKS', transmission: 'CVT', mileageKm: 58930,
    fitnessExpiry: '2027-05-31', regExpiry: '2027-05-31', hue: 260,
    history: [
      { date: '2026-07-15', service: 'Full detail + engine bay clean', cost: 18500, odoKm: 58900 },
      { date: '2026-05-02', service: '60K service — plugs, coils checked', cost: 47300, odoKm: 55100 },
    ],
  },
  {
    id: 'v5', customerId: 'c5', plate: '6752 HF', make: 'Subaru', model: 'Forester', year: 2019,
    color: 'Dark Grey', engine: '2.0L FB20 Boxer', transmission: 'CVT', mileageKm: 91340,
    fitnessExpiry: '2026-09-30', regExpiry: '2026-09-30', hue: 200,
    history: [
      { date: '2026-05-19', service: 'Rear wheel bearings (both)', cost: 54600, odoKm: 89800 },
    ],
  },
  {
    id: 'v6', customerId: 'c6', plate: 'PF 3318', make: 'Toyota', model: 'Hiace', year: 2017,
    color: 'White', engine: '3.0L 1KD-FTV Diesel', transmission: 'Manual', mileageKm: 298110,
    fitnessExpiry: '2026-10-31', regExpiry: '2026-10-31', hue: 152,
    history: [
      { date: '2026-07-12', service: 'Injector service + fuel filter', cost: 68200, odoKm: 297800 },
      { date: '2026-06-01', service: 'Clutch kit replacement', cost: 96400, odoKm: 293200 },
    ],
  },
  {
    id: 'v7', customerId: 'c1', plate: '4021 GN', make: 'Toyota', model: 'Corolla Fielder', year: 2019,
    color: 'Champagne', engine: '1.5L 2NR-FKE', transmission: 'CVT', mileageKm: 142650,
    fitnessExpiry: '2026-12-31', regExpiry: '2026-12-31', hue: 45,
    history: [
      { date: '2026-06-18', service: 'Alternator replacement', cost: 43800, odoKm: 141200 },
    ],
  },
  {
    id: 'v8', customerId: 'c7', plate: '9384 JJ', make: 'Suzuki', model: 'Swift', year: 2022,
    color: 'Red', engine: '1.2L K12C', transmission: 'CVT', mileageKm: 31280,
    fitnessExpiry: '2027-06-30', regExpiry: '2027-06-30', hue: 0,
    history: [
      { date: '2026-07-08', service: 'Minor service + tyre rotation', cost: 15400, odoKm: 31100 },
    ],
  },
  {
    id: 'v9', customerId: 'c6', plate: 'PF 5527', make: 'Toyota', model: 'Hiace', year: 2019,
    color: 'Beige', engine: '2.8L 1GD-FTV Diesel', transmission: 'Automatic', mileageKm: 201470,
    fitnessExpiry: '2027-01-31', regExpiry: '2027-01-31', hue: 40,
    history: [
      { date: '2026-04-30', service: 'Brake overhaul — all four corners', cost: 74900, odoKm: 195300 },
    ],
  },
  {
    id: 'v10', customerId: 'c8', plate: '7615 HK', make: 'Mitsubishi', model: 'Outlander', year: 2018,
    color: 'Bronze', engine: '2.4L 4B12', transmission: 'CVT', mileageKm: 128760,
    fitnessExpiry: '2026-08-15', regExpiry: '2026-08-15', hue: 30,
    history: [
      { date: '2026-07-16', service: 'Diagnostics — intermittent stall (in progress)', cost: 0, odoKm: 128760 },
    ],
  },
]

export const jobs: Job[] = [
  {
    id: 'j1', vehicleId: 'v10', customerId: 'c8', title: 'Intermittent stall — suspect crank sensor',
    status: 'diagnosing', techName: 'Garfield', bay: 'Bay 2', promised: '2026-07-17',
    estimate: 32000, priority: 'high', createdAt: '2026-07-16',
    notes: 'Stalls at idle when warm. No stored codes yet — scoping crank signal.',
  },
  {
    id: 'j2', vehicleId: 'v2', customerId: 'c2', title: 'A/C blowing warm — post-compressor check',
    status: 'ready', techName: 'Paulette', bay: null, promised: '2026-07-16',
    estimate: 8500, priority: 'normal', createdAt: '2026-07-15',
    notes: 'Recheck after compressor install. Vent temp now 6°C. Call for pickup.',
  },
  {
    id: 'j3', vehicleId: 'v6', customerId: 'c6', title: 'Black smoke under load + power loss',
    status: 'waiting_parts', techName: 'Garfield', bay: 'Bay 4', promised: '2026-07-20',
    estimate: 112000, priority: 'high', createdAt: '2026-07-14',
    notes: 'Turbo actuator seized. Unit ordered from Tank-Weld Auto — ETA Friday.',
  },
  {
    id: 'j4', vehicleId: 'v1', customerId: 'c1', title: 'Full service + fitness prep',
    status: 'in_progress', techName: 'Rohan', bay: 'Bay 1', promised: '2026-07-16',
    estimate: 26500, priority: 'normal', createdAt: '2026-07-16',
    notes: 'Fitness due November — check lights, horn, e-brake now to avoid a second visit.',
  },
  {
    id: 'j5', vehicleId: 'v8', customerId: 'c7', title: 'Rattle from rear on rough roads',
    status: 'intake', techName: 'Unassigned', bay: null, promised: '2026-07-18',
    estimate: 12000, priority: 'normal', createdAt: '2026-07-16',
    notes: 'Likely exhaust hanger or sway bar link. Road test first.',
  },
  {
    id: 'j6', vehicleId: 'v3', customerId: 'c3', title: 'Judder on pull-off — CVT recheck',
    status: 'in_progress', techName: 'Paulette', bay: 'Bay 3', promised: '2026-07-17',
    estimate: 18400, priority: 'normal', createdAt: '2026-07-15',
    notes: 'Post fluid-exchange follow-up. Relearn procedure + road test.',
  },
  {
    id: 'j7', vehicleId: 'v9', customerId: 'c6', title: '200K major service (fleet)',
    status: 'intake', techName: 'Rohan', bay: null, promised: '2026-07-21',
    estimate: 88000, priority: 'normal', createdAt: '2026-07-16',
    notes: 'Timing check, all fluids, belts, glow plugs. School run resumes Sept — no rush.',
  },
  {
    id: 'j8', vehicleId: 'v4', customerId: 'c4', title: 'Slow leak — right rear tyre',
    status: 'ready', techName: 'Rohan', bay: null, promised: '2026-07-16',
    estimate: 3500, priority: 'normal', createdAt: '2026-07-16',
    notes: 'Nail in tread, plugged and balanced. Ready since 11:15am.',
  },
]

export const appointments: Appointment[] = [
  { id: 'a1', date: '2026-07-16', time: '08:30', customerId: 'c8', vehicleId: 'v10', service: 'Diagnostics — intermittent stall', durationMin: 120, status: 'confirmed' },
  { id: 'a2', date: '2026-07-16', time: '09:00', customerId: 'c1', vehicleId: 'v1', service: 'Full service + fitness prep', durationMin: 90, status: 'confirmed' },
  { id: 'a3', date: '2026-07-16', time: '11:30', customerId: 'c7', vehicleId: 'v8', service: 'Rear rattle inspection', durationMin: 60, status: 'confirmed' },
  { id: 'a4', date: '2026-07-16', time: '14:00', customerId: 'c4', vehicleId: 'v4', service: 'Tyre repair pickup + walkaround', durationMin: 30, status: 'pending' },
  { id: 'a5', date: '2026-07-17', time: '08:00', customerId: 'c3', vehicleId: 'v3', service: 'CVT road test + delivery', durationMin: 60, status: 'confirmed' },
  { id: 'a6', date: '2026-07-17', time: '10:00', customerId: 'c5', vehicleId: 'v5', service: '90K service — Forester', durationMin: 180, status: 'pending' },
  { id: 'a7', date: '2026-07-18', time: '09:30', customerId: 'c2', vehicleId: 'v2', service: 'A/C follow-up check', durationMin: 45, status: 'confirmed' },
  { id: 'a8', date: '2026-07-20', time: '08:30', customerId: 'c6', vehicleId: 'v6', service: 'Turbo actuator install', durationMin: 240, status: 'confirmed' },
  { id: 'a9', date: '2026-07-21', time: '08:00', customerId: 'c6', vehicleId: 'v9', service: '200K major service', durationMin: 360, status: 'confirmed' },
  { id: 'a10', date: '2026-07-22', time: '13:00', customerId: 'c4', vehicleId: 'v4', service: 'Window tint appointment', durationMin: 120, status: 'pending' },
  { id: 'a11', date: '2026-07-24', time: '09:00', customerId: 'c1', vehicleId: 'v7', service: 'Battery + charging system check', durationMin: 45, status: 'confirmed' },
  { id: 'a12', date: '2026-07-14', time: '10:00', customerId: 'c2', vehicleId: 'v2', service: 'A/C compressor replacement', durationMin: 240, status: 'confirmed' },
  { id: 'a13', date: '2026-07-13', time: '15:00', customerId: 'c5', vehicleId: 'v5', service: 'Estimate review', durationMin: 30, status: 'no_show' },
]

export const invoices: Invoice[] = [
  {
    id: 'i1', number: 'INV-2417', customerId: 'c2', vehicleId: 'v2', date: '2026-07-14', due: '2026-07-21',
    status: 'paid', paidVia: 'NCB Quisk', amountPaid: 99475, kind: 'invoice',
    lines: [
      { desc: 'A/C compressor — Denso reman', qty: 1, unit: 52000, type: 'part' },
      { desc: 'Receiver drier + expansion valve', qty: 1, unit: 9800, type: 'part' },
      { desc: 'R134a refrigerant recharge', qty: 1, unit: 6500, type: 'part' },
      { desc: 'Labour — compressor R&R, flush, vac & charge', qty: 4, unit: 4550, type: 'labour' },
    ],
  },
  {
    id: 'i2', number: 'INV-2416', customerId: 'c1', vehicleId: 'v1', date: '2026-07-10', due: '2026-07-17',
    status: 'paid', paidVia: 'Lynk', amountPaid: 32660, kind: 'invoice',
    lines: [
      { desc: 'Front brake pads — Akebono', qty: 1, unit: 12400, type: 'part' },
      { desc: 'Rotor skimming (pair)', qty: 2, unit: 3500, type: 'part' },
      { desc: 'Labour — front brake service', qty: 2, unit: 4500, type: 'labour' },
    ],
  },
  {
    id: 'i3', number: 'INV-2415', customerId: 'c6', vehicleId: 'v6', date: '2026-07-12', due: '2026-08-11',
    status: 'partial', paidVia: 'Bank Transfer', amountPaid: 40000, kind: 'invoice',
    lines: [
      { desc: 'Injector clean & calibrate (4)', qty: 4, unit: 9800, type: 'part' },
      { desc: 'Fuel filter — genuine Toyota', qty: 1, unit: 8600, type: 'part' },
      { desc: 'Labour — injector R&R + prime', qty: 4, unit: 5100, type: 'labour' },
    ],
  },
  {
    id: 'i4', number: 'INV-2414', customerId: 'c4', vehicleId: 'v4', date: '2026-07-15', due: '2026-07-22',
    status: 'sent', paidVia: null, amountPaid: 0, kind: 'invoice',
    lines: [
      { desc: 'Premium detail package', qty: 1, unit: 14500, type: 'labour' },
      { desc: 'Engine bay degrease & dress', qty: 1, unit: 4000, type: 'labour' },
    ],
  },
  {
    id: 'i5', number: 'INV-2409', customerId: 'c3', vehicleId: 'v3', date: '2026-06-28', due: '2026-07-05',
    status: 'overdue', paidVia: null, amountPaid: 0, kind: 'invoice',
    lines: [
      { desc: 'CVT fluid — NS-3 (12L exchange)', qty: 12, unit: 2100, type: 'part' },
      { desc: 'Valve body clean + gasket', qty: 1, unit: 7300, type: 'part' },
      { desc: 'Labour — CVT exchange & relearn', qty: 2, unit: 5100, type: 'labour' },
    ],
  },
  {
    id: 'i6', number: 'EST-0788', customerId: 'c6', vehicleId: 'v6', date: '2026-07-14', due: '2026-07-28',
    status: 'draft', paidVia: null, amountPaid: 0, kind: 'estimate',
    lines: [
      { desc: 'Turbo actuator — Garrett OEM', qty: 1, unit: 78000, type: 'part' },
      { desc: 'Gaskets & hardware kit', qty: 1, unit: 6800, type: 'part' },
      { desc: 'Labour — actuator R&R + boost calibration', qty: 5, unit: 5400, type: 'labour' },
    ],
  },
  {
    id: 'i7', number: 'EST-0787', customerId: 'c5', vehicleId: 'v5', date: '2026-07-11', due: '2026-07-25',
    status: 'sent', paidVia: null, amountPaid: 0, kind: 'estimate',
    lines: [
      { desc: '90K service kit — genuine Subaru', qty: 1, unit: 32400, type: 'part' },
      { desc: 'Brake fluid flush', qty: 1, unit: 6500, type: 'part' },
      { desc: 'Labour — 90K schedule', qty: 3, unit: 4800, type: 'labour' },
    ],
  },
  {
    id: 'i8', number: 'INV-2408', customerId: 'c8', vehicleId: 'v10', date: '2026-06-20', due: '2026-06-27',
    status: 'paid', paidVia: 'Cash', amountPaid: 24955, kind: 'invoice',
    lines: [
      { desc: 'Spark plugs — NGK iridium (4)', qty: 4, unit: 2800, type: 'part' },
      { desc: 'Labour — plugs + induction clean', qty: 2, unit: 5250, type: 'labour' },
    ],
  },
  {
    id: 'i9', number: 'INV-2405', customerId: 'c7', vehicleId: 'v8', date: '2026-07-08', due: '2026-07-15',
    status: 'paid', paidVia: 'PayPal', amountPaid: 17710, kind: 'invoice',
    lines: [
      { desc: 'Minor service — oil + filter', qty: 1, unit: 9900, type: 'part' },
      { desc: 'Tyre rotation & balance', qty: 1, unit: 5500, type: 'labour' },
    ],
  },
]

export const parts: Part[] = [
  { id: 'p1', sku: 'OIL-0W20-4L', name: 'Engine oil 0W-20 synthetic (4L)', category: 'Fluids', supplier: 'ATL Automotive', stock: 14, reorderAt: 8, costPrice: 6200, sellPrice: 9900, location: 'Shelf A1' },
  { id: 'p2', sku: 'FLT-OIL-TOY', name: 'Oil filter — Toyota 90915', category: 'Filters', supplier: 'Tank-Weld Auto', stock: 4, reorderAt: 10, costPrice: 950, sellPrice: 1800, location: 'Shelf A3' },
  { id: 'p3', sku: 'BRK-PAD-AKE-F', name: 'Brake pads — Akebono front (Probox)', category: 'Brakes', supplier: 'Stewart Auto Parts', stock: 6, reorderAt: 4, costPrice: 7800, sellPrice: 12400, location: 'Shelf B2' },
  { id: 'p4', sku: 'CVT-NS3-1L', name: 'CVT fluid NS-3 (1L)', category: 'Fluids', supplier: 'ATL Automotive', stock: 9, reorderAt: 12, costPrice: 1350, sellPrice: 2100, location: 'Shelf A2' },
  { id: 'p5', sku: 'BAT-NS60-12V', name: 'Battery NS60 12V', category: 'Electrical', supplier: 'Battery Boss JA', stock: 3, reorderAt: 4, costPrice: 14800, sellPrice: 21500, location: 'Floor rack' },
  { id: 'p6', sku: 'PLG-NGK-IRI', name: 'Spark plug — NGK iridium', category: 'Ignition', supplier: 'Tank-Weld Auto', stock: 22, reorderAt: 16, costPrice: 1700, sellPrice: 2800, location: 'Drawer C1' },
  { id: 'p7', sku: 'FLT-AIR-HON', name: 'Air filter — Honda Fit', category: 'Filters', supplier: 'Stewart Auto Parts', stock: 2, reorderAt: 5, costPrice: 1900, sellPrice: 3400, location: 'Shelf A4' },
  { id: 'p8', sku: 'REF-R134A', name: 'Refrigerant R134a (canister)', category: 'A/C', supplier: 'CoolTech Supplies', stock: 7, reorderAt: 6, costPrice: 3900, sellPrice: 6500, location: 'Cage D1' },
  { id: 'p9', sku: 'BLT-SERP-TOY', name: 'Serpentine belt — Hiace 1KD', category: 'Engine', supplier: 'Tank-Weld Auto', stock: 1, reorderAt: 3, costPrice: 4300, sellPrice: 7200, location: 'Shelf B4' },
  { id: 'p10', sku: 'WPR-BLD-24', name: 'Wiper blades 24" (pair)', category: 'Exterior', supplier: 'Stewart Auto Parts', stock: 11, reorderAt: 8, costPrice: 1450, sellPrice: 2600, location: 'Drawer C3' },
  { id: 'p11', sku: 'CLNT-LL-4L', name: 'Long-life coolant (4L)', category: 'Fluids', supplier: 'ATL Automotive', stock: 5, reorderAt: 6, costPrice: 2700, sellPrice: 4500, location: 'Shelf A2' },
  { id: 'p12', sku: 'FUS-KIT-MIX', name: 'Fuse assortment kit', category: 'Electrical', supplier: 'Battery Boss JA', stock: 9, reorderAt: 4, costPrice: 850, sellPrice: 1600, location: 'Drawer C2' },
]

export const threads: Thread[] = [
  {
    id: 't1', customerId: 'c2', channel: 'WhatsApp', unread: 1,
    messages: [
      { from: 'shop', text: 'Morning Ms. Bennett — the Fit is ready. Vent temp checked at 6°C, blowing nice and cold. 😊', at: '2026-07-16 09:42' },
      { from: 'customer', text: 'Wonderful! What time can I collect it?', at: '2026-07-16 10:05' },
      { from: 'shop', text: 'Anytime before 5:30pm. Invoice INV-2417 was settled via Quisk yesterday, so just pick up the keys at the front desk.', at: '2026-07-16 10:11' },
      { from: 'customer', text: 'Perfect, coming at 4. Thank you!', at: '2026-07-16 13:47' },
    ],
  },
  {
    id: 't2', customerId: 'c8', channel: 'In-app', unread: 2,
    messages: [
      { from: 'shop', text: 'Mr. Foster, we reproduced the stall — happens when warm at idle. Scoping the crank sensor signal now.', at: '2026-07-16 11:20' },
      { from: 'customer', text: 'That was my guess too. If it needs the sensor, use genuine Mitsubishi please.', at: '2026-07-16 12:02' },
      { from: 'customer', text: 'Also check the ground strap by the battery tray while you in there.', at: '2026-07-16 12:03' },
    ],
  },
  {
    id: 't3', customerId: 'c6', channel: 'WhatsApp', unread: 0,
    messages: [
      { from: 'shop', text: 'Donovan — turbo actuator confirmed seized on PF 3318. Estimate EST-0788 sent, J$128,570 all in.', at: '2026-07-14 16:30' },
      { from: 'customer', text: 'Go ahead. When parts reach?', at: '2026-07-14 17:15' },
      { from: 'shop', text: 'Tank-Weld says Friday. We booked the install for Monday 8:30am so she is back on the road before month end.', at: '2026-07-14 17:22' },
      { from: 'customer', text: 'Bless. Send half now by transfer, rest on completion.', at: '2026-07-14 18:01' },
    ],
  },
  {
    id: 't4', customerId: 'c3', channel: 'SMS', unread: 0,
    messages: [
      { from: 'shop', text: 'Reminder: INV-2409 (J$49,105) was due Jul 5. You can settle via Lynk, Quisk, or at the shop. Reply if you need a payment plan.', at: '2026-07-15 09:00' },
      { from: 'customer', text: 'Sorry boss, salary comes Friday. I will Lynk it same time.', at: '2026-07-15 09:34' },
    ],
  },
  {
    id: 't5', customerId: 'c4', channel: 'WhatsApp', unread: 0,
    messages: [
      { from: 'shop', text: 'Keisha, the Harrier tyre is plugged and balanced — ready since 11:15. Walkaround video attached. 🎥', at: '2026-07-16 11:30' },
      { from: 'customer', text: 'You all are the best. Coming at 2pm — please add the tint appointment for next week too.', at: '2026-07-16 11:48' },
    ],
  },
]

export const inspection: Inspection = {
  id: 'insp1',
  jobId: 'j4',
  vehicleId: 'v1',
  customerId: 'c1',
  template: 'Full Service + Fitness Prep — 42-point',
  startedAt: '2026-07-16 09:20',
  tech: 'Rohan',
  items: [
    { id: 'n1', section: 'Under Hood', label: 'Engine oil level & condition', result: 'pass' },
    { id: 'n2', section: 'Under Hood', label: 'Coolant level & hoses', result: 'pass' },
    { id: 'n3', section: 'Under Hood', label: 'Drive belt condition', result: 'warn', note: 'Light cracking — replace within 5,000 km' },
    { id: 'n4', section: 'Under Hood', label: 'Battery terminals & hold-down', result: 'pass' },
    { id: 'n5', section: 'Under Hood', label: 'Air filter element', result: 'fail', note: 'Saturated with dust — replacing today' },
    { id: 'n6', section: 'Brakes & Tyres', label: 'Front pads & rotors', result: 'pass', note: 'New pads fitted Jul 10' },
    { id: 'n7', section: 'Brakes & Tyres', label: 'Rear shoes & drums', result: 'warn', note: '40% remaining' },
    { id: 'n8', section: 'Brakes & Tyres', label: 'Tyre tread depth (all four)', result: 'pass', note: '5.5–6.5 mm' },
    { id: 'n9', section: 'Brakes & Tyres', label: 'Spare tyre & jack kit', result: 'warn', note: 'Spare at 18 psi — inflated to 32' },
    { id: 'n10', section: 'Fitness Checklist', label: 'Headlamps, brake & reverse lights', result: 'pass' },
    { id: 'n11', section: 'Fitness Checklist', label: 'Horn operation', result: 'pass' },
    { id: 'n12', section: 'Fitness Checklist', label: 'Handbrake travel & hold', result: 'pass', note: 'Adjusted 2 clicks' },
    { id: 'n13', section: 'Fitness Checklist', label: 'Windscreen & wiper condition', result: 'pass' },
    { id: 'n14', section: 'Fitness Checklist', label: 'Seatbelts & anchor points', result: 'pass' },
    { id: 'n15', section: 'Under Vehicle', label: 'Exhaust system & mounts', result: 'pass' },
    { id: 'n16', section: 'Under Vehicle', label: 'CV boots & joints', result: 'pass', note: 'Left outer replaced Jan 2026' },
    { id: 'n17', section: 'Under Vehicle', label: 'Suspension bushings & links', result: 'warn', note: 'Right front sway link has slight play' },
    { id: 'n18', section: 'Under Vehicle', label: 'Fluid leaks (engine / trans / diff)', result: 'pass' },
  ],
}

// ---- Analytics series ------------------------------------------------------

export const revenueByMonth = [
  { label: 'Aug', revenue: 1284000, target: 1200000 },
  { label: 'Sep', revenue: 1362000, target: 1250000 },
  { label: 'Oct', revenue: 1218000, target: 1300000 },
  { label: 'Nov', revenue: 1494000, target: 1350000 },
  { label: 'Dec', revenue: 1687000, target: 1400000 },
  { label: 'Jan', revenue: 1391000, target: 1400000 },
  { label: 'Feb', revenue: 1452000, target: 1450000 },
  { label: 'Mar', revenue: 1583000, target: 1500000 },
  { label: 'Apr', revenue: 1476000, target: 1500000 },
  { label: 'May', revenue: 1652000, target: 1550000 },
  { label: 'Jun', revenue: 1728000, target: 1600000 },
  { label: 'Jul', revenue: 964000, target: 1650000 },
]

export const revenueByService = [
  { label: 'General service', value: 4820000 },
  { label: 'Brakes & suspension', value: 3260000 },
  { label: 'Engine & diesel', value: 2980000 },
  { label: 'A/C & electrical', value: 2140000 },
  { label: 'Transmission', value: 1730000 },
  { label: 'Detailing & other', value: 890000 },
]

export const paymentMix = [
  { label: 'Lynk', value: 34 },
  { label: 'Cash', value: 22 },
  { label: 'Bank Transfer', value: 19 },
  { label: 'NCB Quisk', value: 17 },
  { label: 'PayPal', value: 8 },
]

export const weekRevenue = [
  { label: 'Mon', value: 148200 },
  { label: 'Tue', value: 236800 },
  { label: 'Wed', value: 189400 },
  { label: 'Thu', value: 264500 },
  { label: 'Fri', value: 0 },
  { label: 'Sat', value: 0 },
]

export const carsPerWeek = [6, 9, 7, 11, 8, 10, 9, 12, 10, 11, 13, 12]

export const techUtilization = [
  { name: 'Garfield', jobs: 34, hours: 152, billed: 1832000 },
  { name: 'Paulette', jobs: 41, hours: 148, billed: 1694000 },
  { name: 'Rohan', jobs: 29, hours: 139, billed: 1418000 },
]

// ---- Lookup helpers ---------------------------------------------------------

export const customerById = (id: string) => customers.find((c) => c.id === id)!
export const vehicleById = (id: string) => vehicles.find((v) => v.id === id)!

export function invoiceTotal(inv: Invoice): number {
  return inv.lines.reduce((s, l) => s + l.qty * l.unit, 0)
}
