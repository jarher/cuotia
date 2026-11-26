import { Decimal } from 'decimal.js'

export function capitalBalance(principal: string, capitalPayments: string[]): Decimal {
  return capitalPayments.reduce(
    (balance, amount) => balance.minus(amount),
    new Decimal(principal),
  )
}
