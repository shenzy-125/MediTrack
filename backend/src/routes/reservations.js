import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../authTokens.js'

const router = Router()

router.post('/', requireAuth, async (req, res) => {
  const { pharmacyId, medicineId, quantity = 1 } = req.body ?? {}
  if (![pharmacyId, medicineId].every((id) => Number.isSafeInteger(Number(id)) && Number(id) > 0) ||
      !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    return res.status(400).json({ error: 'Provide valid pharmacyId, medicineId, and quantity (1–100).' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const stockResult = await client.query(
      `SELECT inventory_id, quantity
         FROM inventory
        WHERE pharmacy_id = $1 AND medicine_id = $2
        FOR UPDATE`,
      [Number(pharmacyId), Number(medicineId)],
    )
    if (stockResult.rowCount === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'This medicine is not listed by the selected pharmacy.' })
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
