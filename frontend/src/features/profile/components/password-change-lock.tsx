import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { authClient } from '@/lib/auth-client'
import { cn } from '@/lib/utils'
import { useNotificationStore } from '@/features/notifications/notification-store'
import { usePasswordChangeLock } from '../password-change-lock'

const COUNTDOWN_SECONDS = 3
const LEAVE_ANIMATION_MS = 2800

export function PasswordChangeLock() {
  const locked = usePasswordChangeLock((state) => state.locked)

  if (!locked) {
    return null
  }

  return <PasswordChangeOverlay />
}

function PasswordChangeOverlay() {
  const navigate = useNavigate()
  const finish = usePasswordChangeLock((state) => state.finish)
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS)
  const [leaving, setLeaving] = useState(false)
  const [progressStarted, setProgressStarted] = useState(false)

  useEffect(() => {
    const frame = requestAnimationFrame(() => setProgressStarted(true))
    const interval = window.setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1))
    }, 1000)
    const leaveTimer = window.setTimeout(() => setLeaving(true), LEAVE_ANIMATION_MS)
    const finishTimer = window.setTimeout(() => {
      void (async () => {
        await authClient.signOut().catch(() => undefined)
        useNotificationStore.getState().resetSession()
        finish()
        navigate('/ingreso', { replace: true })
      })()
    }, COUNTDOWN_SECONDS * 1000)

    return () => {
      cancelAnimationFrame(frame)
      window.clearInterval(interval)
      window.clearTimeout(leaveTimer)
      window.clearTimeout(finishTimer)
    }
  }, [finish, navigate])

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [])

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[100] bg-background/60 backdrop-blur-[2px]"
      />

      <div className="pointer-events-none fixed inset-x-4 top-4 z-[110] flex justify-center">
        <div
          role="status"
          aria-live="polite"
          className={cn(
            'pointer-events-auto w-full max-w-md overflow-hidden rounded-xl border border-primary/30 bg-card text-card-foreground shadow-2xl',
            leaving
              ? 'animate-out fade-out-0 slide-out-to-top-4 zoom-out-95 fill-mode-forwards duration-200 ease-in'
              : 'animate-in fade-in-0 slide-in-from-top-4 zoom-in-95 duration-300 ease-out',
            'motion-reduce:animate-none',
          )}
        >
          <div className="flex items-start gap-3 px-4 pt-4 pb-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Check className="size-5" />
            </span>

            <div className="min-w-0">
              <p className="font-heading text-base font-semibold tracking-tight">
                Contraseña actualizada
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Cerrando sesión para que ingreses con tus nuevas credenciales.
              </p>
              <p className="mt-2 text-[0.8125rem] font-medium text-primary" aria-hidden="true">
                {leaving
                  ? 'Redirigiendo al ingreso…'
                  : `Redirigiendo al ingreso en ${secondsLeft} s…`}
              </p>
            </div>
          </div>

          <div className="h-1 w-full bg-primary/10">
            <div
              className="h-full origin-left bg-primary transition-transform ease-linear motion-reduce:transition-none"
              style={{
                transform: `scaleX(${progressStarted ? 0 : 1})`,
                transitionDuration: `${COUNTDOWN_SECONDS * 1000}ms`,
              }}
            />
          </div>
        </div>
      </div>
    </>
  )
}
