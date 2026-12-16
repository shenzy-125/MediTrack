import { Router } from 'express'
import { pool } from '../db.js'

const router = Router()

router.post('/', async (req, res) => {
  const { userId, pharmacyId, medicineId, message } = req.body ?? {}
  const note = typeof message === 'string' ? message.trim() : ''

  if (!Number.isSafeInteger(Number(userId)) || Number(userId) < 1 ||
      !Number.isSafeInteger(Number(pharmacyId)) || Number(pharmacyId) < 1 ||
      !Number.isSafeInteger(Number(medicineId)) || Number(medicineId) < 1 ||
      !note || note.length > 2000) {
    return res.status(400).json({ error: 'Provide valid userId, pharmacyId, medicineId, and a message (up to 2000 characters).' })
  }

  const { rows } = await pool.query(
    `INSERT INTO enquiries (user_id, pharmacy_id, medicine_id, message)
     VALUES ($1, $2, $3, $4)
     RETURNING enquiry_id, status, created_at`,
    [Number(userId), Number(pharmacyId), Number(medicineId), note],
  )

  res.status(201).json({ enquiry: rows[0] })
})

export default router
