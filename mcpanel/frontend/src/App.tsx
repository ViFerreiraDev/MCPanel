import { Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { isAuthenticated } from './lib/api'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Console from './pages/Console'
import Files from './pages/Files'
import Configs from './pages/Configs'
import Backups from './pages/Backups'

function ProtectedRoute() {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />
  }
  return <Outlet />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/console" element={<Console />} />
        <Route path="/files" element={<Files />} />
        <Route path="/configs" element={<Configs />} />
        <Route path="/backups" element={<Backups />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
