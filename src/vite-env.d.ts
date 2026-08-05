/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_CLIENT_ID?: string
  /** Base URL of the dialer service in `server/`. Unset = the AI Dialer page runs in demo mode. */
  readonly VITE_DIALER_API?: string
  /** Must match API_TOKEN on the dialer service. */
  readonly VITE_DIALER_TOKEN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
