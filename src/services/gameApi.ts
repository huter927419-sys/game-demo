import { ensureManualSave } from '../lib/manuals'
import type {
  FortuneLevel,
  GameSave,
  ManualQuality,
  OwnedManual,
  Weapon,
  WeaponQuality,
  WeaponType,
} from '../types/game'

const PLAYER_ID_KEY = 'immortal-arms-player-id'
const PLAYER_EMAIL_KEY = 'immortal-arms-player-email'

export interface CatalogResponse {
  generals: Array<{
    id: string
    code: number
    name: string
    nativeWeapon: string
    multipliers: { atk: number; hp: number; def: number; spi: number }
  }>
  weapons: Array<{
    id: string
    code: number
    name: string
    type: string
    quality: string
    atk: number
  }>
  skills: Array<{
    id: string
    weaponType: string
    name: string
    multiplier: number
    index: number
    canHeal: boolean
  }>
}

export interface BattleRecordPayload {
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

export interface BattleHistoryItem {
  id: number
  sessionDate: string
  won: boolean
  allyName: string
  enemyName: string
  playerWeaponName: string
  enemyWeaponName: string
  expGain: number
  goldGain: number
  weaponExpGain: number
  totalRounds: number | null
  createdAt: string
}

interface SaveResponse {
  playerId: string
  email?: string | null
  save: ApiSave
}

interface LoginResponse {
  playerId: string
  email: string
  save: ApiSave
  created: boolean
}

interface ApiSave {
  player: GameSave['player']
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
  manuals?: Array<{
    id: string
    quality: string
    insight: number
  }>
  activeManualIdByType?: Partial<Record<string, string>>
  daily: {
    date: string
    fortune: string | null
    drawnWeaponId: string | null
    allyGeneralId: string | null
    battleDone: boolean
  }
}

export function getStoredPlayerId(): string | null {
  return localStorage.getItem(PLAYER_ID_KEY)
}

export function getStoredEmail(): string | null {
  return localStorage.getItem(PLAYER_EMAIL_KEY)
}

function setStoredSession(playerId: string, email: string): void {
  localStorage.setItem(PLAYER_ID_KEY, playerId)
  localStorage.setItem(PLAYER_EMAIL_KEY, email)
}

export function clearStoredSession(): void {
  localStorage.removeItem(PLAYER_ID_KEY)
  localStorage.removeItem(PLAYER_EMAIL_KEY)
}

function mapSave(api: ApiSave): GameSave {
  const manualsRaw = (api.manuals ?? []).map(
    (m) =>
      ({
        id: m.id,
        quality: m.quality as ManualQuality,
        insight: m.insight ?? 0,
      }) satisfies OwnedManual,
  )
  const activeRaw = (api.activeManualIdByType ?? {}) as Partial<Record<WeaponType, string>>
  const { manuals, activeManualIdByType } = ensureManualSave(manualsRaw, activeRaw)

  return {
    player: api.player,
    activeWeaponId: api.activeWeaponId,
    manuals,
    activeManualIdByType,
    daily: {
      date: api.daily.date,
      fortune: api.daily.fortune as FortuneLevel | null,
      drawnWeaponId: api.daily.drawnWeaponId,
      allyGeneralId: api.daily.allyGeneralId,
      battleDone: api.daily.battleDone,
    },
    weapons: api.weapons.map(
      (w) =>
        ({
          id: w.id,
          code: w.code,
          name: w.name,
          type: w.type as WeaponType,
          quality: w.quality as WeaponQuality,
          atk: w.atk,
          exp: w.exp,
          level: w.level,
          usage: w.usage ?? 0,
        }) satisfies Weapon,
    ),
  }
}

async function fetchPlayer(playerId: string): Promise<SaveResponse> {
  const res = await fetch(`/api/players/${playerId}`)
  if (!res.ok) throw new Error('读取存档失败')
  return res.json() as Promise<SaveResponse>
}

export async function fetchCatalog(): Promise<CatalogResponse> {
  const res = await fetch('/api/catalog')
  if (!res.ok) throw new Error('读取图录失败')
  return res.json() as Promise<CatalogResponse>
}

export async function loginWithEmail(
  email: string,
  bindPlayerId?: string | null,
): Promise<{ playerId: string; email: string; save: GameSave; created: boolean }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      bindPlayerId: bindPlayerId || undefined,
    }),
  })
  const data = (await res.json()) as LoginResponse & { error?: string }
  if (!res.ok) throw new Error(data.error ?? '登录失败')
  setStoredSession(data.playerId, data.email)
  return {
    playerId: data.playerId,
    email: data.email,
    save: mapSave(data.save),
    created: data.created,
  }
}

/**
 * 已登录则读档；无邮箱会话则返回 null（由 UI 展示登录门）
 * 旧版仅有 playerId、无邮箱时也返回 null，引导绑定/登录
 */
export async function resumeGame(): Promise<{
  playerId: string
  email: string
  save: GameSave
} | null> {
  const existingId = getStoredPlayerId()
  const existingEmail = getStoredEmail()

  if (!existingId || !existingEmail) {
    return null
  }

  try {
    const data = await fetchPlayer(existingId)
    const email = data.email ?? existingEmail
    if (!email) {
      clearStoredSession()
      return null
    }
    setStoredSession(data.playerId, email)
    return { playerId: data.playerId, email, save: mapSave(data.save) }
  } catch {
    clearStoredSession()
    return null
  }
}

export async function persistGame(
  playerId: string,
  save: GameSave,
  battle?: BattleRecordPayload,
): Promise<GameSave> {
  const res = await fetch(`/api/players/${playerId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ save, battle }),
  })
  if (!res.ok) throw new Error('保存失败')
  const data = (await res.json()) as SaveResponse
  return mapSave(data.save)
}

export async function resetGame(playerId: string): Promise<GameSave> {
  const res = await fetch(`/api/players/${playerId}/reset`, { method: 'POST' })
  if (!res.ok) throw new Error('重置失败')
  const data = (await res.json()) as SaveResponse
  return mapSave(data.save)
}

export async function fetchBattleHistory(
  playerId: string,
  limit = 30,
): Promise<BattleHistoryItem[]> {
  const res = await fetch(`/api/players/${playerId}/battles?limit=${limit}`)
  if (!res.ok) throw new Error('读取战报失败')
  const data = (await res.json()) as {
    battles: Array<
      Omit<BattleHistoryItem, 'won'> & { won: number | boolean }
    >
  }
  return data.battles.map((b) => ({
    ...b,
    won: b.won === true || b.won === 1,
  }))
}

export function logoutLocal(): void {
  clearStoredSession()
}
