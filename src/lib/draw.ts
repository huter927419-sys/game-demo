import { FORTUNE_QUALITY_WEIGHTS, FORTUNES } from '../data/fortune'
import { GENERALS } from '../data/generals'
import { WEAPON_CATALOG } from '../data/weapons'
import type { FortuneLevel, General, Weapon, WeaponQuality } from '../types/game'

function weightedPick<T extends string>(weights: Record<T, number>): T {
  const entries = Object.entries(weights) as Array<[T, number]>
  const total = entries.reduce((sum, [, w]) => sum + w, 0)
  let roll = Math.random() * total
  for (const [key, weight] of entries) {
    roll -= weight
    if (roll <= 0) return key
  }
  return entries[entries.length - 1][0]
}

export function drawFortune(playerLuck = 10): FortuneLevel {
  const boost = Math.max(0, Math.min(20, playerLuck - 10)) * 0.04
  const weights = Object.fromEntries(
    FORTUNES.map((f) => {
      let weight = f.weight
      if (f.level === 'curse' || f.level === 'flat') {
        weight *= 1 - boost * 0.55
      } else if (f.level === 'greatLuck' || f.level === 'destiny' || f.level === 'smallLuck') {
        weight *= 1 + boost
      } else {
        weight *= 1 + boost * 0.35
      }
      return [f.level, Math.max(1, weight)]
    }),
  ) as Record<FortuneLevel, number>
  return weightedPick(weights)
}

export function drawWeapon(fortune: FortuneLevel): Weapon {
  const quality = weightedPick(FORTUNE_QUALITY_WEIGHTS[fortune])
  const pool = WEAPON_CATALOG.filter((w) => w.quality === quality)
  const fallback = WEAPON_CATALOG
  const pick = pool[Math.floor(Math.random() * pool.length)] ?? fallback[0]
  return { ...pick, exp: 0, level: 1 }
}

export function drawGeneral(fortune: FortuneLevel, excludeId?: string): General {
  let pool = [...GENERALS]
  if (excludeId) {
    pool = pool.filter((g) => g.id !== excludeId)
  }

  if (fortune === 'destiny' || fortune === 'greatLuck') {
    const strong = pool.filter((g) => g.multipliers.atk >= 1.25)
    if (strong.length > 0) {
      pool = strong
    }
  }

  if (fortune === 'curse') {
    const weak = pool.filter((g) => g.multipliers.atk <= 1.1)
    if (weak.length > 0) {
      pool = weak
    }
  }

  return pool[Math.floor(Math.random() * pool.length)] ?? GENERALS[0]
}

export function qualityRank(quality: WeaponQuality): number {
  const order: WeaponQuality[] = ['common', 'fine', 'spirit', 'immortal', 'divine']
  return order.indexOf(quality)
}
