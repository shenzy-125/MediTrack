import { Router } from 'express'
import { pool } from '../db.js'

const router = Router()

router.get('/', async (req, res) => {
  const location = req.query.location?.trim() || null
  const { rows } = await pool.query(
    `SELECT pharmacy_id, owner_id, name, address, location, contact
       FROM pharmacies
      WHERE $1::text IS NULL OR location ILIKE $1
      ORDER BY location, name
      LIMIT 100`,
    [location ? `%${location}%` : null],
  )

  res.json({ pharmacies: rows })
})

router.get('/:pharmacyId/inventory', async (req, res) => {
  const pharmacyId = Number(req.params.pharmacyId)
  if (!Number.isSafeInteger(pharmacyId) || pharmacyId < 1) {
    return res.status(400).json({ error: 'Invalid pharmacy ID.' })
  }

  const { rows } = await pool.query(
    `SELECT i.inventory_id, m.medicine_id, m.name AS medicine_name,
            m.manufacturer, m.category, i.quantity, i.price, i.updated_at
       FROM inventory i
       JOIN medicines m ON m.medicine_id = i.medicine_id
      WHERE i.pharmacy_id = $1
      ORDER BY m.name`,
    [pharmacyId],
  )

  res.json({ inventory: rows })
})

router.put('/:pharmacyId/inventory', async (req, res) => {
  const pharmacyId = Number(req.params.pharmacyId)
  const { items } = req.body ?? {}

  if (!Number.isSafeInteger(pharmacyId) || pharmacyId < 1) {
    return res.status(400).json({ error: 'Invalid pharmacy ID.' })
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    return res.status(400).json({ error: 'Provide between 1 and 100 inventory items.' })
  }
  if (items.some((item) =>
    !Number.isSafeInteger(Number(item.medicineId)) || Number(item.medicineId) < 1 ||
    !Number.isInteger(item.quantity) || item.quantity < 0 ||
    typeof item.price !== 'number' || !Number.isFinite(item.price) || item.price < 0
  )) {
    return res.status(400).json({ error: 'Each item needs a valid medicineId, non-negative integer quantity, and non-negative price.' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const pharmacy = await client.query('SELECT pharmacy_id FROM pharmacies WHERE pharmacy_id = $1', [pharmacyId])
    if (pharmacy.rowCount === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Pharmacy not found.' })
    }

    for (const item of items) {
      await client.query(
        `INSERT INTO inventory (pharmacy_id, medicine_id, quantity, price, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (pharmacy_id, medicine_id) DO UPDATE
         SET quantity = EXCLUDED.quantity, price = EXCLUDED.price, updated_at = NOW()`,
        [pharmacyId, Number(item.medicineId), item.quantity, Number(item.price)],
      )
    }

    await client.query('COMMIT')
    res.json({ updated: items.length })
  } catch (error) {
    await client.query('ROLLBACK')
    if (error.code === '23503') {
      return res.status(400).json({ error: 'One or more medicine IDs do not exist.' })
    }
    throw error
  } finally {
    client.release()
  }
})

export default router
