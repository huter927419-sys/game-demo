import crypto from 'node:crypto'
import { todayKey } from '../date.js'
import { getDb } from './client.js'

const BASE_STATS = {
  level: 1,
  hp: 1000,
  maxHp: 1000,
  atk: 100,
  def: 50,
  spi: 100,
  luck: 10,
  exp: 0,
  gold: 0,
}

export interface CatalogGeneral {
  id: string
  code: number
  name: string
  nativeWeapon: string
  multipliers: {
    atk: number
    hp: number
    def: number
    spi: number
  }
}

export interface CatalogWeapon {
  id: string
  code: number
  name: string
  type: string
  quality: string
  atk: number
}

export interface CatalogSkill {
  id: string
  weaponType: string
  name: string
  multiplier: number
  index: number
  canHeal: boolean
}

const FOUNDATION_MANUALS: Array<{ id: string; type: string }> = [
  { id: 'manual-blade-foundation', type: 'blade' },
  { id: 'manual-sword-foundation', type: 'sword' },
  { id: 'manual-spear-foundation', type: 'spear' },
  { id: 'manual-staff-foundation', type: 'staff' },
  { id: 'manual-fan-foundation', type: 'fan' },
]

const DEFAULT_MANUAL_INSIGHT = 200

export interface GameSavePayload {
  player: {
    level: number
    hp: number
    maxHp: number
    atk: number
    def: number
    spi: number
    luck: number
    exp: number
    gold: number
  }
  weapons: Array<{
    id: string
    code: number
    name: string
    type: string
    quality: string
    atk: number
    exp: number
    level: number
    usage: number
  }>
  activeWeaponId: string | null
  manuals: Array<{
    id: string
    quality: string
    insight: number
  }>
  activeManualIdByType: Partial<Record<string, string>>
  daily: {
    date: string
    fortune: string | null
    drawnWeaponId: string | null
    allyGeneralId: string | null
    battleDone: boolean
  }
}

export interface BattleRecordInput {
  sessionDate: string
  allyGeneralId: string
  enemyGeneralId: string
  playerWeaponId: string
  enemyWeaponId: string
  won: boolean
  expGain: number
  goldGain: number
  weaponExpGain: number
  totalRounds?: number
}

export function getCatalog() {
  const db = getDb()

  const generals = db
    .prepare(
      `SELECT id, code, name, native_weapon AS nativeWeapon,
              atk_mult AS atkMult, hp_mult AS hpMult, def_mult AS defMult, spi_mult AS spiMult
       FROM generals ORDER BY code`,
    )
    .all() as Array<{
    id: string
    code: number
    name: string
    nativeWeapon: string
    atkMult: number
    hpMult: number
    defMult: number
    spiMult: number
  }>

  const weapons = db
    .prepare(
      `SELECT id, code, name, type, quality, base_atk AS atk FROM weapon_catalog ORDER BY code`,
    )
    .all() as CatalogWeapon[]

  const skills = db
    .prepare(
      `SELECT id, weapon_type AS weaponType, name, multiplier, skill_index AS skillIndex, can_heal AS canHeal
       FROM skills ORDER BY weapon_type, skill_index`,
    )
    .all() as Array<{
    id: string
    weaponType: string
    name: string
    multiplier: number
    skillIndex: number
    canHeal: number
  }>

  return {
    generals: generals.map((g) => ({
      id: g.id,
      code: g.code,
      name: g.name,
      nativeWeapon: g.nativeWeapon,
      multipliers: {
        atk: g.atkMult,
        hp: g.hpMult,
        def: g.defMult,
        spi: g.spiMult,
      },
    })) satisfies CatalogGeneral[],
    weapons,
    skills: skills.map((s) => ({
      id: s.id,
      weaponType: s.weaponType,
      name: s.name,
      multiplier: s.multiplier,
      index: s.skillIndex,
      canHeal: s.canHeal === 1,
    })) satisfies CatalogSkill[],
  }
}

function defaultActiveManualsJson(): string {
  return JSON.stringify(
    Object.fromEntries(FOUNDATION_MANUALS.map((m) => [m.type, m.id])),
  )
}

