import { getQualityLabel, getTypeLabel, getWeaponImage } from '../data/weapons'
import { effectiveWeaponAtk } from '../lib/inventory'
import type { Weapon } from '../types/game'
import { BrandLogo } from './BrandLogo'
import { ShoreAtmosphere } from './ShoreAtmosphere'

interface WeaponChoiceScreenProps {
  weapons: Weapon[]
  activeWeaponId: string | null
  playerLevel: number
  onFortuneMatch: () => void
  onOwnedMatch: (weaponId: string) => void
  onBack: () => void
}

export function WeaponChoiceScreen({
  weapons,
  activeWeaponId,
  playerLevel,
  onFortuneMatch,
  onOwnedMatch,
  onBack,
}: WeaponChoiceScreenProps) {
  const ordered = [...weapons].sort((a, b) => {
    if (a.id === activeWeaponId) return -1
    if (b.id === activeWeaponId) return 1
    return b.level - a.level
  })

  return (
    <section className="screen draw draw--choice">
      <ShoreAtmosphere />
      <div className="draw__brand">
        <BrandLogo size="nav" />
      </div>
      <p className="draw__step">选择出战仙兵</p>
      <p className="draw__hint">
        三级以后可选用气运匹配，或使用已养成的自有仙兵（随等级与使用度提升）。
      </p>

      <button type="button" className="choice-card choice-card--fortune" onClick={onFortuneMatch}>
        <p className="choice-card__label">气运匹配</p>
        <p className="choice-card__desc">凭当前气运匹配对应品质仙兵；可先至玩家页多次抽取气运。</p>
      </button>

      <div className="choice-owned">
        <p className="choice-owned__title">自有仙兵</p>
        <ul className="vault-list">
          {ordered.map((weapon) => {
            const active = weapon.id === activeWeaponId
            const atk = effectiveWeaponAtk(weapon, playerLevel)
            return (
              <li key={weapon.id}>
                <button
                  type="button"
                  data-quality={weapon.quality}
                  className={active ? 'jade-card jade-card--active' : 'jade-card'}
                  onClick={() => onOwnedMatch(weapon.id)}
                >
                  <div className="jade-card__row">
                    <div className="jade-card__art jade-card__art--photo">
                      <img
                        src={getWeaponImage(weapon)}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.onerror = null
                          e.currentTarget.src = getWeaponImage(weapon.type)
                        }}
                      />
                    </div>
                    <div className="jade-card__info">
                      <p className="jade-card__quality">{getQualityLabel(weapon.quality)}</p>
                      <p className="jade-card__name">{weapon.name}</p>
                      <p className="jade-card__meta">
                        {getTypeLabel(weapon.type)} · 攻{atk} · Lv{weapon.level} · 使用
                        {weapon.usage}次
                      </p>
                    </div>
                    <span className="jade-card__action">{active ? '出战' : '选用'}</span>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <button type="button" className="btn btn--ghost btn--block" onClick={onBack}>
        返回
      </button>
    </section>
  )
}
