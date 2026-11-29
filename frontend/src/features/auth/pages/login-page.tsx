import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authClient } from '@/lib/auth-client'
import { primeAudio } from '@/features/notifications/audio'
import { AuthLayout, AuthLink } from '../components/auth-layout'
import { PasswordField } from '../components/password-field'
import { authErrorMessage } from '../errors'
import { loginSchema, type LoginValues } from '../schemas'

export function LoginPage() {
  const navigate = useNavigate()
  const { data: session, isPending } = authClient.useSession()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  })

  if (!isPending && session) {
    return <Navigate to="/" replace />
  }

  const onSubmit = handleSubmit(async (values) => {
    primeAudio()
    const { error } = await authClient.signIn.username(values)

    if (error) {
      setError('root', {
        message: authErrorMessage(error, 'No se pudo iniciar sesión'),
      })
      return
    }

    navigate('/', { replace: true })
  })

  return (
    <AuthLayout
      variant="login"
      title="Ingresar"
      subtitle="Accede a tus finanzas personales con calma y claridad."
      footer={
        <>
          ¿Primera vez? <AuthLink to="/registro">Crear cuenta</AuthLink>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="username">Nombre de usuario</Label>
            <Input
              id="username"
              autoComplete="username"
              placeholder="ej. camila.m"
              aria-invalid={Boolean(errors.username)}
              {...register('username')}
            />
            {errors.username && (
              <p className="text-[0.8125rem] text-destructive">
                {errors.username.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Contraseña</Label>
            <PasswordField
              id="password"
              autoComplete="current-password"
              placeholder="Tu contraseña"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            {errors.password && (
              <p className="text-[0.8125rem] text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          {errors.root?.message && <Alert>{errors.root.message}</Alert>}

          <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="size-4 animate-spin" />}
            {isSubmitting ? 'Ingresando…' : 'Ingresar'}
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}
