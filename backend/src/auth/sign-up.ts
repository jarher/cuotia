import { APIError, createAuthMiddleware, type AuthMiddleware } from 'better-auth/api'

export function signUpGuard(authEmail: string): AuthMiddleware {
  return createAuthMiddleware(async (ctx) => {
    if (ctx.path !== '/sign-up/email') {
      return
    }

    const userCount = await ctx.context.internalAdapter.countTotalUsers()
    if (userCount > 0) {
      throw new APIError('FORBIDDEN', {
        message: 'El registro solo está disponible cuando no existe ningún usuario',
      })
    }

    const body = (ctx.body ?? {}) as Record<string, unknown>

    return {
      context: {
        body: {
          ...body,
          name: body.name ?? body.username,
          email: authEmail,
        },
      },
    }
  })
}
