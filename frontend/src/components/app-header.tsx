import { UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { NotificationCenter } from '@/features/notifications/notification-center'
import { useNotificationStore } from '@/features/notifications/notification-store'
import { authClient } from '@/lib/auth-client'
import logo from '@/assets/logo.png'

type Props = {
  section?: string
}

export function AppHeader({ section = 'Panel' }: Props) {
  const navigate = useNavigate()
  const { data: session } = authClient.useSession()
  const userName = session?.user.name || 'prestamista'

  const signOut = async () => {
    await authClient.signOut()
    useNotificationStore.getState().resetSession()
    navigate('/ingreso', { replace: true })
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          {/* <div className="flex size-8 items-center justify-center rounded-lg bg-primary font-heading text-sm font-bold text-primary-foreground">
            C
          </div> */}
          <img
            src={logo}
            alt="Cuotia"
            className="size-11 rounded-full object-contain"
          />
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-lg font-semibold tracking-tight">Cuotia</span>
            <span className="hidden text-sm text-muted-foreground sm:inline">· {section}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <NotificationCenter />
          <Button asChild variant="ghost" size="icon-sm" aria-label="Mi cuenta" title="Mi cuenta">
            <Link to="/perfil">
              <UserRound />
            </Link>
          </Button>
          <span className="hidden max-w-36 truncate text-sm text-muted-foreground md:inline">
            {userName}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={signOut}>
            Salir
          </Button>
        </div>
      </div>
    </header>
  )
}
