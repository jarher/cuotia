import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { DashboardPage } from '@/features/dashboard/pages/dashboard-page'
import { LoginPage } from '@/features/auth/pages/login-page'
import { RegisterPage } from '@/features/auth/pages/register-page'
import { ProtectedRoute } from '@/features/auth/protected-route'
import { BorrowerProfilePage } from '@/features/borrowers/pages/borrower-profile-page'
import { PasswordChangeLock } from '@/features/profile/components/password-change-lock'
import { ProfilePage } from '@/features/profile/pages/profile-page'
import { usePasswordChangeLock } from '@/features/profile/password-change-lock'

export default function App() {
  const locked = usePasswordChangeLock((state) => state.locked)

  return (
    <BrowserRouter>
      <div className="contents" inert={locked || undefined}>
        <Routes>
          <Route path="/ingreso" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/perfil" element={<ProfilePage />} />
            <Route path="/prestatario/:id" element={<BorrowerProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <PasswordChangeLock />
    </BrowserRouter>
  )
}
