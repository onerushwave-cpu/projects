import { ReactNode, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Wrench, ClipboardCheck, CalendarDays, Users, Car,
  ReceiptText, Boxes, MessageSquare, ChartNoAxesColumn, ChevronLeft, Bell, Menu,
} from 'lucide-react'
import { threads } from '../data/mock'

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
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesColumn },
]

const MOBILE_NAV = [NAV[0], NAV[1], NAV[3], NAV[6], NAV[8]]

function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className="w-9 h-9 rounded-xl grid place-items-center shrink-0 gold-sheen"
        style={{
          background: 'linear-gradient(145deg, #14603C, #072B1E)',
          boxShadow: 'inset 0 1px 0 rgba(115,176,148,0.5), inset 0 -2px 3px rgba(0,0,0,0.4), 0 2px 6px rgba(0,0,0,0.3)',
        }}
      >
        <svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-hidden>
          <path d="M8 20.5l2.2-5.4c.4-1 1.4-1.6 2.4-1.6h6.8c1 0 2 .6 2.4 1.6L24 20.5" stroke="#D4AF37" strokeWidth="2" strokeLinecap="round" />
          <rect x="7" y="19.5" width="18" height="4.5" rx="2.25" fill="#D4AF37" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-none">
          <p className="font-display font-bold text-[17px] text-cream-50 tracking-tight">
            Irie<span className="text-gold-400">Auto</span>
          </p>
          <p className="text-[10px] text-forest-200/70 mt-1 font-medium tracking-wide">SHOP OS</p>
        </div>
      )}
    </div>
  )
}

const PAGE_TITLES: Record<string, string> = Object.fromEntries(NAV.map((n) => [n.to, n.label]))

export default function Layout({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const { pathname } = useLocation()
  const unread = threads.reduce((s, t) => s + t.unread, 0)

  return (
    <div className="min-h-screen flex">
      {/* ---- Desktop sidebar ---- */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-40 shadow-sidebar transition-[width] duration-300 ${
          collapsed ? 'w-[76px]' : 'w-[248px]'
        }`}
        style={{
          background: 'linear-gradient(175deg, #0E4E31 0%, #0A3D2A 40%, #072B1E 100%)',
          transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)',
        }}
      >
        <div className={`flex items-center h-[72px] shrink-0 ${collapsed ? 'justify-center px-0' : 'justify-between px-5'}`}>
          <Logo compact={collapsed} />
          {!collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              className="w-7 h-7 rounded-lg grid place-items-center text-forest-200/70 hover:text-cream-50 hover:bg-white/10 transition-colors"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft size={16} />
            </button>
          )}
        </div>

        <nav className={`flex-1 overflow-y-auto no-scrollbar py-2 space-y-1 ${collapsed ? 'px-3' : 'px-4'}`}>
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                `navitem ${isActive ? 'navitem-active' : ''} ${collapsed ? 'justify-center px-0' : ''}`
              }
            >
              <Icon size={18} strokeWidth={2.1} className="shrink-0" />
              {!collapsed && <span>{label}</span>}
              {!collapsed && to === '/messages' && unread > 0 && (
                <span className="ml-auto text-[10px] font-bold bg-gold-400 text-forest-900 rounded-full px-1.5 py-0.5 min-w-[18px] text-center shadow-sm">
                  {unread}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {collapsed ? (
          <button
            onClick={() => setCollapsed(false)}
            className="mx-auto mb-5 w-9 h-9 rounded-xl grid place-items-center text-forest-200/70 hover:text-cream-50 hover:bg-white/10 transition-colors"
            aria-label="Expand sidebar"
          >
            <Menu size={17} />
          </button>
        ) : (
          <div className="px-4 pb-5">
            <div className="rounded-xl p-3.5 panel-frost border border-white/10" style={{ background: 'rgba(255,255,255,0.06)' }}>
              <p className="text-xs font-semibold text-cream-50">Irie Auto Works</p>
              <p className="text-[11px] text-forest-200/70 mt-0.5">12 Molynes Road, Kgn 10</p>
              <div className="flex items-center gap-1.5 mt-2">
                <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-pulse" aria-hidden />
                <p className="text-[11px] text-gold-200 font-medium">Open · closes 5:30 PM</p>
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
        <header className="sticky top-0 z-30 panel-frost border-b border-cream-200/80">
          <div className="flex items-center justify-between h-[60px] px-4 md:px-7">
            <div className="flex items-center gap-3 lg:hidden">
              <div
                className="w-8 h-8 rounded-lg grid place-items-center"
                style={{ background: 'linear-gradient(145deg, #14603C, #072B1E)' }}
              >
                <svg width="17" height="17" viewBox="0 0 32 32" fill="none" aria-hidden>
                  <path d="M8 20.5l2.2-5.4c.4-1 1.4-1.6 2.4-1.6h6.8c1 0 2 .6 2.4 1.6L24 20.5" stroke="#D4AF37" strokeWidth="2.4" strokeLinecap="round" />
                  <rect x="7" y="19.5" width="18" height="4.5" rx="2.25" fill="#D4AF37" />
                </svg>
              </div>
              <span className="font-display font-bold text-ink">
                {PAGE_TITLES[pathname] ?? 'IrieAuto'}
              </span>
            </div>
            <div className="hidden lg:block text-sm text-ink-mute">
              Thursday, July 16, 2026 · <span className="text-ink-soft font-medium">Kingston</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                className="relative w-9 h-9 rounded-xl bg-white border border-cream-300 shadow-card grid place-items-center text-ink-soft hover:text-ink card3d-press transition-colors"
                aria-label="Notifications"
              >
                <Bell size={16} />
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-gold-400 border-2 border-white" aria-hidden />
              </button>
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-xl grid place-items-center font-display font-bold text-sm text-forest-900 gold-sheen"
                  style={{
                    background: 'linear-gradient(145deg, #E8CF7E, #C39A22)',
                    boxShadow: 'inset 0 1px 0 rgba(255,240,190,0.8), inset 0 -2px 3px rgba(122,87,11,0.35), 0 2px 6px rgba(192,138,16,0.3)',
                  }}
                >
                  MT
                </div>
                <div className="hidden md:block leading-tight">
                  <p className="text-[13px] font-semibold text-ink">Maxine Thompson</p>
                  <p className="text-[11px] text-ink-mute">Service Manager</p>
                </div>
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
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 panel-frost border-t border-cream-200 shadow-bottomnav pb-safe"
        aria-label="Primary"
      >
        <div className="grid grid-cols-5 px-2 py-1.5">
          {MOBILE_NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-1.5 rounded-xl transition-all duration-200 active:scale-90 ${
                  isActive ? 'text-forest-700' : 'text-ink-faint'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`grid place-items-center w-10 h-7 rounded-lg transition-all duration-200 ${
                      isActive ? 'bg-forest-50 shadow-pressed' : ''
                    }`}
                  >
                    <Icon size={19} strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  <span className={`text-[10px] font-medium ${isActive ? 'font-semibold' : ''}`}>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
