import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'

export interface AuthUser {
  name: string
  email: string
  picture?: string
  provider: 'google' | 'demo'
}

interface AuthContextValue {
  user: AuthUser | null
  /** True once the Google Identity script has loaded and initialised. */
  googleReady: boolean
  /** Whether a Google OAuth client ID is configured at all. */
  googleConfigured: boolean
  renderGoogleButton: (el: HTMLElement) => void
  signInDemo: () => void
  signOut: () => void
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
const STORAGE_KEY = 'irieauto.user'
const GSI_SRC = 'https://accounts.google.com/gsi/client'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (r: { credential: string }) => void }) => void
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void
          disableAutoSelect: () => void
        }
      }
    }
  }
}

/** Decode the payload of a Google ID token (JWT) without verifying it —
 *  fine for client-side display; server-side verification comes with the backend. */
function decodeJwtPayload(jwt: string): Record<string, string> | null {
  try {
    const base64 = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(base64))
  } catch {
    return null
  }
}

function loadStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(loadStoredUser)
  const [googleReady, setGoogleReady] = useState(false)

  const persist = useCallback((u: AuthUser | null) => {
    setUser(u)
    if (u) localStorage.setItem(STORAGE_KEY, JSON.stringify(u))
    else localStorage.removeItem(STORAGE_KEY)
  }, [])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return

    function init() {
      if (!window.google) return
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID!,
        callback: ({ credential }) => {
          const claims = decodeJwtPayload(credential)
          if (claims?.email) {
            persist({
              name: claims.name || claims.email,
              email: claims.email,
              picture: claims.picture,
              provider: 'google',
            })
          }
        },
      })
      setGoogleReady(true)
    }

    if (window.google) {
      init()
      return
    }
    const script = document.createElement('script')
    script.src = GSI_SRC
    script.async = true
    script.defer = true
    script.onload = init
    document.head.appendChild(script)
    return () => {
      script.onload = null
    }
  }, [persist])

  const renderGoogleButton = useCallback(
    (el: HTMLElement) => {
      if (!googleReady || !window.google) return
      el.innerHTML = ''
      window.google.accounts.id.renderButton(el, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 280,
      })
    },
    [googleReady],
  )

  const signInDemo = useCallback(() => {
    persist({ name: 'Maxine Thompson', email: 'maxine@irieautoworks.com', provider: 'demo' })
  }, [persist])

  const signOut = useCallback(() => {
    window.google?.accounts.id.disableAutoSelect()
    persist(null)
  }, [persist])

  return (
    <AuthContext.Provider
      value={{ user, googleReady, googleConfigured: Boolean(GOOGLE_CLIENT_ID), renderGoogleButton, signInDemo, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
