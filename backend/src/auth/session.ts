import type { Context, Next } from 'hono'

export type SessionAuth = {
  api: {
    getSession(input: { headers: Headers }): Promise<unknown>
  }
}

export function requireSession(auth: SessionAuth) {
  return async (c: Context, next: Next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers })

    if (!session) {
      return c.json({ message: 'Se requiere una sesión activa' }, 401)
    }

    await next()
  }
}
