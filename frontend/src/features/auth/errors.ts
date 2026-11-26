const AUTH_MESSAGES: Record<string, string> = {
  USERNAME_TOO_SHORT: 'El usuario debe tener al menos 3 caracteres',
  USERNAME_TOO_LONG: 'El usuario no puede superar los 30 caracteres',
  INVALID_USERNAME: 'El usuario solo puede contener letras, números, puntos y guiones bajos',
  PASSWORD_TOO_SHORT: 'La contraseña debe tener al menos 8 caracteres',
  INVALID_USERNAME_OR_PASSWORD: 'Usuario o contraseña incorrectos',
  USERNAME_IS_ALREADY_TAKEN: 'Ese usuario ya está registrado',
  FORBIDDEN: 'El registro ya está cerrado',
  TOO_MANY_REQUESTS: 'Demasiados intentos. Espera un momento y vuelve a intentarlo',
}

type AuthError = {
  code?: string
  message?: string
}

export function authErrorMessage(error: AuthError | null, fallback: string): string {
  if (!error) {
    return fallback
  }

  return AUTH_MESSAGES[error.code ?? ''] ?? error.message ?? fallback
}
