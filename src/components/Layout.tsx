import { ReactNode, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Wrench, ClipboardCheck, CalendarDays, Users, Car,
  ReceiptText, Boxes, MessageSquare, PhoneCall, ChartNoAxesColumn, ChevronLeft, Bell, Menu, Crown, LogOut, Lock,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { hasAccess, PLAN_LABEL } from '../lib/rbac'
import { useAuth } from '../lib/auth'
import { initials } from '../lib/format'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/jobs', label: 'Jobs', icon: Wrench },
  { to: '/inspections', label: 'Inspections', icon: ClipboardCheck },
  { to: '/appointments', label: 'Appointments', icon: CalendarDays },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/vehicles', label: 'Vehicles', icon: Car },
  { to: '/invoices', label: 'Invoices', icon: ReceiptText },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/messages', label: 'Messages', icon: MessageSquare },
  { to: '/dialer', label: 'AI Dialer', icon: PhoneCall },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesColumn },
  { to: '/subscription', label: 'Subscription', icon: Crown },
]

const MOBILE_NAV = [NAV[0], NAV[1], NAV[3], NAV[6], NAV[8]]

function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className="w-10 h-10 rounded-xl grid place-items-center shrink-0 bg-white p-0.5 border border-ice-200"
        style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.9), 0 2px 6px rgba(28,36,48,0.12)' }}
      >
        <img src="logo.svg" alt="IrieAuto logo" className="w-full h-full object-contain" draggable={false} />
      </div>
      {!compact && (
        <div className="leading-none">
          <p className="font-display font-bold text-[17px] text-ink tracking-tight">
            Irie<span className="text-azure-600">Auto</span>
          </p>
          <p className="text-[10px] text-ink-faint mt-1 font-medium tracking-wide">DRIVE YOUR IRIE</p>
        </div>
      )}
    </div>
  )
}

const PAGE_TITLES: Record<string, string> = Object.fromEntries(NAV.map((n) => [n.to, n.label]))

