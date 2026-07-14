import type { WeaponType } from '../types/game'

const GENERAL_CODES: Record<string, number> = {
  sunwukong: 1,
  erlang: 2,
  nezha: 3,
  niemowang: 4,
  tieshan: 5,
}

export function backgroundAsset(bgId: string): string {
  return `/assets/backgrounds/${bgId}.png`
}

export function characterAsset(generalId: string, side: 'left' | 'right'): string {
  const code = GENERAL_CODES[generalId] ?? 0
  return `/assets/chars/char-${String(code).padStart(3, '0')}-${side}.png`
}

/** 开战揭示 / 图鉴本命海报：神将+本命武器，无场景 */
export function characterPosterAsset(generalId: string): string {
  const code = GENERAL_CODES[generalId] ?? 1
  return `/assets/chars/char-${String(code).padStart(3, '0')}-poster.png`
}

/** 制定版：神将+出战武器，无场景（开局抽中或三级自选） */
export function characterLoadoutAsset(generalId: string, weaponId: string): string {
  const code = GENERAL_CODES[generalId] ?? 1
  return `/assets/chars/char-${String(code).padStart(3, '0')}-loadout-${weaponId}.png`
}

/** 对战海报：制定己方(将+出战兵) vs 本命敌方 + 己方任务背景 */
export function characterBattlePosterAsset(
  generalId: string,
  weaponId: string,
  enemyGeneralId: string,
): string {
  const code = GENERAL_CODES[generalId] ?? 1
  const enemyCode = GENERAL_CODES[enemyGeneralId] ?? 2
  return `/assets/chars/char-${String(code).padStart(3, '0')}-poster-${weaponId}-vs-${String(enemyCode).padStart(3, '0')}.png`
}

export function weaponAsset(type: WeaponType): string {
  return `/assets/weapons/weapon-${type}.svg`
}

/** 单兵 PNG，缺失时回退兵种占位 */
export function weaponIconAsset(weapon: { id: string; type: WeaponType }): string {
  return `/assets/weapons/${weapon.id}.png`
}

export function weaponArtAsset(weaponId: string, type: WeaponType): string {
  return `/assets/weapons/${weaponId}.png`
}

export function skillAsset(type: WeaponType, skillIndex = 1): string {
  const idx = String(skillIndex).padStart(2, '0')
  return `/assets/skills/skill-${type}-${idx}.png`
}

/** 招式图缺失时回退旧 SVG 占位 */
export function skillAssetFallback(type: WeaponType, skillIndex = 1): string {
  const idx = String(skillIndex).padStart(2, '0')
  return `/assets/skills/skill-${type}-${idx}.svg`
}

export function placeholderLabel(path: string): string {
  const name = path.split('/').pop()?.replace('.svg', '') ?? 'asset'
  return name
}
