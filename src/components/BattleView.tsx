import { useEffect, useRef } from 'react'
import { missionBackgroundForGeneral } from '../data/backgrounds'
import { getSkillsForWeapon } from '../data/skills'
import { AssetImage } from './AssetImage'
import {
  backgroundAsset,
  characterLoadoutAsset,
  characterPosterAsset,
  skillAsset,
  skillAssetFallback,
} from '../lib/assets'
import type { BattleAction, BattleEffect, Combatant, WeaponType } from '../types/game'

interface FloatingText {
  side: 'player' | 'enemy'
  effect: BattleEffect
  value: string
}

interface BattleCallout {
  actorName: string
  skillName: string
  effect: BattleEffect
  key: number
}

interface BattlePosterProps {
  player: Combatant
  enemy: Combatant
  highlightSide?: 'player' | 'enemy' | null
  impactSide?: 'player' | 'enemy' | null
  impactKey?: number
  floatingText?: FloatingText | null
  callout?: BattleCallout | null
  /** 本场启用兵诀，场匾旁示意 */
  manualName?: string
  mode?: 'banter' | 'fight'
}

/** 己方：制定出战立绘；敌方：本命海报 */
function fighterArtSrc(side: 'left' | 'right', generalId: string, weaponId: string): string {
  if (side === 'right') return characterPosterAsset(generalId)
  return characterLoadoutAsset(generalId, weaponId)
}

function onFighterArtError(
  event: React.SyntheticEvent<HTMLImageElement>,
  generalId: string,
): void {
  const img = event.currentTarget
  if (img.dataset.fallback) return
  img.dataset.fallback = '1'
  img.src = characterPosterAsset(generalId)
}

