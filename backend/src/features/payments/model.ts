import { DataTypes, Model, type Sequelize } from 'sequelize'

export type PaymentAttributes = {
  id: number
  loanId: number
  type: 'interest' | 'capital'
  amount: string
  paidOn: string
  createdAt: Date
}

export type PaymentCreation = {
  id?: number
  loanId: number
  type: 'interest' | 'capital'
  amount: string
  paidOn: string
  createdAt?: Date
}

export type PaymentInstance = Model<PaymentAttributes, PaymentCreation> & PaymentAttributes

export function definePayment(sequelize: Sequelize) {
  return sequelize.define<PaymentInstance, PaymentCreation>(
    'Payment',
    {
      id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
      loanId: { type: DataTypes.BIGINT, field: 'loan_id', allowNull: false },
      type: { type: DataTypes.STRING(10), allowNull: false },
      amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      paidOn: { type: DataTypes.DATEONLY, field: 'paid_on', allowNull: false },
      createdAt: { type: DataTypes.DATE, field: 'created_at' },
    },
    {
      tableName: 'payments',
      timestamps: false,
      underscored: true,
    },
  )
}
