import { z } from 'zod'
import { isDateOnly, moneySchema } from '../../shared/validation.js'

export const loanIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
})

export const paymentVoidParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  paymentId: z.coerce.number().int().positive(),
})

export const registerPaymentSchema = z
  .object({
    type: z.enum(['capital', 'interest']),
    amount: moneySchema('El monto debe ser positivo y tener máximo 2 decimales'),
    paidOn: z.string().refine(isDateOnly, 'La fecha del pago no es válida'),
  })
  .strict()

export type RegisterPaymentBody = z.infer<typeof registerPaymentSchema>
