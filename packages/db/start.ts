import { connect } from 'node:net'

// In the dev container, Postgres is a service of its own (.devcontainer/compose.yaml), already running.
const url = new URL(Bun.env.DATABASE_URL ?? 'postgres://localhost:5432')
const running = await new Promise<boolean>((resolve) => {
  const socket = connect(Number(url.port || 5432), url.hostname)
  socket.once('connect', () => {
    socket.end()
    resolve(true)
  })
  socket.once('error', () => resolve(false))
})

if (!running) {
  const compose = Bun.spawn(['docker', 'compose', 'up', '-d', '--wait'], {
    cwd: import.meta.dir,
    stdio: ['inherit', 'inherit', 'inherit'],
  })
  process.exit(await compose.exited)
}
