import { z } from 'zod'
import { isDateOnly, moneySchema } from '../../shared/validation.js'

const principalSchema = moneySchema('El capital debe ser positivo y tener máximo 2 decimales')

const interestRateSchema = z
  .string()
  .regex(
    /^(?!0+(?:\.0+)?$)\d{1,3}(?:\.\d{1,2})?$/,
    'La tasa debe ser mayor a 0 y tener máximo 2 decimales',
  )

const loanDateSchema = z
  .string()
  .refine(isDateOnly, 'La fecha del préstamo no es válida')

const dueDateSchema = z
  .string()
  .refine(isDateOnly, 'La fecha de pago no es válida')
  .optional()

const phoneValueSchema = z
  .string()
  .regex(/^[+\d\s-]+$/, 'El teléfono solo puede tener dígitos, espacios, + y guiones')
  .refine((value) => {
    const digits = value.replace(/\D/g, '')
    return digits.length >= 7 && digits.length <= 15
  }, 'El teléfono debe tener entre 7 y 15 dígitos')

const phoneSchema = phoneValueSchema.optional()

const nameSchema = z
  .string()
  .trim()
  .min(1, 'El nombre es obligatorio')
  .max(100, 'El nombre no puede superar los 100 caracteres')

const loanSchema = z
  .object({
    scheme: z.enum(['simple', 'none']).default('none'),
    principal: principalSchema,
    interestRate: interestRateSchema.optional(),
    loanDate: loanDateSchema,
    dueDate: dueDateSchema,
  })
  .strict()
  .superRefine(({ scheme, interestRate, loanDate, dueDate }, ctx) => {
    if (scheme === 'simple' && !interestRate) {
      ctx.addIssue({
        code: 'custom',
        path: ['interestRate'],
        message: 'La tasa mensual es obligatoria con interés simple',
      })
    }

    if (scheme === 'none' && interestRate !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['interestRate'],
        message: 'La tasa solo se usa con interés simple',
      })
    }

    if (dueDate && dueDate <= loanDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['dueDate'],
        message: 'La fecha de pago debe ser posterior a la fecha del préstamo',
      })
    }
  })

export const createBorrowerSchema = z
  .object({
    name: nameSchema,
    phone: phoneSchema,
    loan: loanSchema.optional(),
  })
  .strict()

export const updateBorrowerSchema = z
  .object({
    name: nameSchema,
    phone: phoneValueSchema.nullable().optional(),
  })
  .strict()

export const addLoanSchema = loanSchema

export const borrowerIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
})

export type CreateBorrowerBody = z.infer<typeof createBorrowerSchema>
export type UpdateBorrowerBody = z.infer<typeof updateBorrowerSchema>
export type AddLoanBody = z.infer<typeof addLoanSchema>
