import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth, requireRole } from '../authTokens.js'

const router = Router()
const medicineManager = [requireAuth, requireRole('pharmacy_owner', 'admin')]

router.get('/catalog', async (_req, res) => {
  const { rows } = await pool.query(
    'SELECT medicine_id, name, manufacturer, category FROM medicines ORDER BY name LIMIT 500',
  )
  res.json({ medicines: rows })
})

router.post('/', ...medicineManager, async (req, res) => {
  const { name, manufacturer = '', category } = req.body ?? {}
  const cleanName = typeof name === 'string' ? name.trim() : ''
  const cleanManufacturer = typeof manufacturer === 'string' ? manufacturer.trim() : ''
  const cleanCategory = typeof category === 'string' ? category.trim() : ''
  if (!cleanName || cleanName.length > 160 || cleanManufacturer.length > 160 || !cleanCategory || cleanCategory.length > 120) {
    return res.status(400).json({ error: 'Provide a medicine name and category; optional manufacturer is limited to 160 characters.' })
  }
  const existing = await pool.query(
    'SELECT medicine_id, name, manufacturer, category FROM medicines WHERE LOWER(name)=LOWER($1) LIMIT 1',
    [cleanName],
  )
  if (existing.rows.length) return res.json({ medicine: existing.rows[0], existing: true })
  const { rows } = await pool.query(
    `INSERT INTO medicines (name, manufacturer, category) VALUES ($1,$2,$3)
     RETURNING medicine_id, name, manufacturer, category`,
    [cleanName, cleanManufacturer || null, cleanCategory],
  )
  res.status(201).json({ medicine: rows[0] })
})

router.get('/', async (req, res) => {
  const query = req.query.q?.trim()
  const location = req.query.location?.trim() || null
  const sort = ['price_asc', 'price_desc'].includes(req.query.sort) ? req.query.sort : 'location'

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
        AND p.verification_status = 'verified'
        AND (m.name ILIKE $1 OR COALESCE(m.manufacturer, '') ILIKE $1 OR m.category ILIKE $1)
        AND ($2::text IS NULL OR p.location ILIKE $2)
      ORDER BY CASE WHEN $3 = 'price_asc' THEN i.price END ASC NULLS LAST,
               CASE WHEN $3 = 'price_desc' THEN i.price END DESC NULLS LAST,
               p.location, p.name
      LIMIT 100`,
    [`%${query}%`, location ? `%${location}%` : null, sort],
  )

  res.json({ results: rows })
})

export default router
