PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 神话人物（仙将目录）
CREATE TABLE IF NOT EXISTS generals (
  id TEXT PRIMARY KEY,
  code INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  native_weapon TEXT NOT NULL,
  atk_mult REAL NOT NULL,
  hp_mult REAL NOT NULL,
  def_mult REAL NOT NULL,
  spi_mult REAL NOT NULL
);

-- 仙兵目录（武器模板）
CREATE TABLE IF NOT EXISTS weapon_catalog (
  id TEXT PRIMARY KEY,
  code INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('blade', 'sword', 'spear', 'staff', 'fan')),
  quality TEXT NOT NULL CHECK (quality IN ('common', 'fine', 'spirit', 'immortal', 'divine')),
  base_atk INTEGER NOT NULL,
  tier INTEGER NOT NULL
);

-- 招式目录（按武器类型固定）
CREATE TABLE IF NOT EXISTS skills (
  id TEXT PRIMARY KEY,
  weapon_type TEXT NOT NULL CHECK (weapon_type IN ('blade', 'sword', 'spear', 'staff', 'fan')),
  name TEXT NOT NULL,
  multiplier REAL NOT NULL,
  skill_index INTEGER NOT NULL,
  can_heal INTEGER NOT NULL DEFAULT 0 CHECK (can_heal IN (0, 1)),
  UNIQUE (weapon_type, skill_index)
);

-- 玩家（邮箱区分多用户，各自独立存档）
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  email TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_players_email
  ON players(email) WHERE email IS NOT NULL AND email != '';

CREATE TABLE IF NOT EXISTS player_stats (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  level INTEGER NOT NULL DEFAULT 1,
  hp INTEGER NOT NULL,
  max_hp INTEGER NOT NULL,
  atk INTEGER NOT NULL,
  def INTEGER NOT NULL,
  spi INTEGER NOT NULL,
  luck INTEGER NOT NULL,
  exp INTEGER NOT NULL DEFAULT 0,
  gold INTEGER NOT NULL DEFAULT 0,
  active_manuals_json TEXT NOT NULL DEFAULT '{}'
);

-- 玩家拥有的仙兵（永久成长）
CREATE TABLE IF NOT EXISTS player_weapons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  weapon_id TEXT NOT NULL REFERENCES weapon_catalog(id),
  exp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  usage INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  acquired_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (player_id, weapon_id)
);

CREATE INDEX IF NOT EXISTS idx_player_weapons_player ON player_weapons(player_id);

-- 玩家已悟兵诀
CREATE TABLE IF NOT EXISTS player_manuals (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  manual_id TEXT NOT NULL,
  quality TEXT NOT NULL,
  insight INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, manual_id)
);

CREATE INDEX IF NOT EXISTS idx_player_manuals_player ON player_manuals(player_id);

-- 每日会话（气运 / 抽卡 / 一战）
CREATE TABLE IF NOT EXISTS daily_sessions (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  session_date TEXT NOT NULL,
  fortune TEXT,
  drawn_weapon_id TEXT REFERENCES weapon_catalog(id),
  ally_general_id TEXT REFERENCES generals(id),
  battle_done INTEGER NOT NULL DEFAULT 0 CHECK (battle_done IN (0, 1)),
  PRIMARY KEY (player_id, session_date)
);

-- 战斗记录
CREATE TABLE IF NOT EXISTS battle_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  session_date TEXT NOT NULL,
  ally_general_id TEXT NOT NULL REFERENCES generals(id),
  enemy_general_id TEXT NOT NULL REFERENCES generals(id),
  player_weapon_id TEXT NOT NULL REFERENCES weapon_catalog(id),
  enemy_weapon_id TEXT NOT NULL REFERENCES weapon_catalog(id),
  won INTEGER NOT NULL CHECK (won IN (0, 1)),
  exp_gain INTEGER NOT NULL DEFAULT 0,
  gold_gain INTEGER NOT NULL DEFAULT 0,
  weapon_exp_gain INTEGER NOT NULL DEFAULT 0,
  total_rounds INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_battle_records_player ON battle_records(player_id, created_at DESC);
