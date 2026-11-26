import { zValidator } from '@hono/zod-validator'
import { Decimal } from 'decimal.js'
import { Hono } from 'hono'
import type { Sequelize } from 'sequelize'
import type { AppVariables } from '../../auth/session.js'
import { todayDateOnly } from '../../shared/date.js'
import { capitalBalance } from '../loans/balance.js'
import {
  borrowerStatus,
  collectionStatus,
  type LoanForStatus,
} from '../loans/status.js'
import { defineLoan } from '../loans/model.js'
import { definePayment, type PaymentInstance } from '../payments/model.js'
import { defineBorrower } from './model.js'
import { addLoanSchema, borrowerIdParamSchema, createBorrowerSchema } from './schemas.js'

type PaymentsByLoan = Map<number, PaymentInstance[]>

export function createBorrowerRoutes(sequelize: Sequelize) {
  const Borrower = defineBorrower(sequelize)
  const Loan = defineLoan(sequelize)
  const Payment = definePayment(sequelize)
  const routes = new Hono<{ Variables: AppVariables }>()

  type BorrowerInstance = InstanceType<typeof Borrower>
  type LoanInstance = InstanceType<typeof Loan>

  async function paymentsFor(loans: LoanInstance[]): Promise<PaymentsByLoan> {
    const paymentsByLoan: PaymentsByLoan = new Map()
    const loanIds = loans.map((loan) => Number(loan.get('id')))

    if (loanIds.length === 0) {
      return paymentsByLoan
    }

    const payments = await Payment.findAll({
      where: { loanId: loanIds },
      order: [
        ['paidOn', 'DESC'],
        ['id', 'DESC'],
      ],
    })

    for (const payment of payments) {
      const loanId = Number(payment.get('loanId'))
      const group = paymentsByLoan.get(loanId) ?? []
      group.push(payment)
      paymentsByLoan.set(loanId, group)
    }

    return paymentsByLoan
  }

  function balanceOf(loan: LoanInstance, paymentsByLoan: PaymentsByLoan): Decimal {
    const payments = paymentsByLoan.get(Number(loan.get('id'))) ?? []

    return capitalBalance(
      loan.get('principal'),
      payments
        .filter((payment) => payment.get('type') === 'capital')
        .map((payment) => payment.get('amount')),
    )
  }

  function loansForStatus(
    loans: LoanInstance[],
    paymentsByLoan: PaymentsByLoan,
  ): LoanForStatus[] {
    return loans.map((loan) => ({
      status: loan.get('status'),
      dueDate: loan.get('dueDate'),
      balance: balanceOf(loan, paymentsByLoan),
    }))
  }

  function summary(
    borrower: BorrowerInstance,
    loans: LoanInstance[],
    paymentsByLoan: PaymentsByLoan,
    today: string,
  ) {
    const capital = loans.reduce(
      (total, loan) => total.plus(balanceOf(loan, paymentsByLoan)),
      new Decimal(0),
    )

    return {
      id: Number(borrower.get('id')),
      name: borrower.get('name'),
      phone: borrower.get('phone'),
      activeCapital: capital.toFixed(2),
      interestOwed: '0.00',
      activeLoans: loans.length,
      status: borrowerStatus(loansForStatus(loans, paymentsByLoan), today),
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

  function loanDetail(
    loan: LoanInstance,
    paymentsByLoan: PaymentsByLoan,
    today: string,
  ) {
    const id = Number(loan.get('id'))
    const payments = paymentsByLoan.get(id) ?? []
    const balance = balanceOf(loan, paymentsByLoan).toFixed(2)

    return {
      id,
      principal: loan.get('principal'),
      balance,
      loanDate: loan.get('loanDate'),
      dueDate: loan.get('dueDate'),
      collectionStatus: collectionStatus(
        {
          status: loan.get('status'),
          dueDate: loan.get('dueDate'),
          balance,
        },
        today,
      ),
      scheme: loan.get('scheme'),
      status: loan.get('status'),
      paidAt: loan.get('paidAt'),
      payments: payments.map(paymentDetail),
    }
  }

  async function activeLoansFor(borrowerId: number) {
    return Loan.findAll({ where: { borrowerId, status: 'active' } })
  }

  async function summaryFor(borrower: BorrowerInstance, today: string) {
    const loans = await activeLoansFor(Number(borrower.get('id')))
    const paymentsByLoan = await paymentsFor(loans)
    return summary(borrower, loans, paymentsByLoan, today)
  }

  routes.post('/', zValidator('json', createBorrowerSchema), async (c) => {
    const { name, phone, loan } = c.req.valid('json')
    const userId = c.get('userId')
    const today = todayDateOnly(c.get('timeZone'))

    const borrower = await Borrower.create({ userId, name, phone: phone ?? null })
    const borrowerId = Number(borrower.get('id'))

    if (loan) {
      await Loan.create({
        borrowerId,
        scheme: 'none',
        principal: loan.principal,
        loanDate: loan.loanDate,
        dueDate: loan.dueDate ?? null,
        status: 'active',
      })
    }

    return c.json({ borrower: await summaryFor(borrower, today) }, 201)
  })

  routes.post(
    '/:id/loans',
    zValidator('param', borrowerIdParamSchema),
    zValidator('json', addLoanSchema),
    async (c) => {
      const { id } = c.req.valid('param')
      const { principal, loanDate, dueDate } = c.req.valid('json')
      const userId = c.get('userId')

      const borrower = await Borrower.findOne({ where: { id, userId } })

      if (!borrower) {
        return c.json({ message: 'No se encontró el prestatario' }, 404)
      }

      const loan = await Loan.create({
        borrowerId: id,
        scheme: 'none',
        principal,
        loanDate,
        dueDate: dueDate ?? null,
        status: 'active',
      })

      return c.json(
        {
          loan: {
            id: Number(loan.get('id')),
            borrowerId: id,
            principal: loan.get('principal'),
            loanDate: loan.get('loanDate'),
            dueDate: loan.get('dueDate'),
            status: loan.get('status'),
          },
        },
        201,
      )
    },
  )

  routes.get('/:id', zValidator('param', borrowerIdParamSchema), async (c) => {
    const { id } = c.req.valid('param')
    const userId = c.get('userId')
    const today = todayDateOnly(c.get('timeZone'))

    const borrower = await Borrower.findOne({ where: { id, userId } })

    if (!borrower) {
      return c.json({ message: 'No se encontró el prestatario' }, 404)
    }

    const loans = await Loan.findAll({
      where: { borrowerId: id },
      order: [
        ['loanDate', 'DESC'],
        ['id', 'DESC'],
      ],
    })
    const paymentsByLoan = await paymentsFor(loans)
    const activeLoans = loans.filter((loan) => loan.get('status') === 'active')

    return c.json({
      borrower: {
        ...summary(borrower, activeLoans, paymentsByLoan, today),
        loans: loans.map((loan) => loanDetail(loan, paymentsByLoan, today)),
      },
    })
  })

  routes.get('/', async (c) => {
    const userId = c.get('userId')
    const today = todayDateOnly(c.get('timeZone'))

    const borrowers = await Borrower.findAll({ where: { userId }, order: [['name', 'ASC']] })
    const loans = await Loan.findAll({
      where: {
        borrowerId: borrowers.map((borrower) => Number(borrower.get('id'))),
        status: 'active',
      },
    })
    const paymentsByLoan = await paymentsFor(loans)

    const loansByBorrower = new Map<number, LoanInstance[]>()

    for (const loan of loans) {
      const borrowerId = Number(loan.get('borrowerId'))
      const group = loansByBorrower.get(borrowerId) ?? []
      group.push(loan)
      loansByBorrower.set(borrowerId, group)
    }

    return c.json({
      borrowers: borrowers.map((borrower) => {
        const id = Number(borrower.get('id'))
        return summary(borrower, loansByBorrower.get(id) ?? [], paymentsByLoan, today)
      }),
    })
  })

  return routes
}
