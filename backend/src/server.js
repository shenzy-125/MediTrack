import 'dotenv/config'
import app from './app.js'
import { pool } from './db.js'

const port = Number(process.env.PORT) || 3002
const host = process.env.HOST || '::1'
const server = app.listen(port, host, () => {
  const displayHost = host.includes(':') ? `[${host}]` : host
  console.log(`MediTrack API listening on http://${displayHost}:${port}`)
})

function shutdown() {
  server.close(async () => {
    await pool.end()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
