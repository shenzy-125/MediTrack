import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth, requireRole } from '../authTokens.js'

const router = Router()
const ownerOnly = [requireAuth, requireRole('pharmacy_owner')]
const adminOnly = [requireAuth, requireRole('admin')]

router.get('/mine', ...ownerOnly, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT pharmacy_id, name, address, location, contact, verification_status, created_at
       FROM pharmacies WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [req.auth.userId],
  )
  res.json({ pharmacy: rows[0] ?? null })
})

router.get('/mine/inventory', ...ownerOnly, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT i.inventory_id, m.medicine_id, m.name AS medicine_name, m.manufacturer,
            m.category, i.quantity, i.price, i.updated_at
       FROM pharmacies p
       JOIN inventory i ON i.pharmacy_id=p.pharmacy_id
       JOIN medicines m ON m.medicine_id=i.medicine_id
      WHERE p.owner_id=$1 ORDER BY m.name`,
    [req.auth.userId],
  )
  res.json({ inventory: rows })
})

router.post('/', ...ownerOnly, async (req, res) => {
  const { name, address, location, contact } = req.body ?? {}
  const fields = [name, address, location, contact].map((value) => typeof value === 'string' ? value.trim() : '')
  if (fields.some((value) => !value || value.length > 250)) {
    return res.status(400).json({ error: 'Provide a pharmacy name, address, location, and contact (up to 250 characters each).' })
  }
  const existing = await pool.query('SELECT pharmacy_id FROM pharmacies WHERE owner_id = $1 LIMIT 1', [req.auth.userId])
  if (existing.rowCount) return res.status(409).json({ error: 'Your account already has a pharmacy profile.' })
  const { rows } = await pool.query(
    `INSERT INTO pharmacies (owner_id, name, address, location, contact, verification_status)
     VALUES ($1, $2, $3, $4, $5, 'pending')
     RETURNING pharmacy_id, name, address, location, contact, verification_status`,
    [req.auth.userId, ...fields],
  )
  res.status(201).json({ pharmacy: rows[0] })
})

router.patch('/mine', ...ownerOnly, async (req, res) => {
  const { name, address, location, contact } = req.body ?? {}
  const fields = [name, address, location, contact].map((value) => typeof value === 'string' ? value.trim() : '')
  if (fields.some((value) => !value || value.length > 250)) {
    return res.status(400).json({ error: 'Provide a pharmacy name, address, location, and contact (up to 250 characters each).' })
  }
  const { rows } = await pool.query(
    `UPDATE pharmacies SET name=$2, address=$3, location=$4, contact=$5,
            verification_status='pending'
      WHERE owner_id=$1
      RETURNING pharmacy_id, name, address, location, contact, verification_status`,
    [req.auth.userId, ...fields],
  )
  if (!rows.length) return res.status(404).json({ error: 'Create your pharmacy profile first.' })
  res.json({ pharmacy: rows[0] })
})

router.get('/admin/pending', ...adminOnly, async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT p.pharmacy_id, p.name, p.address, p.location, p.contact, p.verification_status,
            p.created_at, u.name AS owner_name, u.email AS owner_email
       FROM pharmacies p JOIN users u ON u.user_id=p.owner_id
      WHERE p.verification_status='pending' ORDER BY p.created_at ASC`,
  )
  res.json({ pharmacies: rows })
})

router.patch('/admin/:pharmacyId/verification', ...adminOnly, async (req, res) => {
  const pharmacyId = Number(req.params.pharmacyId)
  const status = req.body?.status
  if (!Number.isSafeInteger(pharmacyId) || pharmacyId < 1 || !['verified', 'rejected', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Provide a valid pharmacy ID and status (verified, rejected, or pending).' })
  }
  const { rows } = await pool.query(
    `UPDATE pharmacies SET verification_status=$2 WHERE pharmacy_id=$1
     RETURNING pharmacy_id, name, verification_status`,
    [pharmacyId, status],
  )
  if (!rows.length) return res.status(404).json({ error: 'Pharmacy not found.' })
  res.json({ pharmacy: rows[0] })
})

router.get('/', async (req, res) => {
  const location = req.query.location?.trim() || null
  const { rows } = await pool.query(
    `SELECT pharmacy_id, owner_id, name, address, location, contact
       FROM pharmacies
      WHERE verification_status='verified'
        AND ($1::text IS NULL OR location ILIKE $1)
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
       JOIN pharmacies p ON p.pharmacy_id = i.pharmacy_id
      WHERE i.pharmacy_id = $1 AND p.verification_status='verified'
      ORDER BY m.name`,
    [pharmacyId],
  )

  res.json({ inventory: rows })
})

router.put('/:pharmacyId/inventory', ...ownerOnly, async (req, res) => {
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
    const pharmacy = await client.query('SELECT pharmacy_id FROM pharmacies WHERE pharmacy_id = $1 AND owner_id = $2', [pharmacyId, req.auth.userId])
    if (pharmacy.rowCount === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Pharmacy not found for this owner account.' })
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
