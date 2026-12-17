import { db, schema } from '@learning/db'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { betterAuth } from 'better-auth/minimal'
import 'server-only'
import { type env as serverEnv } from 'virtual:solid-env/server'
import { previewSignIn } from './preview'

const env = process.env as unknown as typeof serverEnv

function findMicrosoft() {
  const { MICROSOFT_CLIENT_ID: clientId, MICROSOFT_CLIENT_SECRET: clientSecret } = env
  if (clientId && clientSecret) return { microsoft: { clientId, clientSecret } }
  if (env.PREVIEW !== '1') {
    throw new Error(
      'Set MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET, or PREVIEW=1 to sign in without Microsoft',
    )
  }
  return {}
}

const createAuth = () =>
  betterAuth({
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: schema,
    }),
    emailAndPassword: { enabled: false },
    socialProviders: findMicrosoft(),
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    plugins: env.PREVIEW === '1' ? [previewSignIn()] : [],
  })

let authSingleton: ReturnType<typeof createAuth> | undefined

export const getAuth = () => (authSingleton ??= createAuth())

export type auth = ReturnType<typeof getAuth>
