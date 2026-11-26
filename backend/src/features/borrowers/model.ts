import { DataTypes, Model, type Sequelize } from 'sequelize'

export type BorrowerAttributes = {
  id: number
  userId: string
  name: string
  phone: string | null
  createdAt: Date
}

export type BorrowerCreation = {
  id?: number
  userId: string
  name: string
  phone?: string | null
  createdAt?: Date
}

export type BorrowerInstance = Model<BorrowerAttributes, BorrowerCreation> & BorrowerAttributes

export function defineBorrower(sequelize: Sequelize) {
  return sequelize.define<BorrowerInstance, BorrowerCreation>(
    'Borrower',
    {
      id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
      userId: { type: DataTypes.TEXT, field: 'user_id', allowNull: false },
      name: { type: DataTypes.STRING(100), allowNull: false },
      phone: { type: DataTypes.STRING(20), allowNull: true },
      createdAt: { type: DataTypes.DATE, field: 'created_at' },
    },
    {
      tableName: 'borrowers',
      timestamps: false,
      underscored: true,
    },
  )
}
