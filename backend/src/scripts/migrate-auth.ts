import { getMigrations } from 'better-auth/db/migration'
import { createAuthDatabase, createAuthOptions } from '../auth-options.js'
import { requireEnv } from '../env.js'

function maskUrl(url: string): string {
  const parsed = new URL(url)
  return `${parsed.hostname}:${parsed.port}${parsed.pathname}`
}

async function migrate(databaseUrl: string): Promise<void> {
  const pool = createAuthDatabase(databaseUrl)
  const options = createAuthOptions(pool)

  try {
    const { runMigrations, toBeCreated, toBeAdded } = await getMigrations(options)
    await runMigrations()
    console.log(
      `${maskUrl(databaseUrl)}: ${toBeCreated.length} tablas creadas, ${toBeAdded.length} columnas agregadas`,
    )
  } finally {
    await pool.end()
  }
}

async function main(): Promise<void> {
  await migrate(requireEnv('DATABASE_URL'))
  await migrate(requireEnv('TEST_DATABASE_URL'))
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
