import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { AppHeader } from '@/components/app-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { authClient } from '@/lib/auth-client'
import { PasswordForm } from '../components/password-form'
import { UsernameForm } from '../components/username-form'

export function ProfilePage() {
  const { data: session } = authClient.useSession()
  const currentUsername = session?.user.username ?? session?.user.name ?? ''

  return (
    <div className="min-h-svh bg-background">
      <AppHeader section="Mi cuenta" />

      <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="mb-6 w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] justify-start min-[321px]:justify-center"
        >
          <Link to="/">
            <ArrowLeft />
            Volver al panel
          </Link>
        </Button>

        <section className="mb-8">
          <h1 className="text-headline">Mi cuenta</h1>
          <p className="text-subtitle mt-2">
            Gestiona el usuario y la contraseña con los que ingresas.
          </p>
        </section>

        <div className="space-y-6">
          <Card>
            <h2 className="font-heading text-xl font-semibold tracking-tight">
              Nombre de usuario
            </h2>
            <p className="text-subtitle mt-1.5">Es el nombre con el que ingresas a Cuotia.</p>
            <UsernameForm currentUsername={currentUsername} />
          </Card>

          <Card>
            <h2 className="font-heading text-xl font-semibold tracking-tight">Contraseña</h2>
            <p className="text-subtitle mt-1.5">
              Para cambiarla, confirma tu contraseña actual.
            </p>
            <PasswordForm />
          </Card>
        </div>
      </main>
    </div>
  )
}
