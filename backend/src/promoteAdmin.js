import 'dotenv/config'
import { pool } from './db.js'

const email = process.argv[2]?.trim().toLowerCase()
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:promote -- account@example.com')
  process.exitCode = 1
} else {
  try {
    const { rowCount } = await pool.query('UPDATE users SET role=\'admin\' WHERE email=$1', [email])
    if (!rowCount) {
      console.error(`No account found for ${email}. Create that account in MediTrack first.`)
      process.exitCode = 1
    } else {
      console.log(`Promoted ${email} to admin.`)
    }
  } catch (error) {
    console.error('Could not promote account:', error.message)
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}
