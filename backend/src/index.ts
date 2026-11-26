import { serve } from '@hono/node-server'
import { createApp } from './app.js'
import { createAuth } from './auth-options.js'
import { createSequelize } from './db.js'
import { requireEnv } from './env.js'

const databaseUrl = requireEnv('DATABASE_URL')
const sequelize = createSequelize(databaseUrl)
const auth = createAuth(databaseUrl)
const app = createApp(sequelize, auth)

const port = Number(requireEnv('PORT'))

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`)
  },
)
