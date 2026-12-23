import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureDatabase } from '../db.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const sqlPath = path.join(__dirname, '001_initial_schema.sql')

if (fs.existsSync(sqlPath)) {
  const sql = fs.readFileSync(sqlPath, 'utf-8')
  console.log(`[CineTeste Migrate] Schema SQL verificado (${sql.length} bytes).`)
}

const db = ensureDatabase()
console.log(
  `[CineTeste Migrate] Banco pronto · ${db.users.length} usuários · ${db.cinemas.length} cinemas · ${db.rooms.length} salas.`,
)
