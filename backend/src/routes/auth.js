import { Router } from 'express'
import { promisify } from 'node:util'
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHmac } from 'node:crypto'
import { pool } from '../db.js'

const router = Router()
const scrypt = promisify(scryptCallback)
const TOKEN_SECRET = process.env.AUTH_SECRET || randomBytes(32).toString('hex')

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derivedKey = await scrypt(password, salt, 64)
  return `scrypt$${salt}$${derivedKey.toString('hex')}`
}

async function verifyPassword(password, storedHash) {
  const [algorithm, salt, keyHex] = storedHash.split('$')
  if (algorithm !== 'scrypt' || !salt || !keyHex) return false
  const expected = Buffer.from(keyHex, 'hex')
  const actual = await scrypt(password, salt, expected.length)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function createToken(user) {
  const payload = Buffer.from(JSON.stringify({
    sub: String(user.user_id),
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 8,
  })).toString('base64url')
  const signature = createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

function respondWithUser(res, user, status = 200) {
  res.status(status).json({
    token: createToken(user),
    user: { userId: user.user_id, name: user.name, email: user.email, role: user.role },
  })
}

router.post('/register', async (req, res) => {
  const { name, email, password, role = 'customer' } = req.body ?? {}
  const cleanName = typeof name === 'string' ? name.trim() : ''
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''

  if (!cleanName || cleanName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128 ||
      !['customer', 'pharmacy_owner'].includes(role)) {
    return res.status(400).json({ error: 'Provide a name, valid email, password (8–128 characters), and valid account type.' })
  }

  try {
    const passwordHash = await hashPassword(password)
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING user_id, name, email, role`,
      [cleanName, cleanEmail, passwordHash, role],
    )
    return respondWithUser(res, rows[0], 201)
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'An account with that email already exists.' })
    throw error
  }
})

router.post('/login', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!email || !password) return res.status(400).json({ error: 'Enter your email and password.' })

  const { rows } = await pool.query(
    'SELECT user_id, name, email, role, password_hash FROM users WHERE email = $1',
    [email],
  )
  const user = rows[0]
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return res.status(401).json({ error: 'Email or password is incorrect.' })
  }
  return respondWithUser(res, user)
})

export default router
