import type { Context } from 'hono'
import { QueryTypes, type Sequelize } from 'sequelize'

type SetupRow = {
  hasUsers: boolean
}

export function setupHandler(sequelize: Sequelize) {
  return async (c: Context) => {
    const rows = await sequelize.query<SetupRow>(
      'SELECT EXISTS (SELECT 1 FROM "user") AS "hasUsers"',
      { type: QueryTypes.SELECT },
    )

    return c.json({ open: !rows[0]?.hasUsers })
  }
}
