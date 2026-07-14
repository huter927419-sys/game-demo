import type { General } from '../types/game'
import { ShoreAtmosphere } from './ShoreAtmosphere'

interface GeneralDrawProps {
  general: General
  onContinue: () => void
}

export function GeneralDraw({ general, onContinue }: GeneralDrawProps) {
  return (
    <section className="screen draw draw--general">
      <ShoreAtmosphere />
      <p className="draw__step">第三步 · 仙将借力</p>
      <div className="general-card general-card--reveal">
        <div className="general-card__mist" aria-hidden="true" />
        <div className={`general-card__figure general-card__figure--${general.id}`} />
        <p className="general-card__name">{general.name}</p>
        <p className="general-card__native">本命 · {general.nativeWeapon}</p>
        <dl className="general-card__stats">
          <div className="general-card__stat general-card__stat--atk">
            <dt>攻</dt>
            <dd>{Math.round(general.multipliers.atk * 100)}%</dd>
          </div>
          <div className="general-card__stat general-card__stat--hp">
            <dt>命</dt>
            <dd>{Math.round(general.multipliers.hp * 100)}%</dd>
          </div>
          <div className="general-card__stat general-card__stat--def">
            <dt>防</dt>
            <dd>{Math.round(general.multipliers.def * 100)}%</dd>
          </div>
          <div className="general-card__stat general-card__stat--spi">
            <dt>灵</dt>
            <dd>{Math.round(general.multipliers.spi * 100)}%</dd>
          </div>
        </dl>
      </div>
      <p className="draw__hint">本场借力，战后离去。不进入仓库。</p>
      <button type="button" className="btn btn--primary btn--block" onClick={onContinue}>
        进入演武
      </button>
    </section>
  )
}
