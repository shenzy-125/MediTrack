import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { pool } from './db.js'

try {
  const schemaUrl = new URL('../db/schema.sql', import.meta.url)
  const schema = await readFile(fileURLToPath(schemaUrl), 'utf8')
  await pool.query(schema)
  const seedUrl = new URL('../db/seed.sql', import.meta.url)
  const seed = await readFile(fileURLToPath(seedUrl), 'utf8')
  await pool.query(seed)
  console.log('Database schema and demo data are ready.')
} catch (error) {
  console.error('Could not set up the database:', error.message)
  process.exitCode = 1
} finally {
  await pool.end()
}
