import { Hono } from 'hono'
import type { Sequelize } from 'sequelize'
import { requireSession, type AppVariables, type SessionAuth } from './auth/session.js'
import { setupHandler } from './auth/setup.js'
import { createBorrowerRoutes } from './features/borrowers/routes.js'
import { createDashboardRoutes } from './features/dashboard/routes.js'
import { createPaymentRoutes } from './features/payments/routes.js'

type Auth = SessionAuth & {
  handler: (request: Request) => Promise<Response>
}

export function createApp(sequelize: Sequelize, auth: Auth): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>()

  app.get('/api/setup', setupHandler(sequelize))
  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw))

  app.use('/api/*', requireSession(auth))

  app.route('/api/borrowers', createBorrowerRoutes(sequelize))

  app.route('/api/dashboard', createDashboardRoutes(sequelize))

  app.route('/api/loans', createPaymentRoutes(sequelize))

  app.get('/api/loans/:id', (c) => c.json({ id: c.req.param('id') }))

  return app
}
