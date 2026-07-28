import { useState } from 'react'
import {
  Check, Crown, Sparkles, ArrowUpRight, Smartphone, CalendarClock,
  Bot, Globe, Building2, FileBadge, Headset, Users,
} from 'lucide-react'
import { Card, PageHeader, Chip, SegmentedControl } from '../components/ui'
import { LightBeamButton } from '../components/LightBeamButton'
import { jmd } from '../lib/format'
import { useStore } from '../lib/store'
import { Modal } from '../components/Modal'
import { Plan as TierPlan, PLAN_LABEL } from '../lib/rbac'

type Cycle = 'monthly' | 'yearly'

interface Plan {
  id: string
  name: string
  tagline: string
  monthly: number
  featured?: boolean
  features: string[]
  exclusive?: string[]
}

const PLANS: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'For a one-bay shop finding its feet',
    monthly: 0,
    features: [
      '1 user account',
      'Up to 25 active customers',
      'Jobs board & appointments',
      'Digital invoices & estimates (GCT-ready)',
      'Basic parts inventory',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Everything a busy Kingston garage needs',
    monthly: 4900,
    featured: true,
    features: [
      'Everything in Starter',
      'Unlimited customers & vehicles',
      'Digital inspections with photos & signatures',
      'WhatsApp & SMS appointment reminders',
      'Analytics dashboard',
      'Up to 5 team members',
      'Priority email support',
    ],
  },
  {
    id: 'elite',
    name: 'Elite',
    tagline: 'Exclusive features for multi-bay operations',
    monthly: 9800,
    features: [
      'Everything in Pro',
      'Multi-branch management',
      'Unlimited team members',
      'Custom-branded reports & invoices',
      'Dedicated support line',
    ],
    exclusive: [
      'AI service advisor — diagnosis & estimate suggestions',
      'Customer online booking page (your own link)',
    ],
  },
]

const EXCLUSIVE_SPOTLIGHT = [
  {
    icon: Bot,
    title: 'AI service advisor',
    body: 'Describe the symptom — get likely causes, parts, and a draft estimate in seconds. Trained on thousands of real repair orders.',
    tier: 'Elite',
  },
  {
    icon: Globe,
    title: 'Online booking page',
    body: 'Your own booking link for WhatsApp and Instagram. Customers pick a slot; it lands straight on your calendar.',
    tier: 'Elite',
  },
  {
    icon: Smartphone,
    title: 'Auto reminders',
    body: 'WhatsApp and SMS reminders cut no-shows — customers confirm with one tap and you see it instantly.',
    tier: 'Pro',
  },
  {
    icon: FileBadge,
    title: 'Branded reports',
    body: 'Inspection reports and invoices carry your logo, colours, and TRN — looking sharp builds trust and repeat business.',
    tier: 'Elite',
  },
]

const CARD_TO_PLAN: Record<string, TierPlan> = { starter: 'free', pro: 'pro', elite: 'elite' }
const PLAN_TO_CARD: Record<TierPlan, string> = { free: 'starter', pro: 'pro', elite: 'elite' }

function price(plan: Plan, cycle: Cycle): { amount: string; per: string; note?: string } {
  if (plan.monthly === 0) return { amount: 'Free', per: 'forever' }
  if (cycle === 'monthly') return { amount: jmd(plan.monthly), per: '/month' }
  return { amount: jmd(plan.monthly * 10), per: '/year', note: '2 months free' }
}

