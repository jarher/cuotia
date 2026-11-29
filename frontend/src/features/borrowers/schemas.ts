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

const interestRateSchema = z.string().refine(
  (value) => value === '' || /^(?!0+(?:\.0+)?$)\d{1,3}(?:\.\d{1,2})?$/.test(value),
  'La tasa debe ser mayor a 0 y tener máximo 2 decimales',
)

const schemeSchema = z.enum(['simple', 'none'])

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

type LoanValues = {
  scheme: 'simple' | 'none'
  interestRate: string
  loanDate: string
  dueDate: string
}

function validateLoan(
  { scheme, interestRate, loanDate, dueDate }: LoanValues,
  ctx: z.RefinementCtx,
) {
  if (scheme === 'simple' && interestRate === '') {
    ctx.addIssue({
      code: 'custom',
      path: ['interestRate'],
      message: 'La tasa mensual es obligatoria con interés simple',
    })
  }

  if (dueDate !== '' && dueDate <= loanDate) {
    ctx.addIssue({
      code: 'custom',
      path: ['dueDate'],
      message: 'La fecha de pago debe ser posterior a la fecha del préstamo',
    })
  }
}

const nameSchema = z
  .string()
  .trim()
  .min(1, 'El nombre es obligatorio')
  .max(100, 'El nombre no puede superar los 100 caracteres')

export const editBorrowerFormSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
})

export const borrowerFormSchema = z
  .object({
    name: nameSchema,
    phone: phoneSchema,
    scheme: schemeSchema,
    principal: principalSchema,
    interestRate: interestRateSchema,
    loanDate: loanDateSchema,
    dueDate: dueDateSchema,
  })
  .superRefine(validateLoan)

export const loanFormSchema = z
  .object({
    scheme: schemeSchema,
    principal: principalSchema,
    interestRate: interestRateSchema,
    loanDate: loanDateSchema,
    dueDate: dueDateSchema,
  })
  .superRefine(validateLoan)

export const paymentFormSchema = z.object({
  type: z.enum(['capital', 'interest']),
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

export type EditBorrowerFormValues = z.infer<typeof editBorrowerFormSchema>
export type BorrowerFormValues = z.infer<typeof borrowerFormSchema>
export type LoanFormValues = z.infer<typeof loanFormSchema>
export type PaymentFormValues = z.infer<typeof paymentFormSchema>
