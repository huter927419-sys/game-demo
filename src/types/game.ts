export type WeaponType = 'blade' | 'sword' | 'spear' | 'staff' | 'fan'

export type WeaponQuality = 'common' | 'fine' | 'spirit' | 'immortal' | 'divine'

export type FortuneLevel =
  | 'curse'
  | 'flat'
  | 'luck'
  | 'smallLuck'
  | 'greatLuck'
  | 'destiny'

export type BattleEffect = 'hit' | 'crit' | 'dodge' | 'block' | 'heal'

export interface PlayerStats {
  level: number
  hp: number
  maxHp: number
  atk: number
  def: number
  spi: number
  luck: number
  exp: number
  gold: number
}

export interface Weapon {
  id: string
  code: number
  name: string
  type: WeaponType
  quality: WeaponQuality
  atk: number
  exp: number
  level: number
  /** 出战次数，影响养成与威力 */
  usage: number
}

export type WeaponSource = 'fortune' | 'owned'

export interface General {
  id: string
  code: number
  name: string
  nativeWeapon: string
  multipliers: {
    atk: number
    hp: number
    def: number
    spi: number
  }
}

export interface Skill {
  id: string
  weaponType: WeaponType
  name: string
  multiplier: number
  index: number
  canHeal?: boolean
}

/** 兵诀品阶：残卷 / 全卷 / 真传 / 绝世 */
export type ManualQuality = 'fragment' | 'complete' | 'trueTransmission' | 'peerless'

/** 悟境：入门 / 小成 / 大成 / 化境 */
export type ManualRealm = 'novice' | 'minor' | 'major' | 'transcend'

/** 诀性（Phase A 仅展示，战斗加成后续开启） */
export type ManualTrait = 'chain' | 'charge' | 'execute' | 'guard' | 'chaos'

export interface ManualDef {
  id: string
  name: string
  weaponType: WeaponType
  trait: ManualTrait
  blurb: string
  skillIds: string[]
  foundation: boolean
}

export interface OwnedManual {
  id: string
  quality: ManualQuality
  insight: number
}

export interface Fortune {
  level: FortuneLevel
  label: string
  description: string
  weight: number
}

export interface Combatant {
  name: string
  generalId: string
  weapon: Weapon
  level: number
  hp: number
  maxHp: number
  atk: number
  def: number
  spi: number
  multipliers: General['multipliers']
  manualId: string
  manualName: string
}

export interface BattleAction {
  round: number
  actorSide: 'player' | 'enemy'
  actorName: string
  weaponName: string
  skillName: string
  skillType: WeaponType
  manualName: string
  damage: number
  heal: number
  effect: BattleEffect
  description: string
  actorHpAfter: number
  targetHpAfter: number
}

export interface BattleResult {
  actions: BattleAction[]
  totalRounds: number
  playerWon: boolean
  rewards: {
    exp: number
    gold: number
    weaponExp: number
    insight: number
  }
}

export interface DailySession {
  date: string
  fortune: FortuneLevel | null
  drawnWeaponId: string | null
  allyGeneralId: string | null
  battleDone: boolean
}

export interface GameSave {
  player: PlayerStats
  weapons: Weapon[]
  activeWeaponId: string | null
  manuals: OwnedManual[]
  /** 各兵种常用兵诀 */
  activeManualIdByType: Partial<Record<WeaponType, string>>
  daily: DailySession
}

export type GamePhase =
  | 'home'
  | 'weapon_choice'
  | 'fortune'
  | 'weapon'
  | 'reveal'
  | 'battle'
  | 'result'
