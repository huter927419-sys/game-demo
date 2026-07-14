import type { PlayerStats } from '../types/game'

const BASE_STATS: PlayerStats = {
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

export function createInitialPlayer(): PlayerStats {
  return { ...BASE_STATS }
}

export function statsForLevel(level: number): Omit<PlayerStats, 'exp' | 'gold'> {
  const steps = level - 1
  const luckBonus = Math.floor(level / 10)
  return {
    level,
    maxHp: BASE_STATS.maxHp + steps * 50,
    hp: BASE_STATS.maxHp + steps * 50,
    atk: BASE_STATS.atk + steps * 8,
    def: BASE_STATS.def + steps * 5,
    spi: BASE_STATS.spi + steps * 6,
    luck: BASE_STATS.luck + luckBonus,
  }
}

export function expToNextLevel(level: number): number {
  // 前期放缓：约 4～6 场胜利升一级
  return 160 + level * 70
}

export function applyExp(player: PlayerStats, amount: number): PlayerStats {
  let next = { ...player, exp: player.exp + amount }
  while (next.exp >= expToNextLevel(next.level)) {
    const newLevel = next.level + 1
    const leveled = statsForLevel(newLevel)
    next = {
      ...next,
      ...leveled,
      exp: next.exp - expToNextLevel(next.level),
    }
  }
  next.hp = next.maxHp
  return next
}

export function addWeaponExp(weaponExp: number, current: number): number {
  return current + weaponExp
}
