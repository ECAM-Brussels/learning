// The site that the browser tests drive, started by `server.ts` in a process of its own,
// with the in-memory database it serves, through which a test signs users in and reads what they saved.
import { SQL, type Subprocess } from 'bun'
import { createHmac, randomBytes } from 'node:crypto'
import { appendFileSync } from 'node:fs'

/** Where a failing test leaves what helps tell why (screenshots, traces), which CI uploads. */
export const artifacts = `${import.meta.dir}/artifacts`

/** The site's only admin, in `ADMINS`. */
export const admin = 'e2e.admin@ecam.be'

type Cookie = { name: string; value: string }
/** What `server.ts` prints once it serves. */
type Ready = { url: string; database: string; secret: string }

async function readLines(stream: ReadableStream<Uint8Array>, onLine: (line: string) => void) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let rest = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    const lines = (rest + decoder.decode(value, { stream: true })).split('\n')
    rest = lines.pop()!
    lines.forEach(onLine)
  }
}

/**
 * Starts the site, whose SymAPI is `down` for the hydration test, or the `live` one for the scenarios (`symapi.ts`).
 * E2E_BUILD=1 serves the site's build rather than Vite's dev server (`server.ts`).
 * `preview` makes it a preview deployment, where testers sign in without Microsoft.
 */
export async function startSite(
  symapi: 'down' | 'live' = 'live',
  { preview = false }: { preview?: boolean } = {},
) {
  // Development sets PREVIEW (`.env.development`), which the real site must not inherit.
  const { PREVIEW: _, ...env } = process.env
  const server: Subprocess<'ignore', 'pipe', 'pipe'> = Bun.spawn(['bun', 'server.ts'], {
    cwd: import.meta.dir,
    env: { ...env, E2E_SYMAPI: symapi, ...(preview && { PREVIEW: '1' }) },
    stdout: 'pipe',
    stderr: 'pipe',
  })
  /** The server's output so far, one entry per line: a page's errors are the lines printed while it was rendered. */
  const log: string[] = []
  const ready = await new Promise<Ready>((resolve, reject) => {
    const onLine = (line: string) => {
      log.push(line)
      // E2E_LOG=file keeps the server's whole output as it comes, stack traces included.
      if (Bun.env.E2E_LOG) appendFileSync(Bun.env.E2E_LOG, line + '\n')
      if (line.startsWith('READY ')) resolve(JSON.parse(line.slice('READY '.length)) as Ready)
    }
    void readLines(server.stdout, onLine)
    void readLines(server.stderr, onLine)
    void server.exited.then((code) =>
      reject(new Error(`The server stopped (${code}):\n${log.join('\n')}`)),
    )
  })
  // One connection: PGlite runs one session, which `servePglite` shares between connections.
  const sql = new SQL(ready.database, { max: 1 })

  return {
    url: ready.url,
    symapi,
    log,
    sql,
    /** A session for `email`, created with the user if need be, as the cookie better-auth reads: its token, signed with the secret. */
    async signIn(email: string, name = email.split('@')[0]!): Promise<Cookie> {
      await sql`insert into "user" (id, email, name) values (${email}, ${email}, ${name}) on conflict do nothing`
      const token = randomBytes(24).toString('hex')
      await sql`insert into session (id, expires_at, token, user_id, updated_at)
        values (${token}, now() + interval '1 day', ${token}, ${email}, now())`
      const signature = createHmac('sha256', ready.secret).update(token).digest('base64')
      return {
        name: 'better-auth.session_token',
        value: encodeURIComponent(`${token}.${signature}`),
      }
    },
    async stop() {
      await sql.close()
      server.kill('SIGTERM')
      await server.exited
    },
  }
}

export type Site = Awaited<ReturnType<typeof startSite>>
