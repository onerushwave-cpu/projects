import { useEffect, useRef } from 'react'
import { Wrench, CalendarDays, ReceiptText, ShieldCheck, ArrowRight } from 'lucide-react'
import { useAuth } from '../lib/auth'

const HIGHLIGHTS = [
  { icon: Wrench, text: 'Jobs, inspections & job-board tracking' },
  { icon: CalendarDays, text: 'Appointments with WhatsApp reminders' },
  { icon: ReceiptText, text: 'GCT-ready invoices — Lynk, Quisk & more' },
]

export default function Login() {
  const { googleReady, googleConfigured, renderGoogleButton, signInDemo } = useAuth()
  const btnRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (btnRef.current && googleReady) renderGoogleButton(btnRef.current)
  }, [googleReady, renderGoogleButton])

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Brand panel */}
      <div
        className="relative hidden lg:flex flex-col justify-between p-10 text-white overflow-hidden"
        style={{ background: 'linear-gradient(150deg, #4E92E4 0%, #2E77D0 40%, #102E57 100%)' }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(700px 400px at 85% 0%, rgba(255,255,255,0.16), transparent 60%), radial-gradient(500px 300px at 0% 100%, rgba(255,255,255,0.08), transparent 60%)',
          }}
          aria-hidden
        />
        <div className="relative flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-white p-1 grid place-items-center">
            <img src="logo.svg" alt="IrieAuto logo" className="w-full h-full object-contain" draggable={false} />
          </span>
          <span className="font-display font-bold text-xl">
            Irie<span className="text-azure-200">Auto</span>
          </span>
        </div>
        <div className="relative max-w-md">
          <h1 className="font-display font-bold text-[34px] leading-tight">
            The operating system for your auto shop
          </h1>
          <p className="text-azure-100/85 mt-3 text-[15px] leading-relaxed">
            Everything from intake to invoice in one calm, fast workspace — built for Jamaican garages.
          </p>
          <ul className="mt-7 space-y-3.5">
            {HIGHLIGHTS.map((h) => (
              <li key={h.text} className="flex items-center gap-3 text-sm text-azure-100/95">
                <span className="w-8 h-8 rounded-lg grid place-items-center bg-white/12 border border-white/15">
                  <h.icon size={15} aria-hidden />
                </span>
                {h.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-azure-100/60">Drive Your Irie · Kingston, Jamaica 🇯🇲</p>
      </div>

      {/* Sign-in panel */}
      <div className="flex items-center justify-center p-6 bg-ice-100">
        <div className="card3d w-full max-w-[400px] p-7 md:p-9 animate-scale-in">
          <div className="lg:hidden flex items-center gap-2.5 mb-6">
            <span className="w-10 h-10 rounded-xl bg-white border border-ice-200 p-0.5 grid place-items-center shadow-card">
              <img src="logo.svg" alt="IrieAuto logo" className="w-full h-full object-contain" draggable={false} />
            </span>
            <span className="font-display font-bold text-lg text-ink">
              Irie<span className="text-azure-600">Auto</span>
            </span>
          </div>

          <h2 className="font-display font-bold text-2xl text-ink">Welcome back</h2>
          <p className="text-sm text-ink-mute mt-1.5">Sign in to open your shop dashboard.</p>

          <div className="mt-7 space-y-4">
            {googleConfigured ? (
              <>
                {/* Google Identity Services renders its official button here */}
                <div ref={btnRef} className="flex justify-center min-h-[44px]" aria-label="Sign in with Google" />
                {!googleReady && (
                  <p className="text-center text-xs text-ink-faint">Loading Google sign-in…</p>
                )}
              </>
            ) : (
              <div className="rounded-xl bg-ice-100 border border-ice-300 p-4 text-center">
                <p className="text-[13px] font-medium text-ink-soft">Google sign-in isn't configured yet</p>
                <p className="text-[11px] text-ink-mute mt-1 leading-relaxed">
                  Set <code className="font-semibold">VITE_GOOGLE_CLIENT_ID</code> in your <code>.env</code> — see the
                  README for the 2-minute Google Cloud setup.
                </p>
              </div>
            )}

            <div className="flex items-center gap-3" aria-hidden>
              <span className="h-px flex-1 bg-ice-300" />
              <span className="text-[11px] font-medium text-ink-faint uppercase tracking-wider">or</span>
              <span className="h-px flex-1 bg-ice-300" />
            </div>

            <button onClick={signInDemo} className="btn-primary sheen w-full">
              Explore the demo shop <ArrowRight size={14} aria-hidden />
            </button>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-ink-faint mt-7">
            <ShieldCheck size={12} aria-hidden /> Your Google account is only used to sign you in.
          </p>
        </div>
      </div>
    </div>
  )
}
