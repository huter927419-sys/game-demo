import { useEffect, useState } from 'react'
import type { SyntheticEvent } from 'react'
import { getGeneralLore } from '../data/generals'
import {
  MANUAL_QUALITY_LABEL,
  MANUAL_REALM_LABEL,
  MANUAL_TRAIT_LABEL,
  getManualDef,
} from '../data/manuals'
import { getTypeLabel } from '../data/weapons'
import { characterLoadoutAsset, characterPosterAsset } from '../lib/assets'
import { unlockBattleSfx } from '../lib/battleSfx'
import { deriveRealm } from '../lib/manuals'
import type { General, OwnedManual, Weapon } from '../types/game'
import { BrandLogo } from './BrandLogo'
import { ShoreAtmosphere } from './ShoreAtmosphere'

type RevealStage = 'ally' | 'enemy' | 'ready'

interface GeneralRevealProps {
  ally: General
  enemy: General
  allyWeapon: Weapon
  enemyWeapon: Weapon
  manuals: OwnedManual[]
  selectedManualId: string
  onSelectManual: (manualId: string) => void
  onContinue: () => void
}

export function GeneralReveal({
  ally,
  enemy,
  allyWeapon,
  enemyWeapon,
  manuals,
  selectedManualId,
  onSelectManual,
  onContinue,
}: GeneralRevealProps) {
  const [stage, setStage] = useState<RevealStage>('ally')
  const [phase, setPhase] = useState<'mist' | 'unveil' | 'shown'>('mist')

  const typeManuals = manuals
    .map((owned) => {
      const def = getManualDef(owned.id)
      if (!def || def.weaponType !== allyWeapon.type) return null
      return { owned, def }
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))

  useEffect(() => {
    setPhase('mist')
    const unveil = window.setTimeout(() => setPhase('unveil'), 700)
    const shown = window.setTimeout(() => setPhase('shown'), 1900)
    return () => {
      window.clearTimeout(unveil)
      window.clearTimeout(shown)
    }
  }, [stage])

  useEffect(() => {
    if (stage === 'ready') return
    const auto = window.setTimeout(() => {
      setStage((current) => {
        if (current === 'ally') return 'enemy'
        if (current === 'enemy') return 'ready'
        return current
      })
    }, 3600)
    return () => window.clearTimeout(auto)
  }, [stage])

  const advance = () => {
    if (stage === 'ally') {
      setStage('enemy')
      return
    }
    if (stage === 'enemy') {
      setStage('ready')
      return
    }
    onContinue()
  }

  const selected = typeManuals.find((m) => m.owned.id === selectedManualId) ?? typeManuals[0]

  return (
    <section className="screen reveal">
      <ShoreAtmosphere />
      <div className="draw__brand">
        <BrandLogo size="nav" />
      </div>

      {stage !== 'ready' ? (
        <RevealPanel
          side={stage}
          general={stage === 'ally' ? ally : enemy}
          weapon={stage === 'ally' ? allyWeapon : enemyWeapon}
          phase={phase}
          onTap={advance}
        />
      ) : (
        <div className="reveal-ready">
          <p className="reveal-ready__label">仙将已至 · 启诀出战</p>
          <div className="reveal-ready__pair">
            <MiniGeneral general={ally} weapon={allyWeapon} side="ally" />
            <span className="reveal-ready__vs">VS</span>
            <MiniGeneral general={enemy} weapon={enemyWeapon} side="enemy" />
          </div>

          {selected ? (
            <div className="reveal-manual" aria-label="启诀">
              <p className="reveal-manual__eyebrow">
                {getTypeLabel(allyWeapon.type)}系兵诀 · 本场启用
              </p>
              <div className="reveal-manual__options" role="listbox" aria-label="可选兵诀">
                {typeManuals.map(({ owned, def }) => {
                  const active = owned.id === selected.owned.id
                  const realm = deriveRealm(owned)
                  return (
                    <button
                      key={owned.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={
                        active
                          ? 'reveal-manual__option reveal-manual__option--active'
                          : 'reveal-manual__option'
                      }
                      onClick={() => onSelectManual(owned.id)}
                    >
                      <span className="reveal-manual__name">《{def.name}》</span>
                      <span className="reveal-manual__meta">
                        {MANUAL_QUALITY_LABEL[owned.quality]} · {MANUAL_REALM_LABEL[realm]} ·{' '}
                        {MANUAL_TRAIT_LABEL[def.trait]}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          <p className="reveal-ready__hint">兵诀已启 · 分幕演武</p>
          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={() => {
              void unlockBattleSfx()
              onContinue()
            }}
          >
            进入演武
          </button>
        </div>
      )}

      {stage !== 'ready' ? (
        <button
          type="button"
          className="reveal-skip"
          onClick={() => {
            void unlockBattleSfx()
            onContinue()
          }}
        >
          略过揭晓
        </button>
      ) : null}
    </section>
  )
}

/** 本方制定出战图；对方固定本命海报 */
function generalPortraitSrc(
  side: 'ally' | 'enemy',
  generalId: string,
  weaponId: string,
): string {
  if (side === 'enemy') return characterPosterAsset(generalId)
  return characterLoadoutAsset(generalId, weaponId)
}

function onPortraitError(event: SyntheticEvent<HTMLImageElement>, generalId: string): void {
  const img = event.currentTarget
  const fallback = characterPosterAsset(generalId)
  if (!img.dataset.fallback) {
    img.dataset.fallback = '1'
    img.src = fallback
  }
}

interface RevealPanelProps {
  side: 'ally' | 'enemy'
  general: General
  weapon: Weapon
  phase: 'mist' | 'unveil' | 'shown'
  onTap: () => void
}

function RevealPanel({ side, general, weapon, phase, onTap }: RevealPanelProps) {
  const title = side === 'ally' ? '本方现将' : '对方现将'
  const sideLabel = side === 'ally' ? '制定出战' : '本命对阵'
  const lore = getGeneralLore(general.id)
  const weaponLine =
    side === 'ally' ? `制定 · ${weapon.name}` : `本命 · ${general.nativeWeapon}`

  return (
    <button
      type="button"
      className={`reveal-panel reveal-panel--${side} reveal-panel--${phase}`}
      onClick={onTap}
    >
      <p className="reveal-panel__step">{title}</p>

      <div className="reveal-stage">
        <div className="reveal-stage__mist" aria-hidden="true">
          <span className="reveal-stage__cloud reveal-stage__cloud--a" />
          <span className="reveal-stage__cloud reveal-stage__cloud--b" />
          <span className="reveal-stage__cloud reveal-stage__cloud--c" />
          <span className="reveal-stage__swirl" />
        </div>

        <img
          className="reveal-stage__poster"
          src={generalPortraitSrc(side, general.id, weapon.id)}
          alt={`${general.name} · ${weapon.name}`}
          onError={(e) => onPortraitError(e, general.id)}
        />

        <div className="reveal-stage__copy">
          <p className="reveal-stage__side">{sideLabel}</p>
          <p className="reveal-stage__name">{general.name}</p>
          <p className="reveal-stage__weapon">{weaponLine}</p>
          {side === 'ally' ? (
            <p className="reveal-stage__native">本命 · {general.nativeWeapon}</p>
          ) : null}
          <p className="reveal-stage__title">{lore.title}</p>
        </div>
      </div>

      <p className="reveal-panel__hint">
        {phase === 'mist' ? '仙气迷绕……' : phase === 'unveil' ? '身影渐显……' : '轻触继续'}
      </p>
    </button>
  )
}

function MiniGeneral({
  general,
  weapon,
  side,
}: {
  general: General
  weapon: Weapon
  side: 'ally' | 'enemy'
}) {
  return (
    <div className={`reveal-mini reveal-mini--${side}`}>
      <img
        className="reveal-mini__poster"
        src={generalPortraitSrc(side, general.id, weapon.id)}
        alt={`${general.name} · ${weapon.name}`}
        onError={(e) => onPortraitError(e, general.id)}
      />
      <p className="reveal-mini__name">{general.name}</p>
      <p className="reveal-mini__weapon">
        {side === 'ally' ? `制定 · ${weapon.name}` : `本命 · ${weapon.name}`}
      </p>
    </div>
  )
}
