import { FORTUNE_WEAPON_HINT, getFortune } from '../data/fortune'
import type { FortuneLevel } from '../types/game'
import { BrandLogo } from './BrandLogo'
import { ShoreAtmosphere } from './ShoreAtmosphere'

interface FortuneDrawProps {
  level: FortuneLevel
  onContinue: () => void
}

export function FortuneDraw({ level, onContinue }: FortuneDrawProps) {
  const fortune = getFortune(level)

  return (
    <section className="screen draw draw--fortune">
      <ShoreAtmosphere />
      <div className="draw__brand">
        <BrandLogo size="nav" />
      </div>
      <p className="draw__step">第一步 · 气运感应</p>
      <div className={`fortune-card fortune-card--reveal fortune-card--${level}`}>
        <p className="fortune-card__label">气运</p>
        <p className="fortune-card__value">{fortune.label}</p>
        <p className="fortune-card__desc">{fortune.description}</p>
        <p className="fortune-card__match">{FORTUNE_WEAPON_HINT[level]}</p>
      </div>
      <p className="draw__hint">气运匹配对应品质仙兵，不直接增伤。</p>
      <button type="button" className="btn btn--primary btn--block" onClick={onContinue}>
        感应仙兵
      </button>
    </section>
  )
}
