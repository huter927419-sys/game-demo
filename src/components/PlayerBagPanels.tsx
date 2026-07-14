import { useMemo, useState } from 'react'
import { getQualityLabel, getTypeLabel, getWeaponImage } from '../data/weapons'
import {
  BAG_SLOT_COUNT,
  BAG_UNLOCK_PLAYER_LEVEL,
  bagUnlockHint,
  canUseWeaponBag,
  effectiveWeaponAtk,
} from '../lib/inventory'
import { expToNextLevel } from '../lib/player'
import type { PlayerStats, Weapon } from '../types/game'
import { BrandLogo } from './BrandLogo'

interface BagSectionProps {
  playerLevel: number
  weapons: Weapon[]
  activeWeaponId: string | null
  onSelectWeapon: (id: string) => void
}

function BagSection({
  playerLevel,
  weapons,
  activeWeaponId,
  onSelectWeapon,
}: BagSectionProps) {
  const [showEmptySlots, setShowEmptySlots] = useState(false)
  const active = weapons.find((w) => w.id === activeWeaponId)
  const unlocked = canUseWeaponBag(playerLevel)

  const slots = useMemo(() => {
    const filled = weapons.slice(0, BAG_SLOT_COUNT).map((weapon, index) => ({
      index,
      weapon,
    }))
    if (!showEmptySlots && filled.length > 0) return filled

    const emptyCount = Math.max(0, BAG_SLOT_COUNT - filled.length)
    const empties = Array.from({ length: emptyCount }, (_, i) => ({
      index: filled.length + i,
      weapon: null as Weapon | null,
    }))

    if (!showEmptySlots && filled.length === 0) {
      return empties.slice(0, 4)
    }

    return [...filled, ...empties]
  }, [weapons, showEmptySlots])

  return (
    <section className="player-bag">
      <header className="player-bag__head">
        <p className="player-bag__seal" aria-hidden="true">
          囊
        </p>
        <div>
          <h3 className="player-bag__title">兵囊</h3>
          <p className="player-bag__meta">
            {weapons.length}/{BAG_SLOT_COUNT} 格 · {bagUnlockHint(playerLevel)}
          </p>
        </div>
      </header>

      {!unlocked ? (
        <div className="bag-locked">
          <p className="bag-locked__title">收纳未开 · 仅可观览</p>
          <p className="bag-locked__desc">
            需修行达到 Lv{BAG_UNLOCK_PLAYER_LEVEL}（当前 Lv{playerLevel}）后方可选用出战。
          </p>
        </div>
      ) : null}

      {unlocked && active ? (
        <div className="bag-equipped" data-quality={active.quality}>
          <p className="bag-equipped__label">出阵中</p>
          <p className="bag-equipped__name">{active.name}</p>
          <p className="bag-equipped__meta">
            {getQualityLabel(active.quality)} · {getTypeLabel(active.type)} · 攻
            {effectiveWeaponAtk(active, playerLevel)} · Lv{active.level} · 使用
            {active.usage}次
          </p>
        </div>
      ) : null}

      <div className="bag-slot-toolbar">
        <button
          type="button"
          className={showEmptySlots ? 'bag-slot-toggle bag-slot-toggle--on' : 'bag-slot-toggle'}
          onClick={() => setShowEmptySlots((v) => !v)}
        >
          {showEmptySlots ? '仅显有物' : '显空格'}
        </button>
      </div>

      <ul className={unlocked ? 'bag-grid' : 'bag-grid bag-grid--locked'} aria-label="背包格子">
        {slots.map((slot) => {
          const weapon = slot.weapon
          if (!weapon) {
            return (
              <li key={`empty-${slot.index}`} className="bag-slot bag-slot--empty">
                <span className="bag-slot__index">{slot.index + 1}</span>
                <span className="bag-slot__empty-label">空</span>
              </li>
            )
          }

          const equipped = weapon.id === activeWeaponId
          const atk = effectiveWeaponAtk(weapon, playerLevel)

          return (
            <li key={weapon.id}>
              <button
                type="button"
                data-quality={weapon.quality}
                className={
                  equipped
                    ? 'bag-slot bag-slot--filled bag-slot--active'
                    : 'bag-slot bag-slot--filled'
                }
                disabled={!unlocked}
                onClick={() => {
                  if (unlocked) onSelectWeapon(weapon.id)
                }}
                title={
                  unlocked
                    ? equipped
                      ? '出阵中'
                      : '点击装备'
                    : '收纳未开，暂不可选用'
                }
              >
                <span className="bag-slot__index">{slot.index + 1}</span>
                <div className="bag-slot__art bag-slot__art--photo">
                  <img
                    src={getWeaponImage(weapon)}
                    alt=""
                    onError={(e) => {
                      e.currentTarget.onerror = null
                      e.currentTarget.src = getWeaponImage(weapon.type)
                    }}
                  />
                </div>
                <p className="bag-slot__name">{weapon.name}</p>
                <p className="bag-slot__meta">
                  {getQualityLabel(weapon.quality)} · Lv{weapon.level}
                </p>
                <p className="bag-slot__atk">攻{atk}</p>
                {equipped ? <span className="bag-slot__badge">出阵</span> : null}
              </button>
            </li>
          )
        })}
      </ul>

      {weapons.length === 0 ? (
        <p className="home-panel__empty">
          {unlocked
            ? '尚无仙兵。气运匹配借兵战后开光有级后收入格中。'
            : '格子已备，待修行开仓后再收纳仙兵。'}
        </p>
      ) : null}
    </section>
  )
}

