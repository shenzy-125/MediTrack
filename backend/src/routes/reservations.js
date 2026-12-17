import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth, requireRole } from '../authTokens.js'

const router = Router()
const ownerOnly = [requireAuth, requireRole('pharmacy_owner')]
const customerOnly = [requireAuth, requireRole('customer')]

router.get('/owner', ...ownerOnly, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.reservation_id, r.status, r.quantity, r.created_at,
            u.name AS customer_name, u.email AS customer_email,
            m.medicine_id, m.name AS medicine_name, p.pharmacy_id
       FROM reservations r
       JOIN pharmacies p ON p.pharmacy_id=r.pharmacy_id
       JOIN users u ON u.user_id=r.user_id
       JOIN medicines m ON m.medicine_id=r.medicine_id
      WHERE p.owner_id=$1 ORDER BY r.created_at DESC LIMIT 200`,
    [req.auth.userId],
  )
  res.json({ reservations: rows })
})

router.patch('/:reservationId', ...ownerOnly, async (req, res) => {
  const reservationId = Number(req.params.reservationId)
  const status = req.body?.status
  if (!Number.isSafeInteger(reservationId) || reservationId < 1 || !['confirmed', 'cancelled', 'fulfilled'].includes(status)) {
    return res.status(400).json({ error: 'Provide a valid reservation ID and status.' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const current = await client.query(
      `SELECT r.reservation_id, r.status, r.quantity, r.pharmacy_id, r.medicine_id
         FROM reservations r JOIN pharmacies p ON p.pharmacy_id=r.pharmacy_id
        WHERE r.reservation_id=$1 AND p.owner_id=$2 FOR UPDATE OF r`,
      [reservationId, req.auth.userId],
    )
    if (!current.rowCount) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Reservation not found for this owner account.' })
    }
    const previous = current.rows[0]
    if (previous.status === 'cancelled' || previous.status === 'fulfilled') {
      await client.query('ROLLBACK')
      return res.status(409).json({ error: `This reservation is already ${previous.status}.` })
    }
    if (previous.status === 'pending' && status === 'fulfilled') {
      await client.query('ROLLBACK')
      return res.status(409).json({ error: 'Confirm the reservation before marking it fulfilled.' })
    }
    if (status === 'cancelled') {
      await client.query(
        `UPDATE inventory SET quantity=quantity+$1, updated_at=NOW()
          WHERE pharmacy_id=$2 AND medicine_id=$3`,
        [previous.quantity, previous.pharmacy_id, previous.medicine_id],
      )
    }
    const { rows } = await client.query(
      'UPDATE reservations SET status=$2 WHERE reservation_id=$1 RETURNING reservation_id, status',
      [reservationId, status],
    )
    await client.query('COMMIT')
    res.json({ reservation: rows[0] })
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
})

router.post('/', ...customerOnly, async (req, res) => {
  const { pharmacyId, medicineId, quantity = 1 } = req.body ?? {}
  if (![pharmacyId, medicineId].every((id) => Number.isSafeInteger(Number(id)) && Number(id) > 0) ||
      !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    return res.status(400).json({ error: 'Provide valid pharmacyId, medicineId, and quantity (1–100).' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const stockResult = await client.query(
      `SELECT i.inventory_id, i.quantity
         FROM inventory i
         JOIN pharmacies p ON p.pharmacy_id=i.pharmacy_id
        WHERE i.pharmacy_id = $1 AND i.medicine_id = $2
          AND p.verification_status = 'verified'
        FOR UPDATE OF i, p`,
      [Number(pharmacyId), Number(medicineId)],
    )
    if (stockResult.rowCount === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'This medicine is not available from a verified pharmacy.' })
    }
    if (stockResult.rows[0].quantity < quantity) {
      await client.query('ROLLBACK')
      return res.status(409).json({ error: 'There is not enough stock to reserve that quantity.' })
    }

    await client.query(
      'UPDATE inventory SET quantity = quantity - $1, updated_at = NOW() WHERE inventory_id = $2',
      [quantity, stockResult.rows[0].inventory_id],
    )
    const { rows } = await client.query(
      `INSERT INTO reservations (user_id, pharmacy_id, medicine_id, quantity)
       VALUES ($1, $2, $3, $4)
       RETURNING reservation_id, status, quantity, created_at`,
      [req.auth.userId, Number(pharmacyId), Number(medicineId), quantity],
    )
    await client.query('COMMIT')
    res.status(201).json({ reservation: rows[0] })
  } catch (error) {
    await client.query('ROLLBACK')
    if (error.code === '23503') {
      return res.status(400).json({ error: 'The pharmacy or medicine ID does not exist.' })
    }
    throw error
  } finally {
    client.release()
  }
})

export default router
