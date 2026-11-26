import { Navigate, Outlet } from 'react-router'
import { TimeZonePrompt } from '@/features/timezone/timezone-prompt'
import { authClient } from '@/lib/auth-client'

export function ProtectedRoute() {
  const { data: session, isPending } = authClient.useSession()

  if (isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background text-muted-foreground">
        Cargando…
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/ingreso" replace />
  }

  return (
    <>
      <TimeZonePrompt />
      <Outlet />
    </>
  )
}
