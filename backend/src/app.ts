import { Hono } from 'hono'
import type { Sequelize } from 'sequelize'
import { requireSession, type SessionAuth } from './auth/session.js'
import { setupHandler } from './auth/setup.js'

type Auth = SessionAuth & {
  handler: (request: Request) => Promise<Response>
}

export function createApp(sequelize: Sequelize, auth: Auth): Hono {
  const app = new Hono()

  app.get('/api/setup', setupHandler(sequelize))
  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw))

  app.use('/api/*', requireSession(auth))

  app.get('/api/loans/:id', (c) => c.json({ id: c.req.param('id') }))

  return app
}