export default function Layout({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const { pathname } = useLocation()
  const { user, signOut } = useAuth()
  const { data } = useStore()
  const [showNotifs, setShowNotifs] = useState(false)
  const unread = data.threads.reduce((s, t) => s + t.unread, 0)

  const lowStock = data.parts.filter((p) => p.stock <= p.reorderAt)
  const readyJobs = data.jobs.filter((j) => j.status === 'ready')
  const overdue = data.invoices.filter((i) => i.status === 'overdue')
  const notifications = [
    ...readyJobs.map((j) => ({
      id: `r${j.id}`, to: '/jobs', tone: 'bg-status-good',
      text: `${j.title} is ready for pickup — let the customer know.`,
    })),
    ...(unread > 0
      ? [{ id: 'unread', to: '/messages', tone: 'bg-azure-500', text: `${unread} unread message${unread === 1 ? '' : 's'} from customers.` }]
      : []),
    ...overdue.map((i) => ({
      id: `o${i.id}`, to: '/invoices', tone: 'bg-status-fail',
      text: `${i.number} is overdue — send a reminder.`,
    })),
    ...(lowStock.length > 0
      ? [{ id: 'stock', to: '/inventory', tone: 'bg-status-warn', text: `${lowStock.length} part${lowStock.length === 1 ? ' is' : 's are'} below the reorder point.` }]
      : []),
  ].slice(0, 6)

  return (
    <div className="min-h-screen flex">
      {/* ---- Desktop sidebar ---- */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-40 bg-white border-r border-ice-200 shadow-sidebar transition-[width] duration-300 ${
          collapsed ? 'w-[76px]' : 'w-[248px]'
        }`}
        style={{ transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)' }}
      >
        <div className={`flex items-center h-[72px] shrink-0 ${collapsed ? 'justify-center px-0' : 'justify-between px-5'}`}>
          <Logo compact={collapsed} />
          {!collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              className="w-7 h-7 rounded-lg grid place-items-center text-ink-faint hover:text-ink hover:bg-ice-100 transition-colors"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft size={16} />
            </button>
          )}
        </div>

        <nav className={`flex-1 overflow-y-auto no-scrollbar py-2 space-y-1 ${collapsed ? 'px-3' : 'px-4'}`}>
          {NAV.map(({ to, label, icon: Icon }) => {
            const locked = !hasAccess(data.plan, to)
            return (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                title={collapsed ? label : locked ? `${label} — upgrade to unlock` : undefined}
                className={({ isActive }) =>
                  `navitem ${isActive ? 'navitem-active' : ''} ${collapsed ? 'justify-center px-0' : ''} ${
                    locked && !isActive ? 'opacity-60' : ''
                  }`
                }
              >
                <Icon size={18} strokeWidth={2.1} className="shrink-0" />
                {!collapsed && <span>{label}</span>}
                {!collapsed && locked && (
                  <Lock size={12} className="ml-auto shrink-0 opacity-70" aria-label="Requires upgrade" />
                )}
                {!collapsed && !locked && to === '/messages' && unread > 0 && (
                  <span className="ml-auto text-[10px] font-bold bg-azure-500 text-white rounded-full px-1.5 py-0.5 min-w-[18px] text-center shadow-sm">
                    {unread}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {collapsed ? (
          <button
            onClick={() => setCollapsed(false)}
            className="mx-auto mb-5 w-9 h-9 rounded-xl grid place-items-center text-ink-faint hover:text-ink hover:bg-ice-100 transition-colors"
            aria-label="Expand sidebar"
          >
            <Menu size={17} />
          </button>
        ) : (
          <div className="px-4 pb-5">
            <div className="rounded-xl p-3.5 bg-ice-100 border border-ice-200">
              <p className="text-xs font-semibold text-ink flex items-center justify-between">
                Irie Auto Works
                <span className="chip bg-azure-50 text-azure-700 border border-azure-100 !text-[10px]">
                  {PLAN_LABEL[data.plan]}
                </span>
              </p>
              <p className="text-[11px] text-ink-mute mt-0.5">12 Molynes Road, Kgn 10</p>
              <div className="flex items-center gap-1.5 mt-2">
                <span className="w-1.5 h-1.5 rounded-full bg-forest-400 animate-pulse" aria-hidden />
                <p className="text-[11px] text-ink-soft font-medium">Open · closes 5:30 PM</p>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* ---- Main column ---- */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-[margin] duration-300 ${
          collapsed ? 'lg:ml-[76px]' : 'lg:ml-[248px]'
        }`}
        style={{ transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)' }}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-30 panel-frost border-b border-ice-200/80">
          <div className="flex items-center justify-between h-[60px] px-4 md:px-7">
            <div className="flex items-center gap-3 lg:hidden">
              <img src="logo.svg" alt="IrieAuto logo" className="w-9 h-9 object-contain" draggable={false} />
              <span className="font-display font-bold text-ink">
                {PAGE_TITLES[pathname] ?? 'IrieAuto'}
              </span>
            </div>
            <div className="hidden lg:block text-sm text-ink-mute">
              Thursday, July 16, 2026 · <span className="text-ink-soft font-medium">Kingston</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <button
                  onClick={() => setShowNotifs((v) => !v)}
                  className="relative w-9 h-9 rounded-xl bg-white border border-ice-300 shadow-card grid place-items-center text-ink-soft hover:text-ink card3d-press transition-colors"
                  aria-label="Notifications"
                  aria-expanded={showNotifs}
                >
                  <Bell size={16} />
                  {notifications.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-azure-400 border-2 border-white" aria-hidden />
                  )}
                </button>
                {showNotifs && (
                  <>
                    <button
                      className="fixed inset-0 z-40 cursor-default"
                      onClick={() => setShowNotifs(false)}
                      aria-label="Close notifications"
                      tabIndex={-1}
                    />
                    <div className="absolute right-0 top-11 z-50 w-[300px] card3d p-2 animate-scale-in">
                      <p className="px-3 pt-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                        Notifications
                      </p>
                      {notifications.length === 0 && (
                        <p className="px-3 pb-3 text-xs text-ink-mute">All caught up — nothing needs attention.</p>
                      )}
                      {notifications.map((n) => (
                        <NavLink
                          key={n.id}
                          to={n.to}
                          onClick={() => setShowNotifs(false)}
                          className="flex items-start gap-2.5 rounded-xl px-3 py-2.5 hover:bg-ice-100 transition-colors"
                        >
                          <span className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${n.tone}`} aria-hidden />
                          <span className="text-xs text-ink-soft leading-snug">{n.text}</span>
                        </NavLink>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                {user?.picture ? (
                  <img
                    src={user.picture}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-xl object-cover border border-ice-300 shadow-card"
                  />
                ) : (
                  <div
                    className="w-9 h-9 rounded-xl grid place-items-center font-display font-bold text-sm text-white sheen"
                    style={{
                      background: 'linear-gradient(145deg, #4E92E4, #1F5FB2)',
                      boxShadow: 'inset 0 1px 0 rgba(216,233,252,0.6), inset 0 -2px 3px rgba(16,46,87,0.4), 0 2px 6px rgba(46,119,208,0.3)',
                    }}
                  >
                    {initials(user?.name ?? 'IA')}
                  </div>
                )}
                <div className="hidden md:block leading-tight">
                  <p className="text-[13px] font-semibold text-ink">{user?.name}</p>
                  <p className="text-[11px] text-ink-mute">
                    {user?.provider === 'google' ? user.email : 'Service Manager · demo'}
                  </p>
                </div>
                <button
                  onClick={signOut}
                  className="w-9 h-9 rounded-xl bg-white border border-ice-300 shadow-card grid place-items-center text-ink-faint hover:text-status-fail card3d-press transition-colors"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut size={15} />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main key={pathname} className="flex-1 px-4 md:px-7 py-6 pb-28 lg:pb-8 animate-fade-in">
          <div className="max-w-[1240px] mx-auto">{children}</div>
        </main>
      </div>

      {/* ---- Mobile bottom nav ---- */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 panel-frost border-t border-ice-200 shadow-bottomnav pb-safe"
        aria-label="Primary"
      >
        <div className="grid grid-cols-5 px-2 py-1.5">
          {MOBILE_NAV.map(({ to, label, icon: Icon }) => {
            const locked = !hasAccess(data.plan, to)
            return (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-1.5 rounded-xl transition-all duration-200 active:scale-90 ${
                    isActive ? 'text-azure-700' : 'text-ink-faint'
                  } ${locked ? 'opacity-60' : ''}`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`relative grid place-items-center w-10 h-7 rounded-lg transition-all duration-200 ${
                        isActive ? 'bg-azure-50 shadow-pressed' : ''
                      }`}
                    >
                      <Icon size={19} strokeWidth={isActive ? 2.4 : 2} />
                      {locked && <Lock size={9} className="absolute -top-0.5 -right-0.5" aria-label="Requires upgrade" />}
                    </span>
                    <span className={`text-[10px] font-medium ${isActive ? 'font-semibold' : ''}`}>{label}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