function seedFoundationManuals(db: ReturnType<typeof getDb>, playerId: string): void {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO player_manuals (player_id, manual_id, quality, insight)
     VALUES (?, ?, 'complete', ?)`,
  )
  for (const manual of FOUNDATION_MANUALS) {
    insert.run(playerId, manual.id, DEFAULT_MANUAL_INSIGHT)
  }
  db.prepare(
    `UPDATE player_stats SET active_manuals_json = ? WHERE player_id = ?`,
  ).run(defaultActiveManualsJson(), playerId)
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function getPlayerEmail(playerId: string): string | null {
  const db = getDb()
  const row = db
    .prepare('SELECT email FROM players WHERE id = ?')
    .get(playerId) as { email: string | null } | undefined
  return row?.email ?? null
}

function createPlayerWithEmail(email: string): { playerId: string; save: GameSavePayload } {
  const db = getDb()
  const playerId = crypto.randomUUID()
  const date = todayKey()

  const tx = db.transaction(() => {
    db.prepare('INSERT INTO players (id, email) VALUES (?, ?)').run(playerId, email)
    db.prepare(
      `INSERT INTO player_stats
       (player_id, level, hp, max_hp, atk, def, spi, luck, exp, gold, active_manuals_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      playerId,
      BASE_STATS.level,
      BASE_STATS.hp,
      BASE_STATS.maxHp,
      BASE_STATS.atk,
      BASE_STATS.def,
      BASE_STATS.spi,
      BASE_STATS.luck,
      BASE_STATS.exp,
      BASE_STATS.gold,
      defaultActiveManualsJson(),
    )
    seedFoundationManuals(db, playerId)
    db.prepare(
      `INSERT INTO daily_sessions (player_id, session_date, battle_done)
       VALUES (?, ?, 0)`,
    ).run(playerId, date)
  })

  tx()
  return { playerId, save: getPlayerState(playerId) }
}

/** 按邮箱登录：已有则读档，没有则开新档 */
export function loginOrCreateByEmail(rawEmail: string): {
  playerId: string
  email: string
  save: GameSavePayload
  created: boolean
} {
  const email = normalizeEmail(rawEmail)
  if (!isValidEmail(email)) {
    throw new Error('请输入有效邮箱')
  }

  const db = getDb()
  const existing = db
    .prepare('SELECT id FROM players WHERE email = ?')
    .get(email) as { id: string } | undefined

  if (existing) {
    return {
      playerId: existing.id,
      email,
      save: getPlayerState(existing.id),
      created: false,
    }
  }

  const created = createPlayerWithEmail(email)
  return { playerId: created.playerId, email, save: created.save, created: true }
}

/** 旧匿名存档绑定邮箱（邮箱已被占用时失败） */
export function bindPlayerEmail(playerId: string, rawEmail: string): string {
  const email = normalizeEmail(rawEmail)
  if (!isValidEmail(email)) {
    throw new Error('请输入有效邮箱')
  }
  const db = getDb()
  const owner = db
    .prepare('SELECT id FROM players WHERE email = ?')
    .get(email) as { id: string } | undefined
  if (owner && owner.id !== playerId) {
    throw new Error('该邮箱已有仙缘，请直接登录')
  }
  db.prepare('UPDATE players SET email = ? WHERE id = ?').run(email, playerId)
  return email
}

/** @deprecated 仅供兼容；新流程请用 loginOrCreateByEmail */
export function createPlayer(): { playerId: string; save: GameSavePayload } {
  return createPlayerWithEmail(`guest-${crypto.randomUUID().slice(0, 8)}@local.dev`)
}

export function playerExists(playerId: string): boolean {
  const db = getDb()
  const row = db.prepare('SELECT 1 FROM players WHERE id = ?').get(playerId)
  return Boolean(row)
}

