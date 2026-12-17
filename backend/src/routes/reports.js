import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth, requireRole } from '../authTokens.js'

const router = Router()

router.post('/', requireAuth, requireRole('customer'), async (req, res) => {
  const { pharmacyId, medicineId, description = 'Please verify this availability listing.' } = req.body ?? {}
  const note = typeof description === 'string' ? description.trim() : ''
  if (!Number.isSafeInteger(Number(pharmacyId)) || Number(pharmacyId) < 1 ||
      !Number.isSafeInteger(Number(medicineId)) || Number(medicineId) < 1 || !note || note.length > 1000) {
    return res.status(400).json({ error: 'Provide valid pharmacyId, medicineId, and a short report description.' })
  }
  const { rows } = await pool.query(
    `INSERT INTO listing_reports (user_id, pharmacy_id, medicine_id, description)
     VALUES ($1, $2, $3, $4)
     RETURNING report_id, status, created_at`,
    [req.auth.userId, Number(pharmacyId), Number(medicineId), note],
  )
  res.status(201).json({ report: rows[0] })
})

export default router
