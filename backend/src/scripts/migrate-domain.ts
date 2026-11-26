import { createSequelize } from '../db.js'
import { requireEnv } from '../env.js'
import { migrateDomain } from '../migrations/index.js'

async function migrate(databaseUrl: string): Promise<void> {
  const sequelize = createSequelize(databaseUrl)

  try {
    await migrateDomain(sequelize)
  } finally {
    await sequelize.close()
  }
}

async function main(): Promise<void> {
  await migrate(requireEnv('DATABASE_URL'))
  await migrate(requireEnv('TEST_DATABASE_URL'))
  console.log('Migraciones de dominio aplicadas')
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