export function BattlePoster({
  player,
  enemy,
  highlightSide = null,
  impactSide = null,
  impactKey = 0,
  floatingText = null,
  callout = null,
  manualName,
  mode = 'fight',
}: BattlePosterProps) {
  const scene = missionBackgroundForGeneral(player.generalId)
  const bgSrc = backgroundAsset(scene.id)

  return (
    <div className="battle-stage" data-mode={mode}>
      <AssetImage className="battle-stage__bg" src={bgSrc} alt="" />
      <img
        className="battle-stage__range"
        src="/assets/atmosphere/mountains-soft.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
      <div className="battle-stage__veil" aria-hidden="true" />

      <img
        className="battle-stage__mist battle-stage__mist--far"
        src="/assets/atmosphere/mist-veil.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
      <img
        className="battle-stage__crane"
        src="/assets/atmosphere/crane-whiff.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
      <img
        className="battle-stage__mist battle-stage__mist--mid"
        src="/assets/atmosphere/mist-veil.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
      <div className="battle-stage__fog" aria-hidden="true">
        <span className="battle-stage__fog-bank battle-stage__fog-bank--a" />
        <span className="battle-stage__fog-bank battle-stage__fog-bank--b" />
        <span className="battle-stage__fog-bank battle-stage__fog-bank--c" />
      </div>
      <img
        className="battle-stage__mist battle-stage__mist--floor"
        src="/assets/atmosphere/mist-veil.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />

      <div className="battle-stage__ground" aria-hidden="true">
        <span className="battle-stage__ring" />
        <span className="battle-stage__ring battle-stage__ring--inner" />
      </div>

      <header className="battle-stage__plaque" aria-hidden="true">
        <span className="battle-stage__plaque-mark">武</span>
        <div className="battle-stage__plaque-copy">
          <p className="battle-stage__plaque-title">演武场</p>
          <p className="battle-stage__plaque-scene">
            {scene.name}
            {manualName ? ` · 《${manualName}》` : ''}
          </p>
        </div>
      </header>

      <img
        className="battle-stage__corner battle-stage__corner--tl"
        src="/assets/atmosphere/cloud-corner.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
      <img
        className="battle-stage__corner battle-stage__corner--tr"
        src="/assets/atmosphere/cloud-corner.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
      <img
        className="battle-stage__corner battle-stage__corner--bl"
        src="/assets/atmosphere/cloud-corner.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
      <img
        className="battle-stage__corner battle-stage__corner--br"
        src="/assets/atmosphere/cloud-corner.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
      <div className="battle-stage__frame" aria-hidden="true" />

      <div className="battle-hud-rails" aria-label="双方气血">
        <FighterGauge
          side="left"
          fighter={player}
          weaponLabel={`制定 · ${player.weapon.name}`}
          active={highlightSide === 'player'}
          float={floatingText?.side === 'player' ? floatingText : null}
        />
        <div className="battle-hud-rails__vs" aria-hidden="true">
          <span className="battle-hud-rails__seal">斗</span>
          <p className="battle-hud-rails__versus">对阵</p>
        </div>
        <FighterGauge
          side="right"
          fighter={enemy}
          weaponLabel={`本命 · ${enemy.weapon.name}`}
          active={highlightSide === 'enemy'}
          float={floatingText?.side === 'enemy' ? floatingText : null}
        />
      </div>

      <div className="battle-stage__arena" data-impact={impactKey || undefined}>
        <div
          className={[
            'battle-fighter',
            'battle-fighter--left',
            highlightSide === 'player' ? 'battle-fighter--active' : '',
            impactSide === 'player' ? 'battle-fighter--strike' : '',
            impactSide === 'enemy' ? 'battle-fighter--hurt' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span className="battle-fighter__shadow" aria-hidden="true" />
          <img
            className="battle-fighter__art"
            src={fighterArtSrc('left', player.generalId, player.weapon.id)}
            alt={player.name}
            decoding="async"
            onError={(e) => onFighterArtError(e, player.generalId)}
          />
        </div>
        <div
          className={[
            'battle-fighter',
            'battle-fighter--right',
            highlightSide === 'enemy' ? 'battle-fighter--active' : '',
            impactSide === 'enemy' ? 'battle-fighter--strike' : '',
            impactSide === 'player' ? 'battle-fighter--hurt' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span className="battle-fighter__shadow" aria-hidden="true" />
          <img
            className="battle-fighter__art"
            src={fighterArtSrc('right', enemy.generalId, enemy.weapon.id)}
            alt={enemy.name}
            decoding="async"
            onError={(e) => onFighterArtError(e, enemy.generalId)}
          />
        </div>
      </div>

      {callout ? (
        <div key={callout.key} className="battle-callout" data-effect={callout.effect}>
          <span className="battle-callout__scroll" aria-hidden="true" />
          <p className="battle-callout__actor">{callout.actorName}</p>
          <p className="battle-callout__skill">{callout.skillName}</p>
        </div>
      ) : null}

      <div className="battle-stage__haze" aria-hidden="true" />
      <img
        className="battle-stage__mist battle-stage__mist--front"
        src="/assets/atmosphere/mist-veil.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
    </div>
  )
}

function FighterGauge({
  fighter,
  side,
  weaponLabel,
  active,
  float,
}: {
  fighter: Combatant
  side: 'left' | 'right'
  weaponLabel: string
  active: boolean
  float: FloatingText | null
}) {
  const hpRatio = fighter.maxHp > 0 ? Math.max(0, Math.min(1, fighter.hp / fighter.maxHp)) : 0
  const low = hpRatio < 0.3 && hpRatio > 0
  const fillSrc = low
    ? '/assets/ui/hp-fill-crisis.png'
    : '/assets/ui/hp-fill-vital.png'
  const thumbSrc = fighterArtSrc(side, fighter.generalId, fighter.weapon.id)

  return (
    <div
      className={[
        'fg-gauge',
        `fg-gauge--${side}`,
        low ? 'fg-gauge--low' : '',
        active ? 'fg-gauge--active' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="fg-gauge__meta">
        <p className="fg-gauge__name">{fighter.name}</p>
        <p className="fg-gauge__sub">
          Lv{fighter.level} · {weaponLabel}
        </p>
      </div>

      {/*
        hp-rail.png already includes the left portrait socket + empty tray.
        Portrait and fill are layered into those sockets (geometry from asset).
      */}
      <div
        className="fg-gauge__rail"
        role="meter"
        aria-valuenow={fighter.hp}
        aria-valuemin={0}
        aria-valuemax={fighter.maxHp}
        aria-label={`${fighter.name} 气血`}
      >
        <div className="fg-gauge__portrait">
          <img
            className="fg-gauge__thumb"
            src={thumbSrc}
            alt=""
            decoding="async"
            onError={(e) => onFighterArtError(e, fighter.generalId)}
          />
        </div>

        <div className="fg-gauge__track">
          <div
            className="fg-gauge__fill-clip"
            style={{ width: `${hpRatio * 100}%` }}
          >
            <img
              className="fg-gauge__fill"
              src={fillSrc}
              alt=""
              decoding="async"
              /* Keep full-track texture width so clipping reveals a lifebar, not a shrink */
              style={{ width: `${100 / Math.max(hpRatio, 0.04)}%` }}
            />
          </div>
        </div>

        <img
          className="fg-gauge__frame"
          src="/assets/ui/hp-rail.png"
          alt=""
          decoding="async"
          aria-hidden="true"
        />
      </div>

      <p className="fg-gauge__hp">
        {fighter.hp}/{fighter.maxHp}
      </p>

      <div className="fg-gauge__float-slot">
        {float && (
          <span
            key={`${float.value}-${fighter.hp}`}
            className={`fg-gauge__float fg-gauge__float--${float.effect}`}
          >
            {float.value}
          </span>
        )}
      </div>
    </div>
  )
}

interface SkillTimelineProps {
  actions: BattleAction[]
  activeIndex: number
  compact?: boolean
  /** 本场启用兵诀名，画轴标题用 */
  manualTitle?: string
}

function scrollTrackToCard(track: HTMLElement, card: HTMLElement, durationMs: number) {
  const target = Math.max(
    0,
    Math.min(
      track.scrollWidth - track.clientWidth,
      card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2,
    ),
  )
  const start = track.scrollLeft
  const delta = target - start
  if (Math.abs(delta) < 1) {
    track.scrollLeft = target
    return
  }

  const startTime = performance.now()
  const easeOutCubic = (t: number) => 1 - (1 - t) ** 3

  let frame = 0
  const step = (now: number) => {
    const t = Math.min(1, (now - startTime) / durationMs)
    track.scrollLeft = start + delta * easeOutCubic(t)
    if (t < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
  return () => cancelAnimationFrame(frame)
}

export function SkillTimeline({
  actions,
  activeIndex,
  compact = false,
  manualTitle,
}: SkillTimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const cancelScrollRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const track = trackRef.current
    if (!track || activeIndex < 0) return
    const card = track.children[activeIndex] as HTMLElement | undefined
    if (!card) return

    cancelScrollRef.current?.()
    cancelScrollRef.current = scrollTrackToCard(track, card, 360) ?? null
    return () => cancelScrollRef.current?.()
  }, [activeIndex])

  const panels = actions.map((action, index) => {
    const isActive = index === activeIndex
    const isPast = index < activeIndex
    const skillIndex =
      getSkillsForWeapon(action.skillType as WeaponType).find(
        (s) => s.name === action.skillName,
      )?.index ?? 1
    const effectLabel =
      action.effect === 'heal'
        ? `+${action.heal}`
        : action.effect === 'dodge'
          ? '闪'
          : action.effect === 'block'
            ? `御${action.damage}`
            : action.effect === 'crit'
              ? `暴${action.damage}`
              : `${action.damage}`

    return (
      <article
        key={`${action.round}-${index}-${action.skillName}`}
        className={[
          compact ? 'skill-panel' : 'skill-slip',
          !compact && isActive ? 'skill-slip--active' : '',
          !compact && isPast ? 'skill-slip--past' : '',
          compact && isActive ? 'skill-panel--active' : '',
          compact && isPast ? 'skill-panel--past' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        data-effect={action.effect}
        aria-current={isActive ? 'true' : undefined}
      >
        <div className={compact ? 'skill-panel__art' : 'skill-slip__art'}>
          <AssetImage
            className={compact ? 'skill-panel__img' : 'skill-slip__img'}
            src={skillAsset(action.skillType as WeaponType, skillIndex)}
            alt={action.skillName}
            onError={(e) => {
              const img = e.currentTarget
              const fallback = skillAssetFallback(action.skillType as WeaponType, skillIndex)
              if (!img.src.endsWith('.svg')) {
                img.src = fallback
              }
            }}
          />
        </div>
        <div className={compact ? 'skill-panel__body' : 'skill-slip__body'}>
          <h3 className={compact ? 'skill-panel__name' : 'skill-slip__name'}>
            {action.skillName}
          </h3>
          <p
            className={
              compact
                ? `skill-panel__result skill-panel__result--${action.effect}`
                : `skill-slip__result skill-slip__result--${action.effect}`
            }
          >
            {effectLabel}
          </p>
        </div>
      </article>
    )
  })

  if (compact) {
    return (
      <div className="skill-scrollway" aria-label="招式画轴">
        <span className="skill-scrollway__rod skill-scrollway__rod--start" aria-hidden="true" />
        <div className="skill-scrollway__sheet">
          <header className="skill-scrollway__head">
            <p className="skill-scrollway__title">
              {manualTitle ? `《${manualTitle}》` : '招式画轴'}
            </p>
            <p className="skill-scrollway__count">
              {Math.min(Math.max(activeIndex + 1, 0), actions.length)}
              <span>/</span>
              {actions.length}
            </p>
          </header>
          <div className="skill-scrollway__track" ref={trackRef}>
            {panels}
          </div>
        </div>
        <span className="skill-scrollway__rod skill-scrollway__rod--end" aria-hidden="true" />
      </div>
    )
  }

  return (
    <div className="skill-timeline">
      <div className="skill-timeline__track" ref={trackRef}>
        {panels}
      </div>
    </div>
  )
}

interface BattleHudProps {
  round: number
  totalRounds: number
  speed: 1 | 2
  playing: boolean
  /** banter：开战对辞；fight：交锋 */
  mode?: 'banter' | 'fight'
  /** 开战且至少过完一合后才可略过 */
  canSkip?: boolean
  onToggleSpeed: () => void
  onSkip: () => void
}

export function BattleHud({
  round,
  totalRounds,
  speed,
  playing,
  mode = 'fight',
  canSkip = false,
  onToggleSpeed,
  onSkip,
}: BattleHudProps) {
  return (
    <header className="battle-hud">
      <div className="battle-hud__lead">
        <span className="battle-hud__eyebrow">
          {mode === 'banter' ? '仙缘对辞' : '仙门演武'}
        </span>
        <span className="battle-hud__round">
          {mode === 'banter' ? '锋未交' : `第 ${round || 1}/${totalRounds} 合`}
        </span>
      </div>
      <div className="battle-hud__mid" aria-hidden="true">
        <span className="battle-hud__glyph">演</span>
        <span className="battle-hud__status">
          {mode === 'banter' ? '话本流演' : playing ? '仙气流转' : '气定神闲'}
        </span>
      </div>
      <div className="battle-hud__controls">
        {mode === 'fight' ? (
          <>
            <button type="button" className="btn btn--tiny" onClick={onToggleSpeed}>
              速 ×{speed}
            </button>
            {canSkip ? (
              <button type="button" className="btn btn--tiny" onClick={onSkip}>
                略过至结果
              </button>
            ) : null}
          </>
        ) : null}
      </div>
    </header>
  )
}