export default function Subscription() {
  const { data, setPlan } = useStore()
  const [cycle, setCycle] = useState<Cycle>('monthly')
  const [showBilling, setShowBilling] = useState(false)
  const currentCard = PLAN_TO_CARD[data.plan]

  return (
    <div>
      <PageHeader
        title="Subscription"
        subtitle="Unlock additional and exclusive features as your shop grows"
        actions={
          <SegmentedControl
            options={[
              { value: 'monthly' as const, label: 'Monthly' },
              { value: 'yearly' as const, label: 'Yearly · 2 months free' },
            ]}
            value={cycle}
            onChange={setCycle}
          />
        }
      />

      {/* Current plan banner */}
      <Card className="p-5 mb-6 animate-slide-up">
        <div className="flex flex-wrap items-center gap-4">
          <span
            className="w-11 h-11 rounded-xl grid place-items-center text-white shrink-0 sheen"
            style={{
              background: 'linear-gradient(145deg, #4E92E4, #1F5FB2)',
              boxShadow: 'inset 0 1px 0 rgba(216,233,252,0.6), inset 0 -2px 3px rgba(16,46,87,0.4), 0 2px 6px rgba(46,119,208,0.3)',
            }}
          >
            <Crown size={18} aria-hidden />
          </span>
          <div className="flex-1 min-w-[220px]">
            <p className="text-sm font-semibold text-ink flex items-center gap-2 whitespace-nowrap">
              You're on IrieAuto {PLAN_LABEL[data.plan]} <Chip tone="blue">active</Chip>
            </p>
            <p className="text-xs text-ink-mute mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1"><CalendarClock size={12} aria-hidden /> Renews Aug 16, 2026</span>
              <span className="inline-flex items-center gap-1"><Smartphone size={12} aria-hidden /> {data.plan === 'free' ? 'Free plan — no billing' : `Paid via Lynk · ${jmd(data.plan === 'elite' ? 9800 : 4900)}/month`}</span>
              <span className="inline-flex items-center gap-1"><Users size={12} aria-hidden /> 3 of 5 team seats used</span>
            </p>
          </div>
          <button className="btn-ghost !px-3 !py-2 text-xs" onClick={() => setShowBilling(true)}>Manage billing</button>
        </div>
      </Card>

      {/* Plans */}
      <div className="grid md:grid-cols-3 gap-5 items-stretch mb-8">
        {PLANS.map((plan, i) => {
          const p = price(plan, cycle)
          const isCurrent = plan.id === currentCard
          const isUpgrade = PLANS.findIndex((x) => x.id === plan.id) > PLANS.findIndex((x) => x.id === currentCard)
          return (
            <div key={plan.id} className="relative animate-slide-up" style={{ animationDelay: `${i * 70}ms` }}>
              {plan.featured && (
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 chip bg-gradient-to-b from-azure-400 to-azure-600 text-white border border-azure-600 shadow-btn-azure">
                  Most popular
                </span>
              )}
              <Card
                className={`p-5 md:p-6 h-full flex flex-col ${
                  plan.featured ? 'ring-2 ring-azure-400' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-lg text-ink">{plan.name}</h2>
                  {isCurrent && <Chip tone="blue">current plan</Chip>}
                  {plan.exclusive && !isCurrent && (
                    <Chip tone="silver"><Sparkles size={11} aria-hidden /> exclusive</Chip>
                  )}
                </div>
                <p className="text-xs text-ink-mute mt-1">{plan.tagline}</p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-display font-bold text-[30px] text-ink tabular leading-none">{p.amount}</span>
                  <span className="text-sm text-ink-mute">{p.per}</span>
                  {p.note && <Chip tone="green">{p.note}</Chip>}
                </div>

                <ul className="mt-5 space-y-2.5 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-[13px] text-ink-soft">
                      <span className="w-4 h-4 rounded-full bg-azure-50 border border-azure-100 grid place-items-center shrink-0 mt-0.5">
                        <Check size={10} strokeWidth={3} className="text-azure-600" aria-hidden />
                      </span>
                      {f}
                    </li>
                  ))}
                  {plan.exclusive?.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-[13px] font-medium text-ink">
                      <span
                        className="w-4 h-4 rounded-full grid place-items-center shrink-0 mt-0.5 text-white"
                        style={{ background: 'linear-gradient(145deg, #4E92E4, #1F5FB2)' }}
                      >
                        <Sparkles size={9} aria-hidden />
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>

                <div className="mt-6">
                  {isCurrent ? (
                    <button className="btn-ghost w-full" disabled aria-disabled>
                      <Check size={14} aria-hidden /> Your plan
                    </button>
                  ) : isUpgrade ? (
                    <button className="btn-primary sheen w-full" onClick={() => setPlan(CARD_TO_PLAN[plan.id])}>
                      <ArrowUpRight size={14} aria-hidden /> Upgrade to {plan.name}
                    </button>
                  ) : (
                    <button className="btn-ghost w-full" onClick={() => setPlan(CARD_TO_PLAN[plan.id])}>
                      Switch to {plan.name}
                    </button>
                  )}
                  {plan.monthly > 0 && (
                    <p className="text-[11px] text-ink-faint text-center mt-2">
                      Pay via Lynk, NCB Quisk, bank transfer, PayPal, or cash at our office.
                    </p>
                  )}
                </div>
              </Card>
            </div>
          )
        })}
      </div>

      {/* Exclusive features spotlight */}
      <section
        className="relative overflow-hidden rounded-3xl text-white p-6 md:p-8 animate-slide-up"
        style={{
          background: 'linear-gradient(130deg, #2E77D0 0%, #194E93 55%, #102E57 100%)',
          boxShadow: '0 2px 4px rgba(16,46,87,0.25), 0 16px 40px rgba(25,78,147,0.30), inset 0 1px 0 rgba(216,233,252,0.45)',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(600px 300px at 90% 0%, rgba(255,255,255,0.14), transparent 60%), radial-gradient(400px 260px at 5% 110%, rgba(255,255,255,0.07), transparent 60%)',
          }}
          aria-hidden
        />
        <div className="relative">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-azure-100/90">
            <Sparkles size={13} aria-hidden /> Additional & exclusive features
          </p>
          <h2 className="font-display font-bold text-xl md:text-2xl mt-2">
            Run the shop like the big dealerships — without the overheads
          </h2>
          <div className="grid sm:grid-cols-2 gap-4 mt-6">
            {EXCLUSIVE_SPOTLIGHT.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl p-4 border border-white/15 backdrop-blur-sm transition-transform duration-200 hover:-translate-y-0.5"
                style={{ background: 'rgba(255,255,255,0.07)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl grid place-items-center bg-white/15">
                    <f.icon size={16} aria-hidden />
                  </span>
                  <span className="chip bg-white/15 text-white border border-white/20 text-[10px]">{f.tier}</span>
                </div>
                <p className="font-semibold text-[14px] mt-3">{f.title}</p>
                <p className="text-[12px] text-azure-100/85 mt-1 leading-relaxed">{f.body}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-6">
            <LightBeamButton onClick={() => setPlan('elite')}>
              <Crown size={14} aria-hidden /> {data.plan === 'elite' ? 'Elite is active ✓' : 'Try Elite free for 14 days'}
            </LightBeamButton>
            <span className="inline-flex items-center gap-1.5 text-xs text-azure-100/85">
              <Headset size={13} aria-hidden /> Questions? Call (876) 926-4410 — we set you up same day.
            </span>
          </div>
        </div>
      </section>

      {/* Fine print */}
      <div className="grid sm:grid-cols-3 gap-4 mt-6">
        {[
          { icon: Building2, text: 'Prices in JMD, GCT included. Cancel anytime — your data stays exportable.' },
          { icon: Smartphone, text: 'Yearly plans can be split into two Lynk payments at no extra cost.' },
          { icon: Users, text: 'NGO and trade-school programmes get Pro free — ask us about it.' },
        ].map((n) => (
          <div key={n.text} className="flex items-start gap-3 rounded-xl bg-ice-100 border border-ice-200 p-3.5">
            <n.icon size={15} className="text-azure-600 shrink-0 mt-0.5" aria-hidden />
            <p className="text-[12px] text-ink-soft leading-relaxed">{n.text}</p>
          </div>
        ))}
      </div>
      {showBilling && (
        <Modal title="Billing" subtitle={`IrieAuto ${PLAN_LABEL[data.plan]} plan`} onClose={() => setShowBilling(false)}>
          <div className="space-y-3 text-sm">
            <div className="inset-well rounded-xl p-4 space-y-2">
              <div className="flex justify-between"><span className="text-ink-mute">Plan</span><span className="font-semibold text-ink">{PLAN_LABEL[data.plan]}</span></div>
              <div className="flex justify-between"><span className="text-ink-mute">Amount</span><span className="font-semibold text-ink tabular">{data.plan === 'free' ? 'Free' : `${jmd(data.plan === 'elite' ? 9800 : 4900)}/month`}</span></div>
              <div className="flex justify-between"><span className="text-ink-mute">Next renewal</span><span className="font-semibold text-ink">{data.plan === 'free' ? '—' : 'Aug 16, 2026'}</span></div>
              <div className="flex justify-between"><span className="text-ink-mute">Payment method</span><span className="font-semibold text-ink">{data.plan === 'free' ? '—' : 'Lynk · @irieautoworks'}</span></div>
            </div>
            <p className="text-xs text-ink-mute leading-relaxed">
              Change plans anytime with the buttons on this page — the switch applies immediately. To change your
              payment method or cancel, call (876) 926-4410 or use any of the payment options below the plan cards.
            </p>
            <button className="btn-primary sheen w-full" onClick={() => setShowBilling(false)}>Done</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
