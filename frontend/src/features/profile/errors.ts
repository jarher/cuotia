import { authErrorMessage } from '@/features/auth/errors'

const PROFILE_MESSAGES: Record<string, string> = {
  INVALID_PASSWORD: 'La contraseña actual no es correcta',
  PASSWORD_TOO_SHORT: 'La contraseña debe tener al menos 8 caracteres',
  PASSWORD_TOO_LONG: 'La contraseña es demasiado larga',
  UNAUTHORIZED: 'Tu sesión expiró. Vuelve a ingresar.',
}

type ProfileError = {
  code?: string
  message?: string
}

export function profileErrorMessage(error: ProfileError | null, fallback: string): string {
  if (!error) {
    return fallback
  }

  return PROFILE_MESSAGES[error.code ?? ''] ?? authErrorMessage(error, fallback)
}
