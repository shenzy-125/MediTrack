import { Router } from 'express'
import { pool } from '../db.js'

const router = Router()

router.get('/', async (req, res) => {
  const query = req.query.q?.trim()
  const location = req.query.location?.trim() || null

  if (!query || query.length > 120) {
    return res.status(400).json({ error: 'Provide a medicine search term (up to 120 characters).' })
  }

  const { rows } = await pool.query(
    `SELECT m.medicine_id, m.name AS medicine_name, m.manufacturer, m.category,
            p.pharmacy_id, p.name AS pharmacy_name, p.address, p.location, p.contact,
            i.quantity, i.price, i.updated_at
       FROM medicines m
       JOIN inventory i ON i.medicine_id = m.medicine_id
       JOIN pharmacies p ON p.pharmacy_id = i.pharmacy_id
      WHERE i.quantity > 0
        AND (m.name ILIKE $1 OR COALESCE(m.manufacturer, '') ILIKE $1 OR m.category ILIKE $1)
        AND ($2::text IS NULL OR p.location ILIKE $2)
      ORDER BY p.location, p.name
      LIMIT 100`,
    [`%${query}%`, location ? `%${location}%` : null],
  )

  res.json({ results: rows })
})

export default router
