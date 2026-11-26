import { betterAuth } from 'better-auth'
import type { Hono } from 'hono'
import { createApp } from './app.js'
import { createAuthDatabase, createAuthOptions } from './auth-options.js'
import { createSequelize } from './db.js'
import { requireEnv } from './env.js'

export function createTestApp() {
  const databaseUrl = requireEnv('TEST_DATABASE_URL')
  const sequelize = createSequelize(databaseUrl)
  const database = createAuthDatabase(databaseUrl)
  const auth = betterAuth(createAuthOptions(database))
  const app = createApp(sequelize, auth)

  return {
    app,
    sequelize,
    async close() {
      await sequelize.close()
      await database.end()
    },
  }
}

export function signUp(app: Hono, username: string, password = 'clave-segura-123') {
  return app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: username,
      username,
      password,
    }),
  })
}
