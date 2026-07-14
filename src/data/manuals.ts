import type { ManualDef, ManualTrait, WeaponType } from '../types/game'
import { getSkillsForWeapon } from './skills'
import { WEAPON_TYPES } from './weapons'

const TRAIT_BY_TYPE: Record<WeaponType, ManualTrait> = {
  blade: 'execute',
  sword: 'charge',
  spear: 'execute',
  staff: 'chaos',
  fan: 'guard',
}

const MANUAL_META: Record<
  WeaponType,
  { id: string; name: string; blurb: string }
> = {
  blade: {
    id: 'manual-blade-foundation',
    name: '裂地刀诀',
    blurb: '以势破势，开合之间裂土分岳。刀系根基，启后可窥裂地之形。',
  },
  sword: {
    id: 'manual-sword-foundation',
    name: '潮生剑诀',
    blurb: '剑意如潮，进退有序。刚柔相济，是剑系修行的第一卷。',
  },
  spear: {
    id: 'manual-spear-foundation',
    name: '游龙枪诀',
    blurb: '枪走游龙，直取锋芒。一寸进一寸强，为枪系入门真传。',
  },
  staff: {
    id: 'manual-staff-foundation',
    name: '镇山棍诀',
    blurb: '横扫盘打，镇岳安山。开合有度，棍系根基尽在此卷。',
  },
  fan: {
    id: 'manual-fan-foundation',
    name: '清岚扇诀',
    blurb: '清风起兮可攻可愈。扇起岚生，是风系调息之始。',
  },
}

export const MANUAL_CATALOG: ManualDef[] = WEAPON_TYPES.map((type) => {
  const meta = MANUAL_META[type]
  const skills = getSkillsForWeapon(type)
  return {
    id: meta.id,
    name: meta.name,
    weaponType: type,
    trait: TRAIT_BY_TYPE[type],
    blurb: meta.blurb,
    skillIds: skills.map((s) => s.id),
    foundation: true,
  }
})

export function getManualDef(id: string): ManualDef | undefined {
  return MANUAL_CATALOG.find((m) => m.id === id)
}

export function getManualsForType(type: WeaponType): ManualDef[] {
  return MANUAL_CATALOG.filter((m) => m.weaponType === type)
}

export function getFoundationManual(type: WeaponType): ManualDef {
  const found = MANUAL_CATALOG.find((m) => m.weaponType === type && m.foundation)
  if (!found) throw new Error(`缺少 ${type} 根基诀`)
  return found
}

export const MANUAL_TRAIT_LABEL: Record<ManualTrait, string> = {
  chain: '连势',
  charge: '蓄锋',
  execute: '破煞',
  guard: '守息',
  chaos: '乱法',
}

export const MANUAL_QUALITY_LABEL = {
  fragment: '残卷',
  complete: '全卷',
  trueTransmission: '真传',
  peerless: '绝世',
} as const

export const MANUAL_REALM_LABEL = {
  novice: '入门',
  minor: '小成',
  major: '大成',
  transcend: '化境',
} as const
