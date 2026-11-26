import { betterAuth, type BetterAuthOptions } from 'better-auth'
import { username } from 'better-auth/plugins'
import pg from 'pg'
import { signUpGuard } from './auth/sign-up.js'
import { requireEnv } from './env.js'

export function createAuthDatabase(databaseUrl: string): pg.Pool {
  return new pg.Pool({ connectionString: databaseUrl })
}

export function createAuthOptions(database: pg.Pool) {
  return {
    appName: 'Cuotia',
    baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
    trustedOrigins: [
      process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
      process.env.FRONTEND_URL ?? 'http://localhost:5173',
    ],
    secret: process.env.BETTER_AUTH_SECRET,
    database,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 30,
      }),
    ],
    hooks: {
      before: signUpGuard(requireEnv('AUTH_EMAIL')),
    },
  } satisfies BetterAuthOptions
}

export function createAuth(databaseUrl: string) {
  return betterAuth(createAuthOptions(createAuthDatabase(databaseUrl)))
}
