import { query } from '@solidjs/router'
import { getRequestEvent, respond } from '@solidjs/web'
import { findRole } from './roles'

const permissions = {
  exercise: ['readOwn', 'read', 'answerOwn', 'delete', 'deleteOwn', 'reportOwn'],
  draft: ['read'],
} as const satisfies Record<string, readonly string[]>

const roles = {
  guest: {
    exercise: ['readOwn', 'answerOwn', 'deleteOwn'],
    draft: [],
  },
  student: {
    exercise: ['readOwn', 'answerOwn', 'deleteOwn', 'reportOwn'],
    draft: [],
  },
  teacher: {
    exercise: ['readOwn', 'read', 'answerOwn', 'deleteOwn', 'reportOwn'],
    draft: ['read'],
  },
  admin: permissions,
} as const satisfies Record<ReturnType<typeof findRole> | 'guest', Role>

type Scope = keyof typeof permissions
type Role = { [K in Scope]?: readonly (typeof permissions)[K][number][] }
type Permission<S extends Scope = Scope> = `${S}:${(typeof permissions)[S][number]}`

// eslint-disable-next-line @typescript-eslint/require-await -- A server function is async, whether it awaits or not.
export const getRole = query(async () => {
  'use server'
  const user = getRequestEvent()?.locals.user
  return user ? findRole(user.email) : 'guest'
}, 'getRole')

export const hasPermissions = query(async (permissions: Permission[]) => {
  'use server'
  const role = await getRole()
  return permissions.every(<S extends Scope>(p: Permission<S>) => {
    const [scope, action] = p.split(':') as [S, string]
    return (roles[role][scope] as readonly string[]).includes(action)
  })
}, 'hasPermissions')

export async function ensurePermissions(permissions: Permission[]): Promise<void> {
  if (!(await hasPermissions(permissions)))
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- Solid's response helpers are thrown to end the request.
    throw respond({ error: 'Permissions manquantes' }, { status: 403 })
}
