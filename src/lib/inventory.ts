import type { PlayerStats, Weapon, WeaponSource } from '../types/game'

/** 玩家达到此等级后：背包开启，可选用自有仙兵，武器随等级与使用度成长 */
export const BAG_UNLOCK_PLAYER_LEVEL = 3

/** 背包格子数量 */
export const BAG_SLOT_COUNT = 12

export function canUseWeaponBag(playerLevel: number): boolean {
  return playerLevel >= BAG_UNLOCK_PLAYER_LEVEL
}

/** 三级后且背包有兵时，开战可选气运匹配或自有仙兵 */
export function canChooseWeaponSource(playerLevel: number, bagSize: number): boolean {
  return canUseWeaponBag(playerLevel) && bagSize > 0
}

/** 借战仙兵：无级别，战后未开光则不收纳 */
export function createBorrowedWeapon(template: Weapon): Weapon {
  return { ...template, exp: 0, level: 0, usage: 0 }
}

export function canStoreWeapon(weapon: Weapon): boolean {
  return weapon.level >= 1
}

export function weaponExpToNextLevel(level: number): number {
  if (level <= 0) return 10
  return 40 + level * 20
}

/** 战后加仙兵经验；0 级借兵获得经验后升为 1 级（开光） */
export function applyWeaponBattleExp(weapon: Weapon, amount: number): Weapon {
  if (amount <= 0) return { ...weapon }

  let level = weapon.level
  let exp = weapon.exp + amount

  if (level === 0) {
    level = 1
    exp = Math.max(0, exp - weaponExpToNextLevel(0))
  }

  while (level > 0 && exp >= weaponExpToNextLevel(level)) {
    exp -= weaponExpToNextLevel(level)
    level += 1
  }

  return { ...weapon, level, exp }
}

/**
 * 实战攻击：基础攻 + 兵级 + 使用度 +（三级后）与玩家等级共鸣
 */
export function effectiveWeaponAtk(weapon: Weapon, playerLevel: number): number {
  const levelBonus = Math.max(0, weapon.level) * 3
  const usageBonus = Math.floor(Math.max(0, weapon.usage) / 3)
  const resonance =
    canUseWeaponBag(playerLevel) && weapon.level >= 1
      ? Math.max(0, playerLevel - (BAG_UNLOCK_PLAYER_LEVEL - 1))
      : 0
  return weapon.atk + levelBonus + usageBonus + resonance
}

export function scaleWeaponForBattle(weapon: Weapon, playerLevel: number): Weapon {
  return { ...weapon, atk: effectiveWeaponAtk(weapon, playerLevel) }
}

/**
 * 仙兵经验：未满三级不可收纳/升级，固定为 0。
 * 三级后：气运借兵用基础值；自有兵再加等级与使用度加成。
 */
export function calcWeaponExpGain(
  base: number,
  playerLevel: number,
  usage: number,
  source: WeaponSource,
): number {
  if (!canUseWeaponBag(playerLevel)) return 0
  if (source === 'fortune') return base
  const levelBonus = Math.floor(playerLevel * 2)
  const usageBonus = Math.min(24, Math.floor(Math.max(0, usage) / 2))
  return base + levelBonus + usageBonus
}

export type StoreOutcome =
  | { stored: true; weapon: Weapon; reason: 'new' | 'upgrade' | 'grown' }
  | { stored: false; reason: 'bag_locked' | 'no_level' }

export type WeaponBattleResolve = {
  weapons: Weapon[]
  outcome: StoreOutcome
  activeWeaponId: string | null
  /** 实际写入的仙兵经验（未满三级恒为 0） */
  weaponExpAwarded: number
}

/**
 * 战后结算仙兵：
 * - 未满三级：不收纳、不升级，仙兵经验为 0
 * - 自有：叠加经验与使用度，随等级成长
 * - 气运借兵：玩家 ≥3 且开光有级后入库；已有同兵则升级
 */
export function resolveWeaponAfterBattle(
  player: PlayerStats,
  bag: Weapon[],
  battleWeapon: Weapon,
  baseWeaponExp: number,
  source: WeaponSource,
): WeaponBattleResolve {
  if (!canUseWeaponBag(player.level)) {
    return {
      weapons: bag,
      outcome: { stored: false, reason: 'bag_locked' },
      activeWeaponId: null,
      weaponExpAwarded: 0,
    }
  }

  const expGain = calcWeaponExpGain(baseWeaponExp, player.level, battleWeapon.usage, source)

  if (source === 'owned') {
    const existing = bag.find((w) => w.id === battleWeapon.id)
    if (!existing) {
      return {
        weapons: bag,
        outcome: { stored: false, reason: 'no_level' },
        activeWeaponId: null,
        weaponExpAwarded: 0,
      }
    }
    const grown = {
      ...applyWeaponBattleExp(existing, expGain),
      usage: existing.usage + 1,
    }
    return {
      weapons: bag.map((w) => (w.id === grown.id ? grown : w)),
      outcome: { stored: true, weapon: grown, reason: 'grown' },
      activeWeaponId: grown.id,
      weaponExpAwarded: expGain,
    }
  }

  const grown = applyWeaponBattleExp(battleWeapon, expGain)

  if (!canStoreWeapon(grown)) {
    return {
      weapons: bag,
      outcome: { stored: false, reason: 'no_level' },
      activeWeaponId: null,
      weaponExpAwarded: 0,
    }
  }

  const existing = bag.find((w) => w.id === grown.id)
  if (existing) {
    const upgraded = {
      ...applyWeaponBattleExp(existing, expGain),
      usage: existing.usage + 1,
    }
    return {
      weapons: bag.map((w) => (w.id === grown.id ? upgraded : w)),
      outcome: { stored: true, weapon: upgraded, reason: 'upgrade' },
      activeWeaponId: grown.id,
      weaponExpAwarded: expGain,
    }
  }

  const stored: Weapon = { ...grown, usage: 1 }

  return {
    weapons: [...bag, stored],
    outcome: { stored: true, weapon: stored, reason: 'new' },
    activeWeaponId: grown.id,
    weaponExpAwarded: expGain,
  }
}

/** @deprecated 使用 resolveWeaponAfterBattle */
export function tryStoreWeaponAfterBattle(
  player: PlayerStats,
  bag: Weapon[],
  battleWeapon: Weapon,
  weaponExpGain: number,
): WeaponBattleResolve {
  return resolveWeaponAfterBattle(player, bag, battleWeapon, weaponExpGain, 'fortune')
}

export function bagUnlockHint(playerLevel: number): string {
  if (canUseWeaponBag(playerLevel)) {
    return '已开收纳：格子可选用出战。开战可选气运匹配或自有仙兵；自有兵随等级与使用度成长。'
  }
  return `未满 ${BAG_UNLOCK_PLAYER_LEVEL} 级：背包格子可见但不可选用。达 Lv${BAG_UNLOCK_PLAYER_LEVEL} 开启收纳与出战。`
}