export function getPlayerState(playerId: string): GameSavePayload {
  const db = getDb()
  const date = todayKey()

  const statsRow = db
    .prepare(
      `SELECT level, hp, max_hp AS maxHp, atk, def, spi, luck, exp, gold,
              active_manuals_json AS activeManualsJson
       FROM player_stats WHERE player_id = ?`,
    )
    .get(playerId) as
    | (GameSavePayload['player'] & { activeManualsJson: string | null })
    | undefined

  if (!statsRow) {
    throw new Error('Player not found')
  }

  const { activeManualsJson, ...stats } = statsRow

  let manuals = db
    .prepare(
      `SELECT manual_id AS id, quality, insight FROM player_manuals WHERE player_id = ?`,
    )
    .all(playerId) as GameSavePayload['manuals']

  if (manuals.length === 0) {
    seedFoundationManuals(db, playerId)
    manuals = db
      .prepare(
        `SELECT manual_id AS id, quality, insight FROM player_manuals WHERE player_id = ?`,
      )
      .all(playerId) as GameSavePayload['manuals']
  }

  let activeManualIdByType: Partial<Record<string, string>> = {}
  try {
    activeManualIdByType = JSON.parse(activeManualsJson || '{}') as Partial<
      Record<string, string>
    >
  } catch {
    activeManualIdByType = {}
  }
  if (Object.keys(activeManualIdByType).length === 0) {
    activeManualIdByType = Object.fromEntries(
      FOUNDATION_MANUALS.map((m) => [m.type, m.id]),
    )
  }

  const weapons = db
    .prepare(
      `SELECT wc.id, wc.code, wc.name, wc.type, wc.quality, wc.base_atk AS atk,
              pw.exp, pw.level, pw.usage
       FROM player_weapons pw
       JOIN weapon_catalog wc ON wc.id = pw.weapon_id
       WHERE pw.player_id = ?
       ORDER BY pw.acquired_at`,
    )
    .all(playerId) as GameSavePayload['weapons']

  const active = db
    .prepare(
      `SELECT weapon_id FROM player_weapons WHERE player_id = ? AND is_active = 1 LIMIT 1`,
    )
    .get(playerId) as { weapon_id: string } | undefined

  let daily = db
    .prepare(
      `SELECT session_date AS date, fortune, drawn_weapon_id AS drawnWeaponId,
              ally_general_id AS allyGeneralId, battle_done AS battleDone
       FROM daily_sessions WHERE player_id = ? AND session_date = ?`,
    )
    .get(playerId, date) as {
    date: string
    fortune: string | null
    drawnWeaponId: string | null
    allyGeneralId: string | null
    battleDone: number
  } | undefined

  if (!daily) {
    db.prepare(
      `INSERT INTO daily_sessions (player_id, session_date, battle_done) VALUES (?, ?, 0)`,
    ).run(playerId, date)
    daily = {
      date,
      fortune: null,
      drawnWeaponId: null,
      allyGeneralId: null,
      battleDone: 0,
    }
  }

  return {
    player: stats,
    weapons,
    activeWeaponId: active?.weapon_id ?? null,
    manuals,
    activeManualIdByType,
    daily: {
      date: daily.date,
      fortune: daily.fortune,
      drawnWeaponId: daily.drawnWeaponId,
      allyGeneralId: daily.allyGeneralId,
      battleDone: daily.battleDone === 1,
    },
  }
}

