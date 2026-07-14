import { getFoundationManual, getManualDef } from '../data/manuals'
import { SKILLS } from '../data/skills'
import { WEAPON_TYPES } from '../data/weapons'
import type {
  ManualDef,
  ManualQuality,
  ManualRealm,
  OwnedManual,
  Skill,
  WeaponType,
} from '../types/game'

/** 累计诀悟：入门→小成→大成→化境 */
export const INSIGHT_MINOR = 80
export const INSIGHT_MAJOR = 200
export const INSIGHT_TRANSCEND = 400

export const BATTLE_INSIGHT_WIN = 12
export const BATTLE_INSIGHT_LOSE = 5

export function createFoundationOwned(type: WeaponType): OwnedManual {
  const def = getFoundationManual(type)
  return {
    id: def.id,
    quality: 'complete',
    /** 大成：根基诀开战即接近现有全招体感 */
    insight: INSIGHT_MAJOR,
  }
}

export function defaultManualSave(): {
  manuals: OwnedManual[]
  activeManualIdByType: Partial<Record<WeaponType, string>>
} {
  const manuals = WEAPON_TYPES.map((type) => createFoundationOwned(type))
  const activeManualIdByType = Object.fromEntries(
    manuals.map((m) => {
      const def = getManualDef(m.id)
      return [def!.weaponType, m.id]
    }),
  ) as Partial<Record<WeaponType, string>>
  return { manuals, activeManualIdByType }
}

export function ensureManualSave(
  manuals: OwnedManual[] | undefined | null,
  activeManualIdByType: Partial<Record<WeaponType, string>> | undefined | null,
): {
  manuals: OwnedManual[]
  activeManualIdByType: Partial<Record<WeaponType, string>>
} {
  const defaults = defaultManualSave()
  if (!manuals || manuals.length === 0) return defaults

  const byId = new Map(manuals.map((m) => [m.id, m]))
  for (const type of WEAPON_TYPES) {
    const foundation = getFoundationManual(type)
    if (!byId.has(foundation.id)) {
      byId.set(foundation.id, createFoundationOwned(type))
    }
  }

  const merged = [...byId.values()]
  const active: Partial<Record<WeaponType, string>> = { ...activeManualIdByType }
  for (const type of WEAPON_TYPES) {
    const current = active[type]
    const stillOwned = current && merged.some((m) => m.id === current)
    if (!stillOwned) {
      active[type] = getFoundationManual(type).id
    }
  }
  return { manuals: merged, activeManualIdByType: active }
}

export function deriveRealm(owned: OwnedManual): ManualRealm {
  const canTranscend =
    owned.quality === 'trueTransmission' || owned.quality === 'peerless'
  if (owned.insight >= INSIGHT_TRANSCEND && canTranscend) return 'transcend'
  if (owned.insight >= INSIGHT_MAJOR) return 'major'
  if (owned.insight >= INSIGHT_MINOR) return 'minor'
  return 'novice'
}

export function realmProgress(owned: OwnedManual): {
  realm: ManualRealm
  current: number
  next: number | null
  ratio: number
} {
  const realm = deriveRealm(owned)
  if (realm === 'novice') {
    return {
      realm,
      current: owned.insight,
      next: INSIGHT_MINOR,
      ratio: owned.insight / INSIGHT_MINOR,
    }
  }
  if (realm === 'minor') {
    return {
      realm,
      current: owned.insight - INSIGHT_MINOR,
      next: INSIGHT_MAJOR - INSIGHT_MINOR,
      ratio: (owned.insight - INSIGHT_MINOR) / (INSIGHT_MAJOR - INSIGHT_MINOR),
    }
  }
  if (realm === 'major') {
    const canTranscend =
      owned.quality === 'trueTransmission' || owned.quality === 'peerless'
    if (!canTranscend) {
      return { realm, current: owned.insight, next: null, ratio: 1 }
    }
    return {
      realm,
      current: owned.insight - INSIGHT_MAJOR,
      next: INSIGHT_TRANSCEND - INSIGHT_MAJOR,
      ratio: (owned.insight - INSIGHT_MAJOR) / (INSIGHT_TRANSCEND - INSIGHT_MAJOR),
    }
  }
  return { realm, current: owned.insight, next: null, ratio: 1 }
}

/** 根基全卷可动用全谱；其余按悟境锁招 */
export function maxSkillIndex(def: ManualDef, owned: OwnedManual): number {
  if (def.foundation && owned.quality !== 'fragment') return 7
  const realm = deriveRealm(owned)
  if (realm === 'transcend') return 7
  if (realm === 'major') return 6
  if (realm === 'minor') return 4
  return 2
}

export function skillsForManual(def: ManualDef): Skill[] {
  return def.skillIds
    .map((id) => SKILLS.find((s) => s.id === id))
    .filter((s): s is Skill => Boolean(s))
    .sort((a, b) => a.index - b.index)
}

export function resolveActiveManual(
  type: WeaponType,
  manuals: OwnedManual[],
  activeManualIdByType: Partial<Record<WeaponType, string>>,
): { def: ManualDef; owned: OwnedManual } {
  const ensured = ensureManualSave(manuals, activeManualIdByType)
  const activeId = ensured.activeManualIdByType[type] ?? getFoundationManual(type).id
  const owned =
    ensured.manuals.find((m) => m.id === activeId) ?? createFoundationOwned(type)
  const def = getManualDef(owned.id) ?? getFoundationManual(type)
  return { def, owned }
}

type BattleAct = 1 | 2 | 3

export function battleAct(round: number, totalRounds: number): BattleAct {
  const early = Math.max(4, Math.ceil(totalRounds * 0.28))
  const mid = Math.max(early + 1, Math.ceil(totalRounds * 0.72))
  if (round <= early) return 1
  if (round <= mid) return 2
  return 3
}

export function pickSkillFromManual(
  def: ManualDef,
  owned: OwnedManual,
  round: number,
  totalRounds: number,
  attackerHpRatio: number,
  defenderHpRatio: number,
): Skill {
  const skills = skillsForManual(def)
  const maxIdx = maxSkillIndex(def, owned)
  const act = battleAct(round, totalRounds)
  const crisis = attackerHpRatio < 0.35 || defenderHpRatio < 0.35

  let poolMax = 2
  if (act === 2) poolMax = 4
  if (act === 3) poolMax = crisis ? maxIdx : Math.min(maxIdx, 6)
  poolMax = Math.min(poolMax, maxIdx)

  const pool = skills.filter((s) => s.index - 1 <= poolMax)
  if (pool.length === 0) return skills[0]

  // 幕内偏高阶：后半权重略抬
  const bias = act === 1 ? 0 : act === 2 ? 1 : 2
  const pick = Math.min(
    pool.length - 1,
    Math.max(0, Math.floor(pool.length * 0.45) + Math.floor(Math.random() * (2 + bias)) - 1),
  )
  return pool[pick] ?? pool[pool.length - 1]
}

export function applyManualInsight(
  manuals: OwnedManual[],
  manualId: string,
  amount: number,
): OwnedManual[] {
  return manuals.map((m) =>
    m.id === manualId ? { ...m, insight: m.insight + amount } : m,
  )
}

export function qualityLabel(q: ManualQuality): string {
  const map: Record<ManualQuality, string> = {
    fragment: '残卷',
    complete: '全卷',
    trueTransmission: '真传',
    peerless: '绝世',
  }
  return map[q]
}
