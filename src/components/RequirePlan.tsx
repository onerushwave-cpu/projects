import { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Crown, ArrowRight } from 'lucide-react'
import { Card, Chip } from './ui'
import { useStore } from '../lib/store'
import { Plan, PLAN_RANK, PLAN_LABEL } from '../lib/rbac'

export function UpgradeCard({ feature, min }: { feature: string; min: Plan }) {
  return (
    <div className="max-w-xl mx-auto mt-10 animate-slide-up">
      <Card className="p-8 md:p-10 text-center">
        <div
          className="mx-auto w-14 h-14 rounded-2xl grid place-items-center text-white mb-4"
          style={{
            background: 'linear-gradient(145deg, #4E92E4, #1F5FB2)',
            boxShadow: 'inset 0 1px 0 rgba(216,233,252,0.6), inset 0 -2px 3px rgba(16,46,87,0.4), 0 4px 12px rgba(46,119,208,0.3)',
          }}
        >
          <Lock size={22} aria-hidden />
        </div>
        <Chip tone="blue">
          <Crown size={11} aria-hidden /> {PLAN_LABEL[min]} feature
        </Chip>
        <h2 className="font-display font-bold text-xl text-ink mt-3">{feature} is part of {PLAN_LABEL[min]}</h2>
        <p className="text-sm text-ink-mute mt-2 max-w-sm mx-auto">
          Your current plan doesn't include this yet. Upgrade in seconds — pay via Lynk, NCB Quisk, bank
          transfer, PayPal, or cash.
        </p>
        <Link to="/subscription" className="btn-primary sheen mt-6 inline-flex">
          View plans <ArrowRight size={14} aria-hidden />
        </Link>
      </Card>
    </div>
  )
}

export function RequirePlan({ min, feature, children }: { min: Plan; feature: string; children: ReactNode }) {
  const { data } = useStore()
  if (PLAN_RANK[data.plan] < PLAN_RANK[min]) {
    return <UpgradeCard feature={feature} min={min} />
  }
  return <>{children}</>
}
