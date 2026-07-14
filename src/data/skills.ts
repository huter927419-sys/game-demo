import type { Skill, WeaponType } from '../types/game'

const SKILL_DEFS: Record<WeaponType, Array<{ name: string; multiplier: number; canHeal?: boolean }>> = {
  sword: [
    { name: '点剑', multiplier: 1.0 },
    { name: '刺剑', multiplier: 1.2 },
    { name: '撩剑', multiplier: 1.4 },
    { name: '格剑', multiplier: 1.6 },
    { name: '云剑', multiplier: 2.0 },
    { name: '剑气', multiplier: 2.4 },
    { name: '连环剑', multiplier: 3.0 },
    { name: '万剑归宗', multiplier: 4.0 },
  ],
  blade: [
    { name: '劈刀', multiplier: 1.0 },
    { name: '横斩', multiplier: 1.2 },
    { name: '撩刀', multiplier: 1.4 },
    { name: '回身斩', multiplier: 1.6 },
    { name: '裂地斩', multiplier: 2.0 },
    { name: '狂风斩', multiplier: 2.4 },
    { name: '断岳斩', multiplier: 3.0 },
    { name: '开天斩', multiplier: 4.0 },
  ],
  spear: [
    { name: '扎枪', multiplier: 1.0 },
    { name: '拦枪', multiplier: 1.2 },
    { name: '拿枪', multiplier: 1.4 },
    { name: '崩枪', multiplier: 1.6 },
    { name: '挑枪', multiplier: 2.0 },
    { name: '回马枪', multiplier: 2.4 },
    { name: '游龙枪', multiplier: 3.0 },
    { name: '百鸟朝凤', multiplier: 4.0 },
  ],
  staff: [
    { name: '劈棍', multiplier: 1.0 },
    { name: '扫棍', multiplier: 1.2 },
    { name: '撩棍', multiplier: 1.4 },
    { name: '点棍', multiplier: 1.6 },
    { name: '盘龙棍', multiplier: 2.0 },
    { name: '翻江棍', multiplier: 2.4 },
    { name: '镇山棍', multiplier: 3.0 },
    { name: '定海神棍', multiplier: 4.0 },
  ],
  fan: [
    { name: '扇击', multiplier: 1.0 },
    { name: '扇扫', multiplier: 1.2 },
    { name: '风旋', multiplier: 1.4 },
    { name: '风卷', multiplier: 1.6 },
    { name: '风墙', multiplier: 2.0, canHeal: true },
    { name: '飓风', multiplier: 2.4 },
    { name: '神风', multiplier: 3.0 },
    { name: '狂岚', multiplier: 4.0 },
  ],
}

export const SKILLS: Skill[] = Object.entries(SKILL_DEFS).flatMap(
  ([weaponType, list]) =>
    list.map((skill, index) => ({
      id: `${weaponType}-${index + 1}`,
      weaponType: weaponType as WeaponType,
      name: skill.name,
      multiplier: skill.multiplier,
      index: index + 1,
      canHeal: skill.canHeal,
    })),
)

export function getSkillsForWeapon(type: WeaponType): Skill[] {
  return SKILLS.filter((s) => s.weaponType === type)
}

export function pickSkill(type: WeaponType, round: number): Skill {
  const skills = getSkillsForWeapon(type)
  const index = Math.min(skills.length - 1, Math.floor(round / 2) + Math.floor(Math.random() * 2))
  return skills[index] ?? skills[0]
}
