import type { Context, Next } from 'hono'
import { resolveTimeZone } from '../shared/date.js'

export type AppVariables = {
  userId: string
  timeZone: string
}

export type SessionAuth = {
  api: {
    getSession(input: { headers: Headers }): Promise<unknown>
  }
}

export function requireSession(auth: SessionAuth) {
  return async (c: Context<{ Variables: AppVariables }>, next: Next) => {
    const session = (await auth.api.getSession({ headers: c.req.raw.headers })) as {
      user: { id: string }
    } | null

    if (!session) {
      return c.json({ message: 'Se requiere una sesión activa' }, 401)
    }

    c.set('userId', session.user.id)
    c.set('timeZone', resolveTimeZone(c.req.header('x-time-zone')))

    await next()
  }
}
