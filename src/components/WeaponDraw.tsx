import { BAG_UNLOCK_PLAYER_LEVEL, canUseWeaponBag } from '../lib/inventory'
import { getQualityLabel, getTypeLabel, getWeaponImage } from '../data/weapons'
import type { Weapon } from '../types/game'
import { BrandLogo } from './BrandLogo'
import { ShoreAtmosphere } from './ShoreAtmosphere'

interface WeaponDrawProps {
  weapon: Weapon
  playerLevel: number
  onContinue: () => void
}

export function WeaponDraw({ weapon, playerLevel, onContinue }: WeaponDrawProps) {
  const bagOpen = canUseWeaponBag(playerLevel)

  return (
    <section className="screen draw draw--weapon">
      <ShoreAtmosphere />
      <div className="draw__brand">
        <BrandLogo size="nav" />
      </div>
      <p className="draw__step">第二步 · 气运匹配仙兵</p>
      <div className="jade-card jade-card--reveal jade-card--tall" data-quality={weapon.quality}>
        <p className="jade-card__quality">{getQualityLabel(weapon.quality)}</p>
        <div className="jade-card__art jade-card__art--photo">
          <img
            src={getWeaponImage(weapon)}
            alt={weapon.name}
            onError={(e) => {
              e.currentTarget.onerror = null
              e.currentTarget.src = getWeaponImage(weapon.type)
            }}
          />
        </div>
        <p className="jade-card__name">{weapon.name}</p>
        <p className="jade-card__meta">
          {getTypeLabel(weapon.type)} · 攻击 {weapon.atk} · 暂无级别
        </p>
      </div>
      <p className="draw__hint">
        {bagOpen
          ? '气运匹配借兵，暂无级别。战后开光有级可入库；亦可改用自有仙兵出战。'
          : `三级以下仅靠气运匹配借兵一战。达 ${BAG_UNLOCK_PLAYER_LEVEL} 级（当前 Lv${playerLevel}）可收纳并养成。`}
      </p>
      <button type="button" className="btn btn--primary btn--block" onClick={onContinue}>
        迎请仙将
      </button>
    </section>
  )
}
