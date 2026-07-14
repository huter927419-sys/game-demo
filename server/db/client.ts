import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { seedCatalog } from './seed.js'

let db: Database.Database | null = null

function resolveDbPath(): string {
  const fromEnv = process.env.SQLITE_PATH?.trim()
  if (fromEnv) return path.resolve(fromEnv)
  return path.resolve(process.cwd(), 'data', 'immortal-arms.sqlite')
}

function runMigrations(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `)

  const row = database
    .prepare('SELECT MAX(version) AS version FROM schema_migrations')
    .get() as { version: number | null }

  let version = row.version ?? 0

  if (version < 1) {
    const schemaPath = path.join(import.meta.dirname, 'schema.sql')
    database.exec(fs.readFileSync(schemaPath, 'utf8'))
    database.prepare('INSERT INTO schema_migrations (version) VALUES (1)').run()
    seedCatalog(database)
    version = 1
  }

  if (version < 2) {
    const cols = database.prepare('PRAGMA table_info(player_weapons)').all() as Array<{
      name: string
    }>
    if (!cols.some((c) => c.name === 'usage')) {
      database.exec(
        'ALTER TABLE player_weapons ADD COLUMN usage INTEGER NOT NULL DEFAULT 0',
      )
    }
    database.prepare('INSERT INTO schema_migrations (version) VALUES (2)').run()
    version = 2
  }

  if (version < 3) {
    database.exec(`
      CREATE TABLE IF NOT EXISTS player_manuals (
        player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        manual_id TEXT NOT NULL,
        quality TEXT NOT NULL,
        insight INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (player_id, manual_id)
      );
      CREATE INDEX IF NOT EXISTS idx_player_manuals_player ON player_manuals(player_id);
    `)
    const statsCols = database.prepare('PRAGMA table_info(player_stats)').all() as Array<{
      name: string
    }>
    if (!statsCols.some((c) => c.name === 'active_manuals_json')) {
      database.exec(
        "ALTER TABLE player_stats ADD COLUMN active_manuals_json TEXT NOT NULL DEFAULT '{}'",
      )
    }
    database.prepare('INSERT INTO schema_migrations (version) VALUES (3)').run()
    version = 3
  }

  if (version < 4) {
    const cols = database.prepare('PRAGMA table_info(players)').all() as Array<{ name: string }>
    if (!cols.some((c) => c.name === 'email')) {
      database.exec('ALTER TABLE players ADD COLUMN email TEXT')
    }
    database.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_players_email
      ON players(email) WHERE email IS NOT NULL AND email != ''
    `)
    database.prepare('INSERT INTO schema_migrations (version) VALUES (4)').run()
  }
}

export function getDb(): Database.Database {
  if (db) return db

  const dbPath = resolveDbPath()
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })

  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  runMigrations(db)

  const catalogCount = db
    .prepare('SELECT COUNT(*) AS count FROM generals')
    .get() as { count: number }
  if (catalogCount.count === 0) {
    seedCatalog(db)
  }

  return db
}

export function closeDb(): void {
  if (db) {
    db.close()
    db = null
  }
}
