import type { BattleResult, General, Weapon } from '../types/game'
import { BAG_UNLOCK_PLAYER_LEVEL, type StoreOutcome } from '../lib/inventory'
import { BrandLogo } from './BrandLogo'
import { ShoreAtmosphere } from './ShoreAtmosphere'

interface ResultScreenProps {
  won: boolean
  ally: General
  enemy: General
  weapon: Weapon
  manualName: string
  rewards: BattleResult['rewards']
  storeOutcome: StoreOutcome | null
  playerLevel: number
  previousLevel: number
  onHome: () => void
}

function storeMessage(outcome: StoreOutcome | null, playerLevel: number): string {
  if (!outcome) return '预览模式，未写入背包。'
  if (outcome.stored) {
    if (outcome.reason === 'grown') {
      return `「${outcome.weapon.name}」随战养成：Lv${outcome.weapon.level} · 使用 ${outcome.weapon.usage} 次。`
    }
    return outcome.reason === 'upgrade'
      ? `「${outcome.weapon.name}」经验叠加（Lv${outcome.weapon.level} · 使用 ${outcome.weapon.usage} 次）。`
      : `「${outcome.weapon.name}」开光有级，已收入背包（Lv${outcome.weapon.level}）。`
  }
  if (outcome.reason === 'bag_locked') {
    return `未满 ${BAG_UNLOCK_PLAYER_LEVEL} 级（当前 Lv${playerLevel}）：玩家经验与银子照常入账；仙兵仅借战消散，仙兵经验为 0。`
  }
  return '此兵仍无级别，未予收纳。'
}

export function ResultScreen({
  won,
  ally,
  enemy,
  weapon,
  manualName,
  rewards,
  storeOutcome,
  playerLevel,
  previousLevel,
  onHome,
}: ResultScreenProps) {
  const leveledUp = playerLevel > previousLevel
  const bagJustUnlocked =
    previousLevel < BAG_UNLOCK_PLAYER_LEVEL && playerLevel >= BAG_UNLOCK_PLAYER_LEVEL

  return (
    <section className="screen result">
      <ShoreAtmosphere />
      <div className="draw__brand">
        <BrandLogo size="nav" />
      </div>
      <p className={`result__title ${won ? 'result__title--win' : 'result__title--lose'}`}>
        {won ? '战斗胜利' : '战斗失败'}
      </p>

      {leveledUp ? (
        <p className="result__level-up">修行精进 · 升至 Lv{playerLevel}</p>
      ) : null}

      {bagJustUnlocked ? (
        <div className="result__unlock" role="status">
          <p className="result__unlock-title">仙兵收纳已开启</p>
          <p className="result__unlock-desc">
            自 Lv{BAG_UNLOCK_PLAYER_LEVEL}{' '}
            起，气运借兵开光有级可入库；开战时可选用气运匹配或自有仙兵，自有兵随等级与使用度成长。
          </p>
        </div>
      ) : null}

      <div className="result__summary">
        <p>
          {ally.name} · {weapon.name}
        </p>
        <p>{won ? `以《${manualName}》击败` : `启《${manualName}》不敌`}</p>
        <p>{enemy.name}</p>
      </div>

      <dl className="result__rewards">
        <div className="result__reward result__reward--exp">
          <dt>经验</dt>
          <dd>+{rewards.exp}</dd>
        </div>
        <div className="result__reward result__reward--gold">
          <dt>银子</dt>
          <dd>+{rewards.gold}</dd>
        </div>
        <div className="result__reward result__reward--exp">
          <dt>仙兵经验</dt>
          <dd>+{rewards.weaponExp}</dd>
        </div>
        <div className="result__reward result__reward--exp">
          <dt>诀悟</dt>
          <dd>+{rewards.insight}</dd>
        </div>
      </dl>

      <p className="result__store-note">{storeMessage(storeOutcome, playerLevel)}</p>

      <button type="button" className="btn btn--primary btn--block" onClick={onHome}>
        返回主页
      </button>
    </section>
  )
}