interface PlayerPanelProps {
  player: PlayerStats
  weapons: Weapon[]
  activeWeaponId: string | null
  onSelectWeapon: (id: string) => void
}

export function PlayerPanel({
  player,
  weapons,
  activeWeaponId,
  onSelectWeapon,
}: PlayerPanelProps) {
  const need = expToNextLevel(player.level)
  const expRatio = Math.min(1, player.exp / need)

  return (
    <div className="home-panel player-panel">
      <img
        className="panel-ornament panel-ornament--br"
        src="/assets/atmosphere/cloud-corner.png"
        alt=""
        width={160}
        height={160}
        decoding="async"
        aria-hidden="true"
      />

      <header className="cultivation-banner">
        <div className="cultivation-banner__mark" aria-hidden="true">
          修
        </div>
        <div className="cultivation-banner__copy">
          <div className="cultivation-banner__brand">
            <BrandLogo size="panel" />
            <div>
              <p className="panel-head__eyebrow">修行</p>
              <h2 className="cultivation-banner__title">行者 · Lv{player.level}</h2>
            </div>
          </div>
          <p className="cultivation-banner__verse">
            {canUseWeaponBag(player.level)
              ? '收纳已开 · 可择囊中仙兵出阵'
              : `未满 Lv${BAG_UNLOCK_PLAYER_LEVEL} · 尚凭气运借兵`}
          </p>
        </div>
      </header>

      <div className="cultivation-exp" aria-label="经验进度">
        <div className="cultivation-exp__meta">
          <span>道行</span>
          <span>
            {player.exp}/{need}
          </span>
        </div>
        <div className="exp-bar">
          <span className="exp-bar__fill" style={{ width: `${expRatio * 100}%` }} />
        </div>
      </div>

      <dl className="attr-grid cultivation-attrs">
        <div className="attr-grid__item attr-grid__item--hp">
          <dt>气血</dt>
          <dd>{player.maxHp}</dd>
        </div>
        <div className="attr-grid__item attr-grid__item--atk">
          <dt>攻击</dt>
          <dd>{player.atk}</dd>
        </div>
        <div className="attr-grid__item attr-grid__item--def">
          <dt>防御</dt>
          <dd>{player.def}</dd>
        </div>
        <div className="attr-grid__item attr-grid__item--spi">
          <dt>灵力</dt>
          <dd>{player.spi}</dd>
        </div>
        <div className="attr-grid__item attr-grid__item--luck">
          <dt>气运</dt>
          <dd>{player.luck}</dd>
        </div>
        <div className="attr-grid__item attr-grid__item--gold">
          <dt>银子</dt>
          <dd>{player.gold}</dd>
        </div>
      </dl>

      <BagSection
        playerLevel={player.level}
        weapons={weapons}
        activeWeaponId={activeWeaponId}
        onSelectWeapon={onSelectWeapon}
      />
    </div>
  )
}
