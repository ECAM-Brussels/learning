import type { createTestDatabase } from '@learning/db/testing'
import { createServer, type Socket } from 'node:net'

const SSL_REQUEST = 80877103
const GSSENC_REQUEST = 80877104

type PGlite = Awaited<ReturnType<typeof createTestDatabase>>['client']

/**
 * Serves PGlite as a Postgres server to several connections at once, such as a pool of node-postgres.
 * PGlite runs one session, so a connection's messages up to its `Sync` run together
 * (`@electric-sql/pglite-socket` runs them one by one: two queries then mix their statements),
 * and a connection in a transaction keeps the database until it ends.
 */
export async function servePglite(db: PGlite) {
  type Batch = { socket: Socket; messages: Uint8Array }
  const queue: Batch[] = []
  let running = false
  /** The connection that ran last: while a transaction is open, only it may go on. */
  let owner: Socket | undefined

  async function run() {
    if (running) return
    running = true
    try {
      for (;;) {
        const next = db.isInTransaction() ? queue.findIndex((b) => b.socket === owner) : 0
        if (next < 0 || queue.length === 0) break
        const batch = queue.splice(next, 1)[0]!
        owner = batch.socket
        const reply = await db.execProtocolRaw(batch.messages)
        if (!batch.socket.destroyed) batch.socket.write(reply)
      }
    } finally {
      running = false
    }
  }

  const server = createServer((socket) => {
    let buffer = Buffer.alloc(0)
    let started = false
    let pending: Buffer[] = []
    const send = (messages: Buffer) => {
      queue.push({ socket, messages: new Uint8Array(messages) })
      void run()
    }

    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk])
      for (;;) {
        if (!started) {
          // The startup message and its SSL request have no type byte.
          if (buffer.length < 8) return
          const length = buffer.readInt32BE(0)
          if (buffer.length < length) return
          const code = buffer.readInt32BE(4)
          const message = buffer.subarray(0, length)
          buffer = buffer.subarray(length)
          if (code === SSL_REQUEST || code === GSSENC_REQUEST) socket.write('N')
          else {
            started = true
            send(message)
          }
          continue
        }
        if (buffer.length < 5) return
        const length = 1 + buffer.readInt32BE(1)
        if (buffer.length < length) return
        const type = String.fromCharCode(buffer[0]!)
        const message = buffer.subarray(0, length)
        buffer = buffer.subarray(length)
        if (type === 'X') {
          socket.end()
          return
        }
        pending.push(message)
        // A simple query, a Sync, a Flush or a password is a unit the client waits on.
        if ('QSHp'.includes(type)) {
          send(Buffer.concat(pending))
          pending = []
        }
      }
    })
    socket.on('close', () => {
      queue.splice(0, queue.length, ...queue.filter((batch) => batch.socket !== socket))
      if (owner === socket && db.isInTransaction()) {
        void db.exec('rollback').then(run)
      }
    })
    socket.on('error', () => socket.destroy())
  })

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('PGlite is not listening on a port')
  return {
    url: `postgres://postgres@127.0.0.1:${address.port}/postgres`,
    stop: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}
