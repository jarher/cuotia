import { zValidator } from '@hono/zod-validator'
import { Decimal } from 'decimal.js'
import { Hono } from 'hono'
import type { Sequelize } from 'sequelize'
import type { AppVariables } from '../../auth/session.js'
import { todayDateOnly } from '../../shared/date.js'
import { capitalBalance } from '../loans/balance.js'
import {
  interestDueBreakdown,
  interestSchedule,
  type InterestSchedule,
} from '../loans/interest.js'
import {
  borrowerStatus,
  collectionStatus,
  type LoanForStatus,
} from '../loans/status.js'
import { defineLoan } from '../loans/model.js'
import { definePayment, type PaymentInstance } from '../payments/model.js'
import { defineBorrower } from './model.js'
import {
  addLoanSchema,
  borrowerIdParamSchema,
  createBorrowerSchema,
  updateBorrowerSchema,
} from './schemas.js'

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

  function interestFor(
    loan: LoanInstance,
    paymentsByLoan: PaymentsByLoan,
    today: string,
  ): InterestSchedule {
    const payments = paymentsOf(loan, paymentsByLoan)

    return interestSchedule({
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
  }

  function interestPaidFor(loan: LoanInstance, paymentsByLoan: PaymentsByLoan): Decimal {
    return paymentsOf(loan, paymentsByLoan)
      .filter((payment) => payment.get('type') === 'interest')
      .reduce(
        (total, payment) => total.plus(payment.get('amount')),
        new Decimal(0),
      )
  }

  function loansForStatus(
    loans: LoanInstance[],
    paymentsByLoan: PaymentsByLoan,
    schedules: InterestSchedule[],
    today: string,
  ): LoanForStatus[] {
    return loans.map((loan, index) => ({
      status: loan.get('status'),
      dueDate: loan.get('dueDate'),
      balance: balanceOf(loan, paymentsByLoan),
      ...interestDueBreakdown(schedules[index]?.installments ?? [], today),
    }))
  }

  function summary(
    borrower: BorrowerInstance,
    loans: LoanInstance[],
    paymentsByLoan: PaymentsByLoan,
    today: string,
    interestPaidLoans: LoanInstance[] = loans,
  ) {
    const schedules = loans.map((loan) => interestFor(loan, paymentsByLoan, today))
    const capital = loans.reduce(
      (total, loan) => total.plus(balanceOf(loan, paymentsByLoan)),
      new Decimal(0),
    )
    const interest = schedules.reduce(
      (total, schedule) => total.plus(schedule.interestOwed),
      new Decimal(0),
    )
    const paidInterest = interestPaidLoans.reduce(
      (total, loan) => total.plus(interestPaidFor(loan, paymentsByLoan)),
      new Decimal(0),
    )

    return {
      id: Number(borrower.get('id')),
      name: borrower.get('name'),
      phone: borrower.get('phone'),
      activeCapital: capital.toFixed(2),
      interestOwed: interest.toFixed(2),
      interestPaid: paidInterest.toFixed(2),
      activeLoans: loans.length,
      status: borrowerStatus(loansForStatus(loans, paymentsByLoan, schedules, today), today),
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

  function collectionDueFor(
    loan: LoanInstance,
    balance: Decimal,
    interestOwed: string,
    today: string,
  ) {
    const dueDate = loan.get('dueDate')

    if (
      loan.get('scheme') !== 'simple' ||
      loan.get('status') === 'paid' ||
      !dueDate ||
      dueDate > today
    ) {
      return null
    }

    const interest = new Decimal(interestOwed)

    return {
      date: dueDate,
      capital: balance.toFixed(2),
      interest: interest.toFixed(2),
      total: balance.plus(interest).toFixed(2),
    }
  }

  function loanDetail(
    loan: LoanInstance,
    paymentsByLoan: PaymentsByLoan,
    today: string,
  ) {
    const id = Number(loan.get('id'))
    const payments = paymentsOf(loan, paymentsByLoan)
    const balanceDecimal = balanceOf(loan, paymentsByLoan)
    const balance = balanceDecimal.toFixed(2)
    const schedule = interestFor(loan, paymentsByLoan, today)
    const collection = collectionStatus(
      {
        status: loan.get('status'),
        dueDate: loan.get('dueDate'),
        balance,
        ...interestDueBreakdown(schedule.installments, today),
      },
      today,
    )

    return {
      id,
      principal: loan.get('principal'),
      balance,
      loanDate: loan.get('loanDate'),
      dueDate: loan.get('dueDate'),
      collectionStatus: collection,
      scheme: loan.get('scheme'),
      interestRate: loan.get('interestRate'),
      interestOwed: schedule.interestOwed,
      interestPaid: interestPaidFor(loan, paymentsByLoan).toFixed(2),
      nextInstallment: schedule.nextInstallment,
      installments: schedule.installments,
      collectionDue: collectionDueFor(loan, balanceDecimal, schedule.interestOwed, today),
      overdueAmounts:
        collection === 'overdue'
          ? {
              capital: balance,
              interest: schedule.interestOwed,
              total: balanceDecimal.plus(schedule.interestOwed).toFixed(2),
            }
          : null,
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
        scheme: loan.scheme,
        interestRate: loan.scheme === 'simple' ? loan.interestRate ?? null : null,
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
      const { scheme, principal, interestRate, loanDate, dueDate } = c.req.valid('json')

      const borrower = await Borrower.findOne({ where: { id, userId: c.get('userId') } })

      if (!borrower) {
        return c.json({ message: 'No se encontró el prestatario' }, 404)
      }

      const loan = await Loan.create({
        borrowerId: id,
        scheme,
        interestRate: scheme === 'simple' ? interestRate ?? null : null,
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
            scheme: loan.get('scheme'),
            interestRate: loan.get('interestRate'),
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

  routes.patch(
    '/:id',
    zValidator('param', borrowerIdParamSchema),
    zValidator('json', updateBorrowerSchema),
    async (c) => {
      const { id } = c.req.valid('param')
      const { name, phone } = c.req.valid('json')
      const userId = c.get('userId')
      const today = todayDateOnly(c.get('timeZone'))

      const borrower = await Borrower.findOne({ where: { id, userId } })

      if (!borrower) {
        return c.json({ message: 'No se encontró el prestatario' }, 404)
      }

      await borrower.update({
        name,
        ...(phone === undefined ? {} : { phone }),
      })

      return c.json({ borrower: await summaryFor(borrower, today) })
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
        ...summary(borrower, activeLoans, paymentsByLoan, today, loans),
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
