import { DataTypes, Model, type Sequelize } from 'sequelize'

export type LoanAttributes = {
  id: number
  borrowerId: number
  scheme: 'simple' | 'none'
  principal: string
  interestRate: string | null
  loanDate: string
  dueDate: string | null
  status: 'active' | 'paid'
  paidAt: string | null
  createdAt: Date
}

export type LoanCreation = {
  id?: number
  borrowerId: number
  scheme: 'simple' | 'none'
  principal: string
  interestRate?: string | null
  loanDate: string
  dueDate?: string | null
  status?: 'active' | 'paid'
  paidAt?: string | null
  createdAt?: Date
}

export type LoanInstance = Model<LoanAttributes, LoanCreation> & LoanAttributes

export function defineLoan(sequelize: Sequelize) {
  return sequelize.define<LoanInstance, LoanCreation>(
    'Loan',
    {
      id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
      borrowerId: { type: DataTypes.BIGINT, field: 'borrower_id', allowNull: false },
      scheme: { type: DataTypes.STRING(10), allowNull: false },
      principal: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      interestRate: { type: DataTypes.DECIMAL(5, 2), field: 'interest_rate', allowNull: true },
      loanDate: { type: DataTypes.DATEONLY, field: 'loan_date', allowNull: false },
      dueDate: { type: DataTypes.DATEONLY, field: 'due_date', allowNull: true },
      status: { type: DataTypes.STRING(10), allowNull: false },
      paidAt: { type: DataTypes.DATEONLY, field: 'paid_at', allowNull: true },
      createdAt: { type: DataTypes.DATE, field: 'created_at' },
    },
    {
      tableName: 'loans',
      timestamps: false,
      underscored: true,
    },
  )
}
