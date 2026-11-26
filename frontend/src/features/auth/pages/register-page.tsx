import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authClient } from '@/lib/auth-client'
import { AuthLayout, AuthLink } from '../components/auth-layout'
import { PasswordField } from '../components/password-field'
import { authErrorMessage } from '../errors'
import { registerSchema, type RegisterValues } from '../schemas'

export function RegisterPage() {
  const navigate = useNavigate()
  const { data: session, isPending } = authClient.useSession()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { username: '', password: '', confirmPassword: '' },
  })

  if (!isPending && session) {
    return <Navigate to="/" replace />
  }

  const onSubmit = handleSubmit(async ({ username, password }) => {
    // El backend ignora este correo e inyecta el configurado en AUTH_EMAIL.
    const { error } = await authClient.signUp.email({
      name: username,
      email: '',
      password,
      username,
    })

    if (error) {
      setError('root', {
        message: authErrorMessage(error, 'No se pudo crear la cuenta'),
      })
      return
    }

    navigate('/', { replace: true })
  })

  return (
    <AuthLayout
      variant="register"
      title="Crear cuenta"
      subtitle="Administra tus gastos y cuotas en un solo lugar"
      footer={<AuthLink to="/ingreso">Ya tengo cuenta. Ingresar</AuthLink>}
    >
      <form onSubmit={onSubmit} noValidate>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="username">Nombre de usuario</Label>
            <Input
              id="username"
              autoComplete="username"
              placeholder="ej. camila_finanzas"
              aria-invalid={Boolean(errors.username)}
              {...register('username')}
            />
            <p className="text-field-help">Entre 3 y 30 caracteres.</p>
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
              autoComplete="new-password"
              placeholder="Crea una contraseña"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <p className="text-field-help">Mínimo 8 caracteres.</p>
            {errors.password && (
              <p className="text-[0.8125rem] text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Confirmar contraseña</Label>
            <PasswordField
              id="confirmPassword"
              autoComplete="new-password"
              placeholder="Repite la contraseña"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
            />
            <p className="text-field-help">Repite la contraseña.</p>
            {errors.confirmPassword && (
              <p className="text-[0.8125rem] text-destructive">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          {errors.root?.message && <Alert>{errors.root.message}</Alert>}

          <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="size-4 animate-spin" />}
            {isSubmitting ? 'Creando cuenta...' : 'Crear cuenta'}
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}
