import { Decimal } from 'decimal.js'
import { Hono } from 'hono'
import type { Sequelize } from 'sequelize'
import type { AppVariables } from '../../auth/session.js'
import { todayDateOnly } from '../../shared/date.js'
import { defineBorrower } from '../borrowers/model.js'
import { capitalBalance } from '../loans/balance.js'
import {
  interestDueBreakdown,
  interestSchedule,
  type Installment,
  type InterestDueBreakdown,
} from '../loans/interest.js'
import { defineLoan } from '../loans/model.js'
import { collectionStatus, type CollectionStatus } from '../loans/status.js'
import { definePayment, type PaymentInstance } from '../payments/model.js'

type PaymentsByLoan = Map<number, PaymentInstance[]>

type AlertItem = {
  loanId: number
  borrowerId: number
  borrowerName: string
  dueDate: string
  capital: string
  interest: string
  total: string
}

type DashboardAlerts = {
  today: AlertItem[]
  overdue: AlertItem[]
}

export function createDashboardRoutes(sequelize: Sequelize) {
  const Borrower = defineBorrower(sequelize)
  const Loan = defineLoan(sequelize)
  const Payment = definePayment(sequelize)
  const routes = new Hono<{ Variables: AppVariables }>()

  type LoanInstance = InstanceType<typeof Loan>
  type LoanEvaluation = {
    loan: LoanInstance
    balance: Decimal
    status: CollectionStatus
    breakdown: InterestDueBreakdown
    installments: Installment[]
    interestOwed: string
  }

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

  function evaluateLoan(
    loan: LoanInstance,
    paymentsByLoan: PaymentsByLoan,
    today: string,
  ): LoanEvaluation {
    const payments = paymentsOf(loan, paymentsByLoan)
    const balance = balanceOf(loan, paymentsByLoan)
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
    const breakdown = interestDueBreakdown(schedule.installments, today)

    return {
      loan,
      balance,
      status: collectionStatus(
        {
          status: loan.get('status'),
          dueDate: loan.get('dueDate'),
          balance,
          ...breakdown,
        },
        today,
      ),
      breakdown,
      installments: schedule.installments,
      interestOwed: schedule.interestOwed,
    }
  }

  function oldestOverdueDate(evaluation: LoanEvaluation, today: string): string {
    const loanDueDate = evaluation.loan.get('dueDate')
    const candidates: string[] = []

    if (loanDueDate && loanDueDate < today && evaluation.balance.gt(0)) {
      candidates.push(loanDueDate)
    }

    for (const installment of evaluation.installments) {
      const pending = new Decimal(installment.amount).minus(installment.paidAmount)

      if (pending.gt(0) && installment.dueDate <= today) {
        candidates.push(installment.dueDate)
      }
    }

    return candidates.sort()[0] ?? today
  }

  function alertFor(
    evaluation: LoanEvaluation,
    borrowerName: string,
    kind: keyof DashboardAlerts,
    today: string,
  ): AlertItem {
    const loanId = Number(evaluation.loan.get('id'))
    const borrowerId = Number(evaluation.loan.get('borrowerId'))

    if (kind === 'today') {
      const capital =
        evaluation.loan.get('dueDate') === today ? evaluation.balance : new Decimal(0)
      const interest = new Decimal(evaluation.breakdown.dueTodayInterest)

      return {
        loanId,
        borrowerId,
        borrowerName,
        dueDate: today,
        capital: capital.toFixed(2),
        interest: interest.toFixed(2),
        total: capital.plus(interest).toFixed(2),
      }
    }

    const capital = evaluation.balance
    const interest = new Decimal(evaluation.interestOwed)

    return {
      loanId,
      borrowerId,
      borrowerName,
      dueDate: oldestOverdueDate(evaluation, today),
      capital: capital.toFixed(2),
      interest: interest.toFixed(2),
      total: capital.plus(interest).toFixed(2),
    }
  }

  routes.get('/', async (c) => {
    const userId = c.get('userId')
    const today = todayDateOnly(c.get('timeZone'))

    const borrowers = await Borrower.findAll({
      where: { userId },
      attributes: ['id', 'name'],
    })
    const borrowerNames = new Map(
      borrowers.map((borrower) => [
        Number(borrower.get('id')),
        String(borrower.get('name')),
      ]),
    )
    const borrowerIds = [...borrowerNames.keys()]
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
    const evaluations = activeLoans.map((loan) => evaluateLoan(loan, paymentsByLoan, today))
    const activeCapital = activeLoans.reduce(
      (total, loan) => total.plus(balanceOf(loan, paymentsByLoan)),
      new Decimal(0),
    )
    const interestEarned = payments
      .filter((payment) => payment.get('type') === 'interest')
      .reduce((total, payment) => total.plus(payment.get('amount')), new Decimal(0))

    const alerts: DashboardAlerts = { today: [], overdue: [] }
    for (const evaluation of evaluations) {
      const borrowerName = borrowerNames.get(Number(evaluation.loan.get('borrowerId'))) ?? ''

      if (evaluation.status === 'overdue') {
        alerts.overdue.push(alertFor(evaluation, borrowerName, 'overdue', today))
      } else if (evaluation.status === 'due_today') {
        alerts.today.push(alertFor(evaluation, borrowerName, 'today', today))
      }
    }
    alerts.overdue.sort(
      (left, right) => left.dueDate.localeCompare(right.dueDate) || left.loanId - right.loanId,
    )
    alerts.today.sort(
      (left, right) =>
        left.borrowerName.localeCompare(right.borrowerName, 'es') || left.loanId - right.loanId,
    )

    return c.json({
      dashboard: {
        activeCapital: activeCapital.toFixed(2),
        interestEarned: interestEarned.toFixed(2),
        activeLoans: activeLoans.length,
        overdueLoans: evaluations.filter((evaluation) => evaluation.status === 'overdue').length,
        alerts,
      },
    })
  })

  return routes
}
