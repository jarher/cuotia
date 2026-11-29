import { Decimal } from 'decimal.js'
import { Hono } from 'hono'
import type { Sequelize } from 'sequelize'
import type { AppVariables } from '../../auth/session.js'
import { todayDateOnly } from '../../shared/date.js'
import { defineBorrower } from '../borrowers/model.js'
import { capitalBalance } from '../loans/balance.js'
import { interestDueBreakdown, interestSchedule } from '../loans/interest.js'
import { defineLoan } from '../loans/model.js'
import { collectionStatus } from '../loans/status.js'
import { definePayment, type PaymentInstance } from '../payments/model.js'

type PaymentsByLoan = Map<number, PaymentInstance[]>

export function createDashboardRoutes(sequelize: Sequelize) {
  const Borrower = defineBorrower(sequelize)
  const Loan = defineLoan(sequelize)
  const Payment = definePayment(sequelize)
  const routes = new Hono<{ Variables: AppVariables }>()

  type LoanInstance = InstanceType<typeof Loan>

  function paymentsOf(loan: LoanInstance, paymentsByLoan: PaymentsByLoan): PaymentInstance[] {
    return paymentsByLoan.get(Number(loan.get('id'))) ?? []
  }

  function balanceOf(loan: LoanInstance, paymentsByLoan: PaymentsByLoan): Decimal {
    return capitalBalance(
      loan.get('principal'),
      paymentsOf(loan, paymentsByLoan)
        .filter((payment) => payment.get('type') === 'capital')
        .map((payment) => payment.get('amount')),
    )
  }

  function isOverdue(
    loan: LoanInstance,
    paymentsByLoan: PaymentsByLoan,
    today: string,
  ): boolean {
    const payments = paymentsOf(loan, paymentsByLoan)
    const schedule = interestSchedule({
      scheme: loan.get('scheme'),
      principal: loan.get('principal'),
      interestRate: loan.get('interestRate'),
      loanDate: loan.get('loanDate'),
      dueDate: loan.get('dueDate'),
      capitalPayments: payments
        .filter((payment) => payment.get('type') === 'capital')
        .map((payment) => ({
          amount: payment.get('amount'),
          paidOn: payment.get('paidOn'),
        })),
      interestPayments: payments
        .filter((payment) => payment.get('type') === 'interest')
        .map((payment) => ({
          amount: payment.get('amount'),
          paidOn: payment.get('paidOn'),
        })),
      today,
    })

    return (
      collectionStatus(
        {
          status: loan.get('status'),
          dueDate: loan.get('dueDate'),
          balance: balanceOf(loan, paymentsByLoan),
          ...interestDueBreakdown(schedule.installments, today),
        },
        today,
      ) === 'overdue'
    )
  }

  routes.get('/', async (c) => {
    const userId = c.get('userId')
    const today = todayDateOnly(c.get('timeZone'))

    const borrowers = await Borrower.findAll({ where: { userId }, attributes: ['id'] })
    const borrowerIds = borrowers.map((borrower) => Number(borrower.get('id')))
    const loans = await Loan.findAll({ where: { borrowerId: borrowerIds } })
    const loanIds = loans.map((loan) => Number(loan.get('id')))
    const payments =
      loanIds.length > 0
        ? await Payment.findAll({
            where: { loanId: loanIds },
            attributes: ['loanId', 'type', 'amount', 'paidOn'],
          })
        : []

    const paymentsByLoan: PaymentsByLoan = new Map()
    for (const payment of payments) {
      const loanId = Number(payment.get('loanId'))
      const group = paymentsByLoan.get(loanId) ?? []
      group.push(payment)
      paymentsByLoan.set(loanId, group)
    }

    const activeLoans = loans.filter((loan) => loan.get('status') === 'active')
    const activeCapital = activeLoans.reduce(
      (total, loan) => total.plus(balanceOf(loan, paymentsByLoan)),
      new Decimal(0),
    )
    const interestEarned = payments
      .filter((payment) => payment.get('type') === 'interest')
      .reduce((total, payment) => total.plus(payment.get('amount')), new Decimal(0))

    return c.json({
      dashboard: {
        activeCapital: activeCapital.toFixed(2),
        interestEarned: interestEarned.toFixed(2),
        activeLoans: activeLoans.length,
        overdueLoans: activeLoans.filter((loan) => isOverdue(loan, paymentsByLoan, today))
          .length,
      },
    })
  })

  return routes
}
