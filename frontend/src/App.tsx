import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { DashboardPage } from '@/features/dashboard/pages/dashboard-page'
import { LoginPage } from '@/features/auth/pages/login-page'
import { RegisterPage } from '@/features/auth/pages/register-page'
import { ProtectedRoute } from '@/features/auth/protected-route'
import { BorrowerProfilePage } from '@/features/borrowers/pages/borrower-profile-page'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/ingreso" element={<LoginPage />} />
        <Route path="/registro" element={<RegisterPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/prestatario/:id" element={<BorrowerProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
