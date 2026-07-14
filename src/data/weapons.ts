import type { Weapon, WeaponQuality, WeaponType } from '../types/game'

const QUALITY_LABELS: Record<WeaponQuality, string> = {
  common: '凡兵',
  fine: '精兵',
  spirit: '灵兵',
  immortal: '仙兵',
  divine: '神兵',
}

const TYPE_ATK_SCALE: Record<WeaponType, number> = {
  blade: 1.0,
  sword: 0.95,
  spear: 1.05,
  staff: 0.92,
  fan: 0.88,
}

const TIER_ATK = [18, 30, 45, 75, 120]

interface WeaponTemplate {
  id: string
  code: number
  name: string
  type: WeaponType
  tier: number
}

const WEAPON_TEMPLATES: WeaponTemplate[] = [
  { id: 'blade-001', code: 1, name: '破菜刀', type: 'blade', tier: 0 },
  { id: 'blade-002', code: 2, name: '铁刀', type: 'blade', tier: 1 },
  { id: 'blade-003', code: 3, name: '百炼刀', type: 'blade', tier: 2 },
  { id: 'blade-004', code: 4, name: '灵刀', type: 'blade', tier: 3 },
  { id: 'blade-005', code: 5, name: '神刀', type: 'blade', tier: 4 },
  { id: 'sword-101', code: 101, name: '木剑', type: 'sword', tier: 0 },
  { id: 'sword-102', code: 102, name: '铁剑', type: 'sword', tier: 1 },
  { id: 'sword-103', code: 103, name: '青钢剑', type: 'sword', tier: 2 },
  { id: 'sword-104', code: 104, name: '七星剑', type: 'sword', tier: 3 },
  { id: 'sword-105', code: 105, name: '轩辕剑', type: 'sword', tier: 4 },
  { id: 'spear-201', code: 201, name: '木枪', type: 'spear', tier: 0 },
  { id: 'spear-202', code: 202, name: '铁枪', type: 'spear', tier: 1 },
  { id: 'spear-203', code: 203, name: '龙纹枪', type: 'spear', tier: 2 },
  { id: 'spear-204', code: 204, name: '灵枪', type: 'spear', tier: 3 },
  { id: 'spear-205', code: 205, name: '火尖枪', type: 'spear', tier: 4 },
  { id: 'staff-301', code: 301, name: '木棍', type: 'staff', tier: 0 },
  { id: 'staff-302', code: 302, name: '铁棍', type: 'staff', tier: 1 },
  { id: 'staff-303', code: 303, name: '镔铁棍', type: 'staff', tier: 2 },
  { id: 'staff-304', code: 304, name: '灵棍', type: 'staff', tier: 3 },
  { id: 'staff-305', code: 305, name: '如意金箍棒', type: 'staff', tier: 4 },
  { id: 'fan-401', code: 401, name: '纸扇', type: 'fan', tier: 0 },
  { id: 'fan-402', code: 402, name: '铁骨扇', type: 'fan', tier: 1 },
  { id: 'fan-403', code: 403, name: '灵羽扇', type: 'fan', tier: 2 },
  { id: 'fan-404', code: 404, name: '风灵扇', type: 'fan', tier: 3 },
  { id: 'fan-405', code: 405, name: '芭蕉扇', type: 'fan', tier: 4 },
]

const TIER_QUALITY: WeaponQuality[] = ['common', 'fine', 'spirit', 'immortal', 'divine']

function makeWeapon(template: WeaponTemplate): Weapon {
  const quality = TIER_QUALITY[template.tier] ?? 'common'
  const baseAtk = TIER_ATK[template.tier] ?? 18
  return {
    id: template.id,
    code: template.code,
    name: template.name,
    type: template.type,
    quality,
    atk: Math.round(baseAtk * TYPE_ATK_SCALE[template.type]),
    exp: 0,
    level: 1,
    usage: 0,
  }
}

export const WEAPON_CATALOG: Weapon[] = WEAPON_TEMPLATES.map(makeWeapon)

export function getWeaponTemplate(id: string): Weapon | undefined {
  return WEAPON_CATALOG.find((w) => w.id === id)
}

export function getQualityLabel(quality: WeaponQuality): string {
  return QUALITY_LABELS[quality]
}

export function getTypeLabel(type: WeaponType): string {
  const map: Record<WeaponType, string> = {
    blade: '刀',
    sword: '剑',
    spear: '枪',
    staff: '棍',
    fan: '扇',
  }
  return map[type]
}

export const WEAPON_TYPE_INFO: Record<
  WeaponType,
  { label: string; role: string; blurb: string }
> = {
  blade: {
    label: '刀',
    role: '爆发',
    blurb: '大开大合，以势破势。出战需启同型兵诀。',
  },
  sword: {
    label: '剑',
    role: '均衡',
    blurb: '刚柔相济，攻守自如。出战需启同型兵诀。',
  },
  spear: {
    label: '枪',
    role: '穿透',
    blurb: '一寸长一寸强，直取要害。出战需启同型兵诀。',
  },
  staff: {
    label: '棍',
    role: '控制',
    blurb: '横扫盘打，开合有度。出战需启同型兵诀。',
  },
  fan: {
    label: '扇',
    role: '控制 · 恢复',
    blurb: '风起云涌，可攻可愈。出战需启同型兵诀。',
  },
}