export function savePlayerState(playerId: string, save: GameSavePayload): GameSavePayload {
  const db = getDb()
  const date = todayKey()

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE player_stats
       SET level = ?, hp = ?, max_hp = ?, atk = ?, def = ?, spi = ?, luck = ?, exp = ?, gold = ?,
           active_manuals_json = ?
       WHERE player_id = ?`,
    ).run(
      save.player.level,
      save.player.hp,
      save.player.maxHp,
      save.player.atk,
      save.player.def,
      save.player.spi,
      save.player.luck,
      save.player.exp,
      save.player.gold,
      JSON.stringify(save.activeManualIdByType ?? {}),
      playerId,
    )

    db.prepare('UPDATE player_weapons SET is_active = 0 WHERE player_id = ?').run(playerId)

    const upsertWeapon = db.prepare(`
      INSERT INTO player_weapons (player_id, weapon_id, exp, level, usage, is_active)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(player_id, weapon_id) DO UPDATE SET
        exp = excluded.exp,
        level = excluded.level,
        usage = excluded.usage,
        is_active = excluded.is_active
    `)

    for (const weapon of save.weapons) {
      upsertWeapon.run(
        playerId,
        weapon.id,
        weapon.exp,
        weapon.level,
        weapon.usage ?? 0,
        save.activeWeaponId === weapon.id ? 1 : 0,
      )
    }

    const upsertManual = db.prepare(`
      INSERT INTO player_manuals (player_id, manual_id, quality, insight)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(player_id, manual_id) DO UPDATE SET
        quality = excluded.quality,
        insight = excluded.insight
    `)
    for (const manual of save.manuals ?? []) {
      upsertManual.run(playerId, manual.id, manual.quality, manual.insight)
    }

    db.prepare(
      `INSERT INTO daily_sessions
       (player_id, session_date, fortune, drawn_weapon_id, ally_general_id, battle_done)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(player_id, session_date) DO UPDATE SET
         fortune = excluded.fortune,
         drawn_weapon_id = excluded.drawn_weapon_id,
         ally_general_id = excluded.ally_general_id,
         battle_done = excluded.battle_done`,
    ).run(
      playerId,
      save.daily.date || date,
      save.daily.fortune,
      save.daily.drawnWeaponId,
      save.daily.allyGeneralId,
      save.daily.battleDone ? 1 : 0,
    )
  })

  tx()
  return getPlayerState(playerId)
}

export function resetPlayer(playerId: string): GameSavePayload {
  const db = getDb()
  const date = todayKey()

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM battle_records WHERE player_id = ?').run(playerId)
    db.prepare('DELETE FROM player_weapons WHERE player_id = ?').run(playerId)
    db.prepare('DELETE FROM player_manuals WHERE player_id = ?').run(playerId)
    db.prepare('DELETE FROM daily_sessions WHERE player_id = ?').run(playerId)

    db.prepare(
      `UPDATE player_stats
       SET level = ?, hp = ?, max_hp = ?, atk = ?, def = ?, spi = ?, luck = ?, exp = ?, gold = ?,
           active_manuals_json = ?
       WHERE player_id = ?`,
    ).run(
      BASE_STATS.level,
      BASE_STATS.hp,
      BASE_STATS.maxHp,
      BASE_STATS.atk,
      BASE_STATS.def,
      BASE_STATS.spi,
      BASE_STATS.luck,
      BASE_STATS.exp,
      BASE_STATS.gold,
      defaultActiveManualsJson(),
      playerId,
    )
    seedFoundationManuals(db, playerId)

    db.prepare(
      `INSERT INTO daily_sessions (player_id, session_date, battle_done) VALUES (?, ?, 0)`,
    ).run(playerId, date)
  })

  tx()
  return getPlayerState(playerId)
}

export function recordBattle(playerId: string, input: BattleRecordInput): void {
  const db = getDb()
  db.prepare(
    `INSERT INTO battle_records
     (player_id, session_date, ally_general_id, enemy_general_id,
      player_weapon_id, enemy_weapon_id, won, exp_gain, gold_gain, weapon_exp_gain, total_rounds)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    playerId,
    input.sessionDate,
    input.allyGeneralId,
    input.enemyGeneralId,
    input.playerWeaponId,
    input.enemyWeaponId,
    input.won ? 1 : 0,
    input.expGain,
    input.goldGain,
    input.weaponExpGain,
    input.totalRounds ?? null,
  )
}

export function listBattleRecords(playerId: string, limit = 20) {
  const db = getDb()
  return db
    .prepare(
      `SELECT br.id, br.session_date AS sessionDate, br.won,
              ag.name AS allyName, eg.name AS enemyName,
              pw.name AS playerWeaponName, ew.name AS enemyWeaponName,
              br.exp_gain AS expGain, br.gold_gain AS goldGain,
              br.weapon_exp_gain AS weaponExpGain, br.total_rounds AS totalRounds,
              br.created_at AS createdAt
       FROM battle_records br
       JOIN generals ag ON ag.id = br.ally_general_id
       JOIN generals eg ON eg.id = br.enemy_general_id
       JOIN weapon_catalog pw ON pw.id = br.player_weapon_id
       JOIN weapon_catalog ew ON ew.id = br.enemy_weapon_id
       WHERE br.player_id = ?
       ORDER BY br.created_at DESC
       LIMIT ?`,
    )
    .all(playerId, limit)
}
