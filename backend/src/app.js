import cors from 'cors'
import express from 'express'
import { pool } from './db.js'
import enquiriesRouter from './routes/enquiries.js'
import medicinesRouter from './routes/medicines.js'
import pharmaciesRouter from './routes/pharmacies.js'
import reservationsRouter from './routes/reservations.js'
import authRouter from './routes/auth.js'
import adminRouter from './routes/admin.js'
import reportsRouter from './routes/reports.js'
import assistantRouter from './routes/assistant.js'

const app = express()

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '32kb' }))

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1')
  res.json({ status: 'ok', database: 'connected' })
})

app.use('/api/auth', authRouter)
app.use('/api/assistant', assistantRouter)
app.use('/api/admin', adminRouter)
app.use('/api/medicines', medicinesRouter)
app.use('/api/pharmacies', pharmaciesRouter)
app.use('/api/enquiries', enquiriesRouter)
app.use('/api/reservations', reservationsRouter)
app.use('/api/reports', reportsRouter)

app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` })
})

app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ error: 'Internal server error.' })
})

export default app
