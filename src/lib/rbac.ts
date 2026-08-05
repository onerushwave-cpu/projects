export type Plan = 'free' | 'pro' | 'elite'

export const PLAN_RANK: Record<Plan, number> = { free: 0, pro: 1, elite: 2 }

export const PLAN_LABEL: Record<Plan, string> = { free: 'Starter', pro: 'Pro', elite: 'Elite' }

/** Minimum subscription tier required for each route. */
export const ROUTE_MIN_PLAN: Record<string, Plan> = {
  '/': 'free',
  '/jobs': 'free',
  '/appointments': 'free',
  '/customers': 'free',
  '/vehicles': 'free',
  '/invoices': 'free',
  '/inventory': 'free',
  '/inspections': 'pro',
  '/messages': 'pro',
  '/analytics': 'pro',
  '/dialer': 'elite',
  '/subscription': 'free',
}

export function hasAccess(plan: Plan, route: string): boolean {
  const min = ROUTE_MIN_PLAN[route] ?? 'free'
  return PLAN_RANK[plan] >= PLAN_RANK[min]
}

/** Clears every trace of the previous session so each app load starts at the
 *  login gate and, after sign-in, the initial onboarding experience. */
export function resetSessionState() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('irieauto.')) localStorage.removeItem(key)
    }
  } catch {
    /* storage unavailable — in-memory state is fresh anyway */
  }
}
