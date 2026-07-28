import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { resetSessionState } from './lib/rbac'
import './index.css'

// Every app load begins a brand-new session: clear all prior state so the
// UI always starts at the login gate and initial onboarding.
resetSessionState()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
)
