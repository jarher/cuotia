import { createAuth } from './auth-options.js'
import { requireEnv } from './env.js'

export const auth = createAuth(requireEnv('DATABASE_URL'))
