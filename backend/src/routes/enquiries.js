import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth, requireRole } from '../authTokens.js'

const router = Router()
const ownerOnly = [requireAuth, requireRole('pharmacy_owner')]
const customerOnly = [requireAuth, requireRole('customer')]

router.get('/', ...ownerOnly, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT e.enquiry_id, e.status, e.message, e.created_at,
            u.name AS customer_name, u.email AS customer_email,
            m.medicine_id, m.name AS medicine_name, p.pharmacy_id, p.name AS pharmacy_name
       FROM enquiries e
       JOIN pharmacies p ON p.pharmacy_id=e.pharmacy_id
       JOIN users u ON u.user_id=e.user_id
       JOIN medicines m ON m.medicine_id=e.medicine_id
      WHERE p.owner_id=$1 ORDER BY e.created_at DESC LIMIT 200`,
    [req.auth.userId],
  )
  res.json({ enquiries: rows })
})

router.patch('/:enquiryId', ...ownerOnly, async (req, res) => {
  const enquiryId = Number(req.params.enquiryId)
  const status = req.body?.status
  if (!Number.isSafeInteger(enquiryId) || enquiryId < 1 || !['new', 'responded', 'closed'].includes(status)) {
    return res.status(400).json({ error: 'Provide a valid enquiry ID and status.' })
  }
  const { rows } = await pool.query(
    `UPDATE enquiries e SET status=$3
      FROM pharmacies p
     WHERE e.enquiry_id=$1 AND p.pharmacy_id=e.pharmacy_id AND p.owner_id=$2
     RETURNING e.enquiry_id, e.status`,
    [enquiryId, req.auth.userId, status],
  )
  if (!rows.length) return res.status(404).json({ error: 'Enquiry not found for this owner account.' })
  res.json({ enquiry: rows[0] })
})

router.post('/', ...customerOnly, async (req, res) => {
  const { pharmacyId, medicineId, message } = req.body ?? {}
  const note = typeof message === 'string' ? message.trim() : ''

  if (!Number.isSafeInteger(Number(pharmacyId)) || Number(pharmacyId) < 1 ||
      !Number.isSafeInteger(Number(medicineId)) || Number(medicineId) < 1 ||
      !note || note.length > 2000) {
    return res.status(400).json({ error: 'Provide valid pharmacyId, medicineId, and a message (up to 2000 characters).' })
  }

  const { rows } = await pool.query(
    `INSERT INTO enquiries (user_id, pharmacy_id, medicine_id, message)
     VALUES ($1, $2, $3, $4)
     RETURNING enquiry_id, status, created_at`,
    [req.auth.userId, Number(pharmacyId), Number(medicineId), note],
  )

  res.status(201).json({ enquiry: rows[0] })
})

export default router
