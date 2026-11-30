import { z } from 'zod'

export const profileUsernameSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'El usuario debe tener al menos 3 caracteres')
    .max(30, 'El usuario no puede superar los 30 caracteres')
    .regex(
      /^[a-z0-9_.]+$/,
      'El usuario solo puede contener letras, números, puntos y guiones bajos',
    ),
})

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Escribe tu contraseña actual'),
    newPassword: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
    confirmPassword: z.string().min(1, 'Repite la nueva contraseña'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden',
  })

export type ProfileUsernameValues = z.infer<typeof profileUsernameSchema>
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>