const WEAPON_LORE: Record<string, string> = {
  'blade-001':
    '破菜刀本是厨下粗铁，刃口却因日日劈砍渐开锋芒。凡兵之始，不求华丽，只问敢不敢上阵。气运黯淡之时，亦常借得此刀一战。',
  'blade-002':
    '铁刀经百锻成锋，市井武馆亦可见其影。入阵虽不惊艳，却稳妥可靠，适合初习刀势之人借力破敌。',
  'blade-003':
    '百炼刀千锤淬火，刃口泛寒。挥砍之间气势开合，已具灵兵雏形，能以势破势，适合正面强攻。',
  'blade-004':
    '灵刀引灵气入刃，斩影如丝。锋芒难测，常在敌势未稳时一刀定局，是刀系中乘的机变之兵。',
  'blade-005':
    '神刀开天，一斩可裂岳。传说中神兵之形，威压自生。气运至盛时偶得一见，能将刀系爆发推至极致。',
  'sword-101':
    '木剑以青木削成，初习剑者用以定心。虽无金铁之利，却能练出剑意根基，凡间亦多见。',
  'sword-102':
    '铁剑铁胎为脊，平平正正。攻守之间不偏不倚，适合打均衡之仗，稳扎稳打以待转机。',
  'sword-103':
    '青钢剑淬锋成光，可鉴人影。剑势刚柔相济，进可刺、退可守，是剑系中段的可靠选择。',
  'sword-104':
    '七星剑列星为阵，剑意通玄。灵光流转于刃上，既可破甲，亦可牵引对手步法，变化更多。',
  'sword-105':
    '轩辕剑上古遗形，有万剑归宗之象。神兵临世，剑气压场，能把剑系均衡之力推到巅峰。',
  'spear-201':
    '木枪木杆铁尖，乡勇常用。一寸长一寸强，虽简陋却直取要害，适合练就穿透之势。',
  'spear-202':
    '铁枪精铁铸成，直刺如电。枪头沉稳，中段发力后难挡其锋，适合中距离压制。',
  'spear-203':
    '龙枪龙纹绕杆，气势绵长。刺扫连环，既能点穴破防，也能拉开阵线，枪法渐入佳境。',
  'spear-204':
    '灵枪透甲如纸，难挡其锋。灵气贯杆，一击可穿护体，适合抓住破绽做决定性突刺。',
  'spear-205':
    '火尖枪承哪吒本命之形，烈焰穿云。枪势又疾又烈，是枪系神兵的象征，爆发与穿透兼备。',
  'staff-301':
    '木棍寻常可见，亦可定心。横扫盘打，开合有度，适合初识棍法者借势控场。',
  'staff-302':
    '铁棍沉手，砸地生风。力道扎实，既能打断敌势，也能逼退逼近之敌，控制意味渐浓。',
  'staff-303':
    '镔铁棍沉重开山，扫阵如潮。一棍落下，敌势难整，适合把战场节奏握在自己手里。',
  'staff-304':
    '灵棍盘龙，虚实难测。棍影忽长忽短，既能砸、又能点，控场同时藏着反击之机。',
  'staff-305':
    '如意金箍可长可短，镇海之象。神兵临阵，棍势开合随心，是棍系的终极象征，控场与压制并存。',
  'fan-401':
    '纸扇素纸折骨，文人随身。看似柔弱，扇起之风却能扰乱步法，亦可略作疗息，扇系之始。',
  'fan-402':
    '铁扇铁骨为骨，扇亦可兵。开合之间既能格挡，又能借风推敌，攻守切换更从容。',
  'fan-403':
    '灵羽扇轻扬，风随意转。灵气随扇面流转，可扰敌、可护己，扇系机变开始显现。',
  'fan-404':
    '风灵扇聚风成势，呼风略阵。一展可乱敌行，再合可回灵续战，控场与恢复兼得。',
  'fan-405':
    '芭蕉扇一展可熄烈焰，可卷狂岚。神器之形，柔中藏刚，是扇系巅峰，尤擅持久战与回春控场。',
}

const WEAPON_IMAGES: Record<WeaponType, string> = {
  blade: '/assets/weapons/weapon-blade.svg',
  sword: '/assets/weapons/weapon-sword.svg',
  spear: '/assets/weapons/weapon-spear.svg',
  staff: '/assets/weapons/weapon-staff.svg',
  fan: '/assets/weapons/weapon-fan.svg',
}

export function getWeaponLore(id: string): string {
  return WEAPON_LORE[id] ?? '仙兵有灵，待君养之。其来历尚待补录。'
}

/** 优先单兵 PNG，缺失时回退到兵种占位图 */
export function getWeaponImage(weaponOrType: Weapon | WeaponType): string {
  if (typeof weaponOrType === 'string') {
    return WEAPON_IMAGES[weaponOrType]
  }
  return `/assets/weapons/${weaponOrType.id}.png`
}

export const WEAPON_TYPES: WeaponType[] = ['blade', 'sword', 'spear', 'staff', 'fan']

export function cloneWeaponForPlayer(template: Weapon): Weapon {
  return { ...template, exp: 0, level: 1, usage: 0 }
}
