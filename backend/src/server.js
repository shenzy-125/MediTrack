import 'dotenv/config'
import app from './app.js'
import { pool } from './db.js'

const port = Number(process.env.PORT) || 3001
const host = process.env.HOST || 'localhost'
const server = app.listen(port, host, () => {
  console.log(`MediTrack API listening on http://${host}:${port}`)
})

function shutdown() {
  server.close(async () => {
    await pool.end()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
