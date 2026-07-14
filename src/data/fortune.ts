import type { Fortune, FortuneLevel } from '../types/game'

export const FORTUNES: Fortune[] = [
  {
    level: 'curse',
    label: '厄',
    description: '机缘黯淡，多遇凡兵。',
    weight: 18,
  },
  {
    level: 'flat',
    label: '平',
    description: '气运平常，多遇精兵。',
    weight: 30,
  },
  {
    level: 'luck',
    label: '吉',
    description: '微有祥瑞，精兵灵兵可期。',
    weight: 25,
  },
  {
    level: 'smallLuck',
    label: '小吉',
    description: '云开见月，多遇灵兵。',
    weight: 15,
  },
  {
    level: 'greatLuck',
    label: '大吉',
    description: '紫气东来，多遇仙兵。',
    weight: 9,
  },
  {
    level: 'destiny',
    label: '天命',
    description: '天道垂青，神兵可现。',
    weight: 3,
  },
]

export const FORTUNE_QUALITY_WEIGHTS: Record<
  FortuneLevel,
  Record<string, number>
> = {
  // Demo：气运与仙兵品质强对应，便于反复抽取验证
  curse: { common: 88, fine: 12, spirit: 0, immortal: 0, divine: 0 },
  flat: { common: 28, fine: 62, spirit: 10, immortal: 0, divine: 0 },
  luck: { common: 8, fine: 42, spirit: 42, immortal: 8, divine: 0 },
  smallLuck: { common: 0, fine: 12, spirit: 68, immortal: 18, divine: 2 },
  greatLuck: { common: 0, fine: 5, spirit: 22, immortal: 58, divine: 15 },
  destiny: { common: 0, fine: 0, spirit: 10, immortal: 35, divine: 55 },
}

/** 各气运主要对应的仙兵品质（展示用） */
export const FORTUNE_WEAPON_HINT: Record<FortuneLevel, string> = {
  curse: '多出凡兵',
  flat: '多出精兵',
  luck: '多出精兵 / 灵兵',
  smallLuck: '多出灵兵',
  greatLuck: '多出仙兵',
  destiny: '多出神兵',
}

export function getFortune(level: FortuneLevel): Fortune {
  return FORTUNES.find((f) => f.level === level) ?? FORTUNES[1]
}
