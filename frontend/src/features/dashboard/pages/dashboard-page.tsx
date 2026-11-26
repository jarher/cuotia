import { useNavigate } from 'react-router'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { authClient } from '@/lib/auth-client'

export function DashboardPage() {
  const navigate = useNavigate()
  const { data: session } = authClient.useSession()

  const signOut = async () => {
    await authClient.signOut()
    navigate('/ingreso', { replace: true })
  }

  return (
    <main className="min-h-svh bg-background">
      <header className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-6">
        <span className="font-heading text-lg font-semibold">Cuotia</span>
        <ThemeToggle />
      </header>

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-headline">Hola, {session?.user.name}</h1>
            <p className="text-subtitle mt-2">
              Tu cartera aparecerá aquí cuando registres tus primeros préstamos.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={signOut}>
            Cerrar sesión
          </Button>
        </div>

        <Card>
          <p className="text-muted-foreground text-sm">
            Los totales, cobros de hoy y moras se mostrarán en este panel.
          </p>
        </Card>
      </div>
    </main>
  )
}
