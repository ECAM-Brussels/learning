import 'server-only'
import { env } from 'virtual:solid-env/server'

// Import it only inside 'use server' functions, which the client build strips with their imports.
/** A signed-in user's role, which their address decides: ECAM students' addresses start with a digit. */
export function findRole(email: string): 'student' | 'teacher' | 'admin' {
  if (env.ADMINS.includes(email)) return 'admin'
  if (/^[a-zA-Z]/.test(email) && email.endsWith('@ecam.be')) return 'teacher'
  return 'student'
}
