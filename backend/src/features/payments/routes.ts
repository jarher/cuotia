import { zValidator } from '@hono/zod-validator'
import { Decimal } from 'decimal.js'
import { Hono } from 'hono'
import type { Sequelize } from 'sequelize'
import type { AppVariables } from '../../auth/session.js'
import { defineBorrower } from '../borrowers/model.js'
import { capitalBalance } from '../loans/balance.js'
import { defineLoan } from '../loans/model.js'
import { definePayment } from './model.js'
import { loanIdParamSchema, registerPaymentSchema } from './schemas.js'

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

  routes.post(
    '/:id/payments',
    zValidator('param', loanIdParamSchema),
    zValidator('json', registerPaymentSchema),
    async (c) => {
      const { id } = c.req.valid('param')
      const { type, amount, paidOn } = c.req.valid('json')
      const userId = c.get('userId')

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

          const payments = await Payment.findAll({
            where: { loanId: id, type: 'capital' },
            transaction,
          })
          const balance = capitalBalance(
            loan.get('principal'),
            payments.map((payment) => payment.get('amount')),
          )

          if (new Decimal(amount).greaterThan(balance)) {
            throw new PaymentRequestError(400, 'El abono no puede superar el saldo')
          }

          const payment = await Payment.create(
            { loanId: id, type, amount, paidOn },
            { transaction },
          )
          const newBalance = balance.minus(amount)

          if (newBalance.isZero()) {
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

  return routes
}
