import { zValidator } from '@hono/zod-validator'
import { Decimal } from 'decimal.js'
import { Hono } from 'hono'
import type { Sequelize } from 'sequelize'
import type { AppVariables } from '../../auth/session.js'
import { defineLoan } from '../loans/model.js'
import { defineBorrower } from './model.js'
import { addLoanSchema, borrowerIdParamSchema, createBorrowerSchema } from './schemas.js'

export function createBorrowerRoutes(sequelize: Sequelize) {
  const Borrower = defineBorrower(sequelize)
  const Loan = defineLoan(sequelize)
  const routes = new Hono<{ Variables: AppVariables }>()

  function summary(borrower: InstanceType<typeof Borrower>, loans: InstanceType<typeof Loan>[]) {
    const capital = loans.reduce(
      (total, loan) => total.plus(loan.get('principal')),
      new Decimal(0),
    )

    return {
      id: Number(borrower.get('id')),
      name: borrower.get('name'),
      phone: borrower.get('phone'),
      activeCapital: capital.toFixed(2),
      interestOwed: '0.00',
      activeLoans: loans.length,
      status: 'up_to_date',
    }
  }

  function loanDetail(loan: InstanceType<typeof Loan>) {
    return {
      id: Number(loan.get('id')),
      principal: loan.get('principal'),
      balance: loan.get('principal'),
      loanDate: loan.get('loanDate'),
      scheme: loan.get('scheme'),
      status: loan.get('status'),
    }
  }

  async function activeLoansFor(borrowerId: number) {
    return Loan.findAll({ where: { borrowerId, status: 'active' } })
  }

  routes.post('/', zValidator('json', createBorrowerSchema), async (c) => {
    const { name, phone, loan } = c.req.valid('json')
    const userId = c.get('userId')

    const borrower = await Borrower.create({ userId, name, phone: phone ?? null })
    const borrowerId = Number(borrower.get('id'))

    if (loan) {
      await Loan.create({
        borrowerId,
        scheme: 'none',
        principal: loan.principal,
        loanDate: loan.loanDate,
        status: 'active',
      })
    }

    const loans = await activeLoansFor(borrowerId)
    return c.json({ borrower: summary(borrower, loans) }, 201)
  })

  routes.post('/:id/loans', zValidator('param', borrowerIdParamSchema), zValidator('json', addLoanSchema), async (c) => {
    const { id } = c.req.valid('param')
    const { principal, loanDate } = c.req.valid('json')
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
      status: 'active',
    })

    return c.json(
      {
        loan: {
          id: Number(loan.get('id')),
          borrowerId: id,
          principal: loan.get('principal'),
          loanDate: loan.get('loanDate'),
          status: loan.get('status'),
        },
      },
      201,
    )
  })

  routes.get('/:id', zValidator('param', borrowerIdParamSchema), async (c) => {
    const { id } = c.req.valid('param')
    const userId = c.get('userId')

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
    const activeLoans = loans.filter((loan) => loan.get('status') === 'active')

    return c.json({
      borrower: {
        ...summary(borrower, activeLoans),
        loans: loans.map(loanDetail),
      },
    })
  })

  routes.get('/', async (c) => {
    const userId = c.get('userId')

    const borrowers = await Borrower.findAll({ where: { userId }, order: [['name', 'ASC']] })
    const loans = await Loan.findAll({
      where: {
        borrowerId: borrowers.map((borrower) => Number(borrower.get('id'))),
        status: 'active',
      },
    })

    const loansByBorrower = new Map<number, InstanceType<typeof Loan>[]>()

    for (const loan of loans) {
      const borrowerId = Number(loan.get('borrowerId'))
      const group = loansByBorrower.get(borrowerId) ?? []
      group.push(loan)
      loansByBorrower.set(borrowerId, group)
    }

    return c.json({
      borrowers: borrowers.map((borrower) => {
        const id = Number(borrower.get('id'))
        return summary(borrower, loansByBorrower.get(id) ?? [])
      }),
    })
  })

  return routes
}
