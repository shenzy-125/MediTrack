import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth, requireRole } from '../authTokens.js'

const router = Router()
router.use(requireAuth, requireRole('admin'))

router.get('/analytics', async (_req, res) => {
  const [totals, pharmacies, inventory, activity] = await Promise.all([
    pool.query(
      `SELECT (SELECT COUNT(*) FROM users) AS users,
              (SELECT COUNT(*) FROM pharmacies) AS pharmacies,
              (SELECT COUNT(*) FROM medicines) AS medicines,
              (SELECT COUNT(*) FROM enquiries) AS enquiries,
              (SELECT COUNT(*) FROM reservations) AS reservations,
              (SELECT COUNT(*) FROM listing_reports) AS reports`,
    ),
    pool.query(`SELECT verification_status, COUNT(*)::int AS count FROM pharmacies GROUP BY verification_status`),
    pool.query(
      `SELECT COUNT(*) FILTER (WHERE quantity > 0)::int AS available_listings,
              COUNT(*) FILTER (WHERE quantity = 0)::int AS unavailable_listings,
              COALESCE(SUM(quantity), 0)::int AS units_in_stock
         FROM inventory`,
    ),
    pool.query(
      `SELECT date_trunc('day', created_at)::date AS day, COUNT(*)::int AS count
         FROM reservations
        WHERE created_at >= NOW() - INTERVAL '14 days'
        GROUP BY day ORDER BY day`,
    ),
  ])
  res.json({
    totals: totals.rows[0],
    pharmaciesByStatus: pharmacies.rows,
    inventory: inventory.rows[0],
    reservationsByDay: activity.rows,
  })
})

router.get('/reservations', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT r.reservation_id, r.status, r.quantity, r.created_at,
            u.name AS customer_name, u.email AS customer_email,
            p.name AS pharmacy_name, p.location,
            m.name AS medicine_name
       FROM reservations r
       JOIN users u ON u.user_id=r.user_id
       JOIN pharmacies p ON p.pharmacy_id=r.pharmacy_id
       JOIN medicines m ON m.medicine_id=r.medicine_id
      ORDER BY r.created_at DESC LIMIT 200`,
  )
  res.json({ reservations: rows })
})

router.get('/customers', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT u.user_id, u.name, u.email, u.created_at,
            COUNT(DISTINCT e.enquiry_id)::int AS enquiries,
            COUNT(DISTINCT r.reservation_id)::int AS reservations
       FROM users u
       LEFT JOIN enquiries e ON e.user_id=u.user_id
       LEFT JOIN reservations r ON r.user_id=u.user_id
      WHERE u.role='customer'
      GROUP BY u.user_id ORDER BY u.created_at DESC LIMIT 200`,
  )
  res.json({ customers: rows })
})

router.get('/reports', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT r.report_id, r.description, r.status, r.created_at, r.updated_at,
            u.name AS customer_name, u.email AS customer_email,
            p.pharmacy_id, p.name AS pharmacy_name,
            m.medicine_id, m.name AS medicine_name
       FROM listing_reports r
       JOIN users u ON u.user_id=r.user_id
       JOIN pharmacies p ON p.pharmacy_id=r.pharmacy_id
       JOIN medicines m ON m.medicine_id=r.medicine_id
      ORDER BY CASE WHEN r.status='open' THEN 0 ELSE 1 END, r.created_at DESC
      LIMIT 200`,
  )
  res.json({ reports: rows })
})

router.patch('/reports/:reportId', async (req, res) => {
  const reportId = Number(req.params.reportId)
  const status = req.body?.status
  if (!Number.isSafeInteger(reportId) || reportId < 1 || !['reviewed', 'resolved', 'dismissed'].includes(status)) {
    return res.status(400).json({ error: 'Provide a valid report ID and status.' })
  }
  const { rows } = await pool.query(
    `UPDATE listing_reports SET status=$2, updated_at=NOW()
      WHERE report_id=$1 RETURNING report_id, status`,
    [reportId, status],
  )
  if (!rows.length) return res.status(404).json({ error: 'Report not found.' })
  res.json({ report: rows[0] })
})

export default router
