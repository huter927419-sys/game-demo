import type { General, Weapon } from '../types/game'
import { characterAsset, characterPosterAsset } from '../lib/assets'
import { getWeaponTemplate, WEAPON_CATALOG } from './weapons'

/** 与美术矩阵 / 对战海报一致：神将 → 本命仙兵 id */
export const GENERAL_NATIVE_WEAPON_ID: Record<string, string> = {
  sunwukong: 'staff-305',
  erlang: 'blade-005',
  nezha: 'spear-205',
  niemowang: 'staff-303',
  tieshan: 'fan-405',
}

export const GENERALS: General[] = [
  {
    id: 'sunwukong',
    code: 1,
    name: '孙悟空',
    nativeWeapon: '如意金箍棒',
    multipliers: { atk: 1.3, hp: 1.1, def: 1.0, spi: 1.0 },
  },
  {
    id: 'erlang',
    code: 2,
    name: '二郎神',
    nativeWeapon: '三尖两刃刀',
    multipliers: { atk: 1.2, hp: 1.2, def: 1.2, spi: 1.0 },
  },
  {
    id: 'nezha',
    code: 3,
    name: '哪吒',
    nativeWeapon: '火尖枪',
    multipliers: { atk: 1.25, hp: 0.9, def: 0.9, spi: 1.4 },
  },
  {
    id: 'niemowang',
    code: 4,
    name: '牛魔王',
    nativeWeapon: '混铁棍',
    multipliers: { atk: 1.4, hp: 1.3, def: 1.1, spi: 0.8 },
  },
  {
    id: 'tieshan',
    code: 5,
    name: '铁扇公主',
    nativeWeapon: '芭蕉扇',
    multipliers: { atk: 1.05, hp: 1.0, def: 1.0, spi: 1.5 },
  },
]

/** 敌方 / 本命海报用：神将固定本命仙兵（非随机） */
export function nativeWeaponForGeneral(general: General): Weapon {
  const weaponId = GENERAL_NATIVE_WEAPON_ID[general.id] ?? 'staff-305'
  const template = getWeaponTemplate(weaponId) ?? WEAPON_CATALOG[0]
  return {
    ...template,
    name: general.nativeWeapon,
    exp: 0,
    level: 8,
    usage: 0,
  }
}

export const GENERAL_LORE: Record<string, { title: string; blurb: string }> = {
  sunwukong: {
    title: '齐天大圣',
    blurb:
      '花果山石卵化生，学艺于斜月三星洞，得名孙悟空。曾大闹天宫，被压五行山下五百载，后保唐僧西行。战场之上七十二变、筋斗云疾，如意金箍棒可长可短，攻势凌厉而气血充足，适合先手破阵、以势压人。',
  },
  erlang: {
    title: '昭惠显圣',
    blurb:
      '显圣真君杨戬，额生天眼，洞察虚实。座下哮天犬相随，手持三尖两刃刀，攻守俱稳。其战意不偏不倚，气血防御均衡，既能顶住冲击，也能稳步反击，是阵中可靠的中坚神将。',
  },
  nezha: {
    title: '三坛海会',
    blurb:
      '哪吒三太子，莲花化身，脚踏风火轮，臂缠混天绫。火尖枪所至，烈焰穿云，身形轻灵而灵力惊人。气血与防御偏薄，却胜在机变与爆发，适合游击穿插、以快制慢，与高灵武器相得益彰。',
  },
  niemowang: {
    title: '平天大圣',
    blurb:
      '牛魔王坐镇摩云洞，力能开山，性情刚烈。混铁棍沉猛如山，一击可震敌魄。其气血雄厚、攻击极高，灵力稍弱，擅长硬碰硬的正面强攻。临阵借得此将，多以力量碾压换取胜机。',
  },
  tieshan: {
    title: '罗刹女',
    blurb:
      '铁扇公主掌芭蕉宝扇，一扇可熄火焰山烈焰，再扇可卷狂风。她不以蛮力见长，而以控场与恢复取胜：灵力充沛，能借扇势化解危机、回春续战。适合与扇系神器相合，打持久而稳健的一局。',
  },
}

export function getGeneral(id: string): General | undefined {
  return GENERALS.find((g) => g.id === id)
}

export function getGeneralLore(id: string): {
  title: string
  blurb: string
  /** 图鉴用立绘（竖向） */
  image: string
  /** 挑战区用横向海报 */
  poster: string
} {
  const lore = GENERAL_LORE[id] ?? {
    title: '仙将',
    blurb: '将可借，临阵一战。其来历尚待补录。',
  }
  return {
    ...lore,
    image: characterAsset(id, 'left'),
    poster: characterPosterAsset(id),
  }
}
