import { zValidator } from '@hono/zod-validator'
import { Decimal } from 'decimal.js'
import { Hono } from 'hono'
import type { Sequelize, Transaction } from 'sequelize'
import type { AppVariables } from '../../auth/session.js'
import { todayDateOnly } from '../../shared/date.js'
import { defineBorrower } from '../borrowers/model.js'
import { addLoanSchema } from '../borrowers/schemas.js'
import { capitalBalance } from '../loans/balance.js'
import {
  interestSchedule,
  type LoanPaymentRecord,
} from '../loans/interest.js'
import { defineLoan } from '../loans/model.js'
import { definePayment, type PaymentInstance } from './model.js'
import {
  loanIdParamSchema,
  paymentVoidParamSchema,
  registerPaymentSchema,
} from './schemas.js'

class PaymentRequestError extends Error {
  constructor(
    readonly status: 400 | 404,
    message: string,
  ) {
    super(message)
  }
}

export function createPaymentRoutes(sequelize: Sequelize) {
  const Borrower = defineBorrower(sequelize)
  const Loan = defineLoan(sequelize)
  const Payment = definePayment(sequelize)
  const routes = new Hono<{ Variables: AppVariables }>()

  type LoanInstance = InstanceType<typeof Loan>

  function scheduleFor(
    loan: LoanInstance,
    capitalPayments: LoanPaymentRecord[],
    interestPayments: LoanPaymentRecord[],
    today: string,
  ) {
    return interestSchedule({
      scheme: loan.get('scheme'),
      principal: loan.get('principal'),
      interestRate: loan.get('interestRate'),
      loanDate: loan.get('loanDate'),
      dueDate: loan.get('dueDate'),
      capitalPayments,
      interestPayments,
      today,
    })
  }

  function loanDetail(loan: LoanInstance) {
    return {
      id: Number(loan.get('id')),
      borrowerId: Number(loan.get('borrowerId')),
      scheme: loan.get('scheme'),
      interestRate: loan.get('interestRate'),
      principal: loan.get('principal'),
      loanDate: loan.get('loanDate'),
      dueDate: loan.get('dueDate'),
      status: loan.get('status'),
      paidAt: loan.get('paidAt'),
    }
  }

  function paymentDetail(payment: PaymentInstance) {
    return {
      id: Number(payment.get('id')),
      type: payment.get('type'),
      amount: payment.get('amount'),
      paidOn: payment.get('paidOn'),
    }
  }

  async function ownedLoan(
    id: number,
    userId: string,
    transaction: Transaction,
  ): Promise<LoanInstance> {
    const loan = await Loan.findOne({
      where: { id },
      transaction,
      lock: transaction.LOCK.UPDATE,
    })

    if (!loan) {
      throw new PaymentRequestError(404, 'No se encontró el préstamo')
    }

    const borrower = await Borrower.findOne({
      where: { id: loan.get('borrowerId'), userId },
      transaction,
    })

    if (!borrower) {
      throw new PaymentRequestError(404, 'No se encontró el préstamo')
    }

    return loan
  }

  async function ensureNoPayments(
    loanId: number,
    action: string,
    transaction: Transaction,
  ): Promise<void> {
    const count = await Payment.count({ where: { loanId }, transaction })

    if (count > 0) {
      throw new PaymentRequestError(
        400,
        `No se puede ${action} un préstamo que ya tiene pagos registrados`,
      )
    }
  }

  routes.post(
    '/:id/payments',
    zValidator('param', loanIdParamSchema),
    zValidator('json', registerPaymentSchema),
    async (c) => {
      const { id } = c.req.valid('param')
      const { type, amount, paidOn } = c.req.valid('json')
      const userId = c.get('userId')
      const today = todayDateOnly(c.get('timeZone'))

      try {
        const result = await sequelize.transaction(async (transaction) => {
          const loan = await Loan.findOne({
            where: { id },
            transaction,
            lock: transaction.LOCK.UPDATE,
          })

          if (!loan) {
            throw new PaymentRequestError(404, 'No se encontró el préstamo')
          }

          const borrower = await Borrower.findOne({
            where: { id: loan.get('borrowerId'), userId },
            transaction,
          })

          if (!borrower) {
            throw new PaymentRequestError(404, 'No se encontró el préstamo')
          }

          if (loan.get('status') === 'paid') {
            throw new PaymentRequestError(400, 'El préstamo ya está pagado')
          }

          const payments = await Payment.findAll({ where: { loanId: id }, transaction })
          const capitalPayments = payments
            .filter((payment) => payment.get('type') === 'capital')
            .map((payment) => ({
              amount: payment.get('amount'),
              paidOn: payment.get('paidOn'),
            }))
          const interestPayments = payments
            .filter((payment) => payment.get('type') === 'interest')
            .map((payment) => ({
              amount: payment.get('amount'),
              paidOn: payment.get('paidOn'),
            }))
          const balance = capitalBalance(
            loan.get('principal'),
            capitalPayments.map((payment) => payment.amount),
          )
          const currentSchedule = scheduleFor(loan, capitalPayments, interestPayments, today)

          if (type === 'capital' && new Decimal(amount).greaterThan(balance)) {
            throw new PaymentRequestError(400, 'El abono no puede superar el saldo')
          }

          if (
            type === 'interest' &&
            new Decimal(amount).greaterThan(currentSchedule.interestOwed)
          ) {
            throw new PaymentRequestError(400, 'El pago no puede superar el interés adeudado')
          }

          const payment = await Payment.create(
            { loanId: id, type, amount, paidOn },
            { transaction },
          )
          const newBalance = type === 'capital' ? balance.minus(amount) : balance

          if (type === 'capital') {
            capitalPayments.push({ amount, paidOn })
          } else {
            interestPayments.push({ amount, paidOn })
          }

          const schedule = scheduleFor(loan, capitalPayments, interestPayments, today)

          if (newBalance.isZero() && new Decimal(schedule.interestOwed).isZero()) {
            await loan.update({ status: 'paid', paidAt: paidOn }, { transaction })
          }

          return {
            payment: {
              id: Number(payment.get('id')),
              type: payment.get('type'),
              amount: payment.get('amount'),
              paidOn: payment.get('paidOn'),
            },
            loan: {
              id: Number(loan.get('id')),
              principal: loan.get('principal'),
              balance: newBalance.toFixed(2),
              interestOwed: schedule.interestOwed,
              status: loan.get('status'),
              paidAt: loan.get('paidAt'),
            },
          }
        })

        return c.json(result, 201)
      } catch (error) {
        if (error instanceof PaymentRequestError) {
          return c.json({ message: error.message }, error.status)
        }

        throw error
      }
    },
  )

  routes.patch(
    '/:id',
    zValidator('param', loanIdParamSchema),
    zValidator('json', addLoanSchema),
    async (c) => {
      const { id } = c.req.valid('param')
      const { scheme, principal, interestRate, loanDate, dueDate } = c.req.valid('json')
      const userId = c.get('userId')

      try {
        const loan = await sequelize.transaction(async (transaction) => {
          const owned = await ownedLoan(id, userId, transaction)
          await ensureNoPayments(id, 'editar', transaction)

          await owned.update(
            {
              scheme,
              interestRate: scheme === 'simple' ? interestRate ?? null : null,
              principal,
              loanDate,
              dueDate: dueDate ?? null,
            },
            { transaction },
          )

          return owned
        })

        return c.json({ loan: loanDetail(loan) })
      } catch (error) {
        if (error instanceof PaymentRequestError) {
          return c.json({ message: error.message }, error.status)
        }

        throw error
      }
    },
  )

  routes.delete('/:id', zValidator('param', loanIdParamSchema), async (c) => {
    const { id } = c.req.valid('param')
    const userId = c.get('userId')

    try {
      await sequelize.transaction(async (transaction) => {
        const loan = await ownedLoan(id, userId, transaction)

        if (loan.get('status') === 'paid') {
          throw new PaymentRequestError(400, 'No se puede eliminar un préstamo pagado')
        }

        await ensureNoPayments(id, 'eliminar', transaction)
        await loan.destroy({ transaction })
      })

      return c.json({ message: 'Préstamo eliminado' })
    } catch (error) {
      if (error instanceof PaymentRequestError) {
        return c.json({ message: error.message }, error.status)
      }

      throw error
    }
  })

  routes.delete(
    '/:id/payments/:paymentId',
    zValidator('param', paymentVoidParamSchema),
    async (c) => {
      const { id, paymentId } = c.req.valid('param')
      const userId = c.get('userId')
      const today = todayDateOnly(c.get('timeZone'))

      try {
        const result = await sequelize.transaction(async (transaction) => {
          const loan = await ownedLoan(id, userId, transaction)
          const payment = await Payment.findOne({
            where: { id: paymentId, loanId: id },
            transaction,
            lock: transaction.LOCK.UPDATE,
          })

          if (!payment) {
            throw new PaymentRequestError(404, 'No se encontró el pago')
          }

          await payment.destroy({ transaction })

          const remaining = await Payment.findAll({
            where: { loanId: id },
            order: [
              ['paidOn', 'ASC'],
              ['id', 'ASC'],
            ],
            transaction,
          })
          const capitalPayments = remaining
            .filter((item) => item.get('type') === 'capital')
            .map((item) => ({
              amount: item.get('amount'),
              paidOn: item.get('paidOn'),
            }))
          const interestPayments = remaining
            .filter((item) => item.get('type') === 'interest')
            .map((item) => ({
              amount: item.get('amount'),
              paidOn: item.get('paidOn'),
            }))
          const balance = capitalBalance(
            loan.get('principal'),
            capitalPayments.map((item) => item.amount),
          )
          const schedule = scheduleFor(loan, capitalPayments, interestPayments, today)
          const isPaid = balance.isZero() && new Decimal(schedule.interestOwed).isZero()
          const lastPayment = remaining[remaining.length - 1]

          await loan.update(
            {
              status: isPaid ? 'paid' : 'active',
              paidAt: isPaid ? (lastPayment?.get('paidOn') ?? null) : null,
            },
            { transaction },
          )

          return {
            payment: paymentDetail(payment),
            loan: {
              id: Number(loan.get('id')),
              principal: loan.get('principal'),
              balance: balance.toFixed(2),
              interestOwed: schedule.interestOwed,
              status: loan.get('status'),
              paidAt: loan.get('paidAt'),
            },
          }
        })

        return c.json(result)
      } catch (error) {
        if (error instanceof PaymentRequestError) {
          return c.json({ message: error.message }, error.status)
        }

        throw error
      }
    },
  )

  return routes
}
