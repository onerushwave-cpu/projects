import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Jobs from './pages/Jobs'
import Inspections from './pages/Inspections'
import Appointments from './pages/Appointments'
import Customers from './pages/Customers'
import Vehicles from './pages/Vehicles'
import Invoices from './pages/Invoices'
import Inventory from './pages/Inventory'
import Messages from './pages/Messages'
import Analytics from './pages/Analytics'
import Subscription from './pages/Subscription'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/inspections" element={<Inspections />} />
        <Route path="/appointments" element={<Appointments />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/vehicles" element={<Vehicles />} />
        <Route path="/invoices" element={<Invoices />} />
        <Route path="/inventory" element={<Inventory />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/subscription" element={<Subscription />} />
      </Routes>
    </Layout>
  )
}
