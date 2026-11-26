import { z } from 'zod'

function isDateOnly(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)

  if (!match) {
    return false
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (month < 1 || month > 12 || day < 1) {
    return false
  }

  const leapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

  return day <= daysInMonth[month - 1]
}

const principalSchema = z
  .string()
  .regex(
    /^(?!0+(?:\.0+)?$)\d{1,12}(?:\.\d{1,2})?$/,
    'El capital debe ser positivo y tener máximo 2 decimales',
  )

const loanDateSchema = z
  .string()
  .refine(isDateOnly, 'La fecha del préstamo no es válida')

const phoneSchema = z
  .string()
  .regex(/^[+\d\s-]+$/, 'El teléfono solo puede tener dígitos, espacios, + y guiones')
  .refine((value) => {
    const digits = value.replace(/\D/g, '')
    return digits.length >= 7 && digits.length <= 15
  }, 'El teléfono debe tener entre 7 y 15 dígitos')
  .optional()

const loanSchema = z
  .object({
    principal: principalSchema,
    loanDate: loanDateSchema,
  })
  .strict()

export const createBorrowerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'El nombre es obligatorio')
      .max(100, 'El nombre no puede superar los 100 caracteres'),
    phone: phoneSchema,
    loan: loanSchema.optional(),
  })
  .strict()

export const addLoanSchema = loanSchema

export const borrowerIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
})

export type CreateBorrowerBody = z.infer<typeof createBorrowerSchema>
export type AddLoanBody = z.infer<typeof addLoanSchema>
