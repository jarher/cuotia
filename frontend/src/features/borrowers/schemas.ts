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
    'El capital debe ser mayor a 0 y tener máximo 2 decimales',
  )

const loanDateSchema = z
  .string()
  .min(1, 'La fecha del préstamo es obligatoria')
  .refine(isDateOnly, 'La fecha del préstamo no es válida')

const dueDateSchema = z
  .string()
  .refine((value) => value === '' || isDateOnly(value), 'La fecha de pago no es válida')

const phoneSchema = z
  .string()
  .trim()
  .refine((value) => {
    if (value === '') {
      return true
    }

    if (!/^[+\d\s-]+$/.test(value)) {
      return false
    }

    const digits = value.replace(/\D/g, '')
    return digits.length >= 7 && digits.length <= 15
  }, 'El teléfono debe tener entre 7 y 15 dígitos; usa solo números, espacios, + y guiones')

export const borrowerFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'El nombre es obligatorio')
      .max(100, 'El nombre no puede superar los 100 caracteres'),
    phone: phoneSchema,
    principal: principalSchema,
    loanDate: loanDateSchema,
    dueDate: dueDateSchema,
  })
  .superRefine(({ loanDate, dueDate }, ctx) => {
    if (dueDate !== '' && dueDate <= loanDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['dueDate'],
        message: 'La fecha de pago debe ser posterior a la fecha del préstamo',
      })
    }
  })

export const loanFormSchema = z
  .object({
    principal: principalSchema,
    loanDate: loanDateSchema,
    dueDate: dueDateSchema,
  })
  .superRefine(({ loanDate, dueDate }, ctx) => {
    if (dueDate !== '' && dueDate <= loanDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['dueDate'],
        message: 'La fecha de pago debe ser posterior a la fecha del préstamo',
      })
    }
  })

export const paymentFormSchema = z.object({
  amount: z
    .string()
    .regex(
      /^(?!0+(?:\.0+)?$)\d{1,12}(?:\.\d{1,2})?$/,
      'El monto debe ser mayor a 0 y tener máximo 2 decimales',
    ),
  paidOn: z
    .string()
    .min(1, 'La fecha del pago es obligatoria')
    .refine(isDateOnly, 'La fecha del pago no es válida'),
})

export type BorrowerFormValues = z.infer<typeof borrowerFormSchema>
export type LoanFormValues = z.infer<typeof loanFormSchema>
export type PaymentFormValues = z.infer<typeof paymentFormSchema>
