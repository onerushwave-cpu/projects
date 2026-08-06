import { Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { DataProvider } from './lib/store'
import { RequirePlan } from './components/RequirePlan'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Jobs from './pages/Jobs'
import Inspections from './pages/Inspections'
import Appointments from './pages/Appointments'
import Customers from './pages/Customers'
import Vehicles from './pages/Vehicles'
import Invoices from './pages/Invoices'
import Inventory from './pages/Inventory'
import Messages from './pages/Messages'
import Dialer from './pages/Dialer'
import Analytics from './pages/Analytics'
import Subscription from './pages/Subscription'

function Gate() {
  const { user } = useAuth()
  if (!user) return <Login />
  return (
    <DataProvider key={user.email}>
      <AppShell />
    </DataProvider>
  )
}

function AppShell() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/inspections" element={<RequirePlan min="pro" feature="Digital Inspections"><Inspections /></RequirePlan>} />
        <Route path="/appointments" element={<Appointments />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/vehicles" element={<Vehicles />} />
        <Route path="/invoices" element={<Invoices />} />
        <Route path="/inventory" element={<Inventory />} />
        <Route path="/messages" element={<RequirePlan min="pro" feature="Messaging"><Messages /></RequirePlan>} />
        <Route path="/dialer" element={<RequirePlan min="elite" feature="AI Dialer"><Dialer /></RequirePlan>} />
        <Route path="/analytics" element={<RequirePlan min="pro" feature="Analytics"><Analytics /></RequirePlan>} />
        <Route path="/subscription" element={<Subscription />} />
      </Routes>
    </Layout>
  )
}


export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
