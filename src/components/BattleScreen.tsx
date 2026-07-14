import { useEffect, useRef, useState } from 'react'
import {
  buildEnemyCombatant,
  buildPlayerCombatant,
  simulateBattle,
} from '../lib/combat'
import { buildBanterSide } from '../lib/banterContext'
import { playBattleSfx, unlockBattleSfx } from '../lib/battleSfx'
import { fetchBattleBanter } from '../services/banterApi'
import type { BanterScript } from '../types/banter'
import type {
  BattleResult,
  Combatant,
  General,
  ManualDef,
  OwnedManual,
  PlayerStats,
  Weapon,
} from '../types/game'
import { BattleBanter } from './BattleBanter'
import { BattleHud, BattlePoster, SkillTimeline } from './BattleView'

type BattlePhase = 'banter' | 'fight'

interface BattleScreenProps {
  playerStats: PlayerStats
  ally: General
  enemy: General
  playerWeapon: Weapon
  enemyWeapon: Weapon
  playerManual: { def: ManualDef; owned: OwnedManual }
  enemyManual: { def: ManualDef; owned: OwnedManual }
  onComplete: (result: BattleResult, playerCombatant: Combatant, enemyCombatant: Combatant) => void
}

export function BattleScreen({
  playerStats,
  ally,
  enemy,
  playerWeapon,
  enemyWeapon,
  playerManual,
  enemyManual,
  onComplete,
}: BattleScreenProps) {
  const [phase, setPhase] = useState<BattlePhase>('banter')
  const [banterLoading, setBanterLoading] = useState(true)
  const [banterError, setBanterError] = useState<string | null>(null)
  const [banterScript, setBanterScript] = useState<BanterScript | null>(null)

  // 只模拟一次，避免父级存档回写导致重掷战局
  const [result] = useState(() => {
    const playerC = buildPlayerCombatant(ally, playerWeapon, playerStats, playerManual)
    const enemyC = buildEnemyCombatant(enemy, enemyWeapon, playerStats, enemyManual)
    return simulateBattle(playerC, enemyC, playerManual, enemyManual)
  })

  const [playerCombatant, setPlayerCombatant] = useState(() =>
    buildPlayerCombatant(ally, playerWeapon, playerStats, playerManual),
  )
  const [enemyCombatant, setEnemyCombatant] = useState(() =>
    buildEnemyCombatant(enemy, enemyWeapon, playerStats, enemyManual),
  )
  const [activeIndex, setActiveIndex] = useState(-1)
  const [speed, setSpeed] = useState<1 | 2>(1)
  const [playing, setPlaying] = useState(false)
  const [finished, setFinished] = useState(false)
  const [impactTick, setImpactTick] = useState(0)
  const [shake, setShake] = useState(false)
  const completedRef = useRef(false)
  const finishSfxRef = useRef(false)
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useEffect(() => {
    void unlockBattleSfx()
  }, [])

  useEffect(() => {
    let cancelled = false
    setBanterLoading(true)
    setBanterError(null)

    const allyCtx = buildBanterSide(ally, playerWeapon, playerManual.def.name)
    const enemyCtx = buildBanterSide(enemy, enemyWeapon, enemyManual.def.name, {
      nativeForced: true,
    })

    fetchBattleBanter(allyCtx, enemyCtx)
      .then((script) => {
        if (cancelled) return
        setBanterScript(script)
      })
      .catch(() => {
        if (cancelled) return
        setBanterError('话本稍迟 · 可直接开战')
        setBanterScript({
          source: 'fallback',
          lines: [
            {
              side: 'ally',
              speaker: ally.name,
              text: `启《${playerManual.def.name}》，便与你一分高下。`,
            },
            {
              side: 'enemy',
              speaker: enemy.name,
              text: `${enemyWeapon.name}已亮，少废话。`,
            },
          ],
        })
      })
      .finally(() => {
        if (!cancelled) setBanterLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [ally, enemy, playerWeapon, enemyWeapon, playerManual.def.name, enemyManual.def.name])

  const beginFight = () => {
    void unlockBattleSfx().then(() => playBattleSfx('start'))
    setPhase('fight')
    setPlaying(true)
  }

  const applyFinalHp = () => {
    let playerHp = playerCombatant.maxHp
    let enemyHp = enemyCombatant.maxHp
    for (const action of result.actions) {
      if (action.actorSide === 'player') {
        playerHp = action.actorHpAfter
        enemyHp = action.targetHpAfter
      } else {
        enemyHp = action.actorHpAfter
        playerHp = action.targetHpAfter
      }
    }
    const nextPlayer = { ...playerCombatant, hp: playerHp }
    const nextEnemy = { ...enemyCombatant, hp: enemyHp }
    setPlayerCombatant(nextPlayer)
    setEnemyCombatant(nextEnemy)
    setActiveIndex(result.actions.length - 1)
    setPlaying(false)
    setFinished(true)
    setPhase('fight')
    return { nextPlayer, nextEnemy }
  }

  /** 开战且至少过完一合后，可略过余战直达战果 */
  const skipToResult = () => {
    if (completedRef.current) return
    if (phase !== 'fight') return
    const round = result.actions[activeIndex]?.round ?? 0
    if (round < 2) return
    const { nextPlayer, nextEnemy } = applyFinalHp()
    if (!finishSfxRef.current) {
      finishSfxRef.current = true
      playBattleSfx(result.playerWon ? 'win' : 'lose')
    }
    completedRef.current = true
    onCompleteRef.current(result, nextPlayer, nextEnemy)
  }

  useEffect(() => {
    if (phase !== 'fight' || activeIndex < 0) return
    const action = result.actions[activeIndex]
    if (!action) return
    playBattleSfx(action.effect)
  }, [activeIndex, phase, result.actions])

  useEffect(() => {
    if (!finished || finishSfxRef.current) return
    finishSfxRef.current = true
    playBattleSfx(result.playerWon ? 'win' : 'lose')
  }, [finished, result.playerWon])

  useEffect(() => {
    if (impactTick <= 0) return
    setShake(false)
    const id = window.requestAnimationFrame(() => setShake(true))
    const clear = window.setTimeout(() => setShake(false), 480)
    return () => {
      window.cancelAnimationFrame(id)
      window.clearTimeout(clear)
    }
  }, [impactTick])

  useEffect(() => {
    if (phase !== 'fight' || !playing || finished) return

    if (activeIndex >= result.actions.length - 1) {
      setPlaying(false)
      setFinished(true)
      return
    }

    const delay = speed === 2 ? 480 : 980
    const timer = window.setTimeout(() => {
      const next = activeIndex + 1
      const action = result.actions[next]
      if (!action) return

      if (action.actorSide === 'player') {
        setPlayerCombatant((prev) => ({ ...prev, hp: action.actorHpAfter }))
        setEnemyCombatant((prev) => ({ ...prev, hp: action.targetHpAfter }))
      } else {
        setEnemyCombatant((prev) => ({ ...prev, hp: action.actorHpAfter }))
        setPlayerCombatant((prev) => ({ ...prev, hp: action.targetHpAfter }))
      }
      setActiveIndex(next)
      setImpactTick((n) => n + 1)
    }, delay)

    return () => window.clearTimeout(timer)
  }, [activeIndex, finished, phase, playing, result.actions, speed])

  useEffect(() => {
    if (!finished || completedRef.current) return
    const timer = window.setTimeout(() => {
      if (completedRef.current) return
      completedRef.current = true
      onCompleteRef.current(result, playerCombatant, enemyCombatant)
    }, 2200)
    return () => window.clearTimeout(timer)
  }, [enemyCombatant, finished, playerCombatant, result])

  const currentRound = result.actions[activeIndex]?.round ?? 0
  const activeAction = activeIndex >= 0 ? result.actions[activeIndex] : null
  const canSkip = phase === 'fight' && !finished && currentRound >= 2

  return (
    <section className="battle-screen battle-screen--cinema">
      <div
        className={[
          'battle-cinema',
          phase === 'banter' ? 'battle-cinema--banter' : '',
          shake && activeAction ? 'battle-cinema--impact' : '',
          shake && activeAction ? `battle-cinema--${activeAction.effect}` : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <BattleHud
          round={phase === 'banter' ? 0 : currentRound}
          totalRounds={result.totalRounds}
          speed={speed}
          playing={phase === 'fight' && playing && !finished}
          mode={phase}
          canSkip={canSkip}
          onToggleSpeed={() => {
            void unlockBattleSfx()
            setSpeed((s) => (s === 1 ? 2 : 1))
          }}
          onSkip={() => {
            void unlockBattleSfx()
            skipToResult()
          }}
        />

        <div className="battle-cinema__stage-wrap">
          <BattlePoster
            player={playerCombatant}
            enemy={enemyCombatant}
            mode={phase}
            manualName={playerManual.def.name}
            highlightSide={phase === 'fight' ? (activeAction?.actorSide ?? null) : null}
            impactSide={
              phase === 'fight' && shake ? (activeAction?.actorSide ?? null) : null
            }
            impactKey={impactTick}
            floatingText={
              phase === 'fight' && activeAction
                ? {
                    side: activeAction.actorSide === 'player' ? 'enemy' : 'player',
                    effect: activeAction.effect,
                    value:
                      activeAction.effect === 'heal'
                        ? `+${activeAction.heal}`
                        : activeAction.effect === 'dodge'
                          ? '闪避'
                          : `-${activeAction.damage}`,
                  }
                : null
            }
            callout={
              phase === 'fight' && activeAction
                ? {
                    actorName: activeAction.actorName,
                    skillName: activeAction.skillName,
                    effect: activeAction.effect,
                    key: impactTick,
                  }
                : null
            }
          />
        </div>

        <div className="battle-cinema__dock">
          {phase === 'banter' ? (
            <BattleBanter
              loading={banterLoading}
              script={banterScript}
              error={banterError}
              ally={ally}
              enemy={enemy}
              allyWeapon={playerWeapon}
              enemyWeapon={enemyWeapon}
              allyManualName={playerManual.def.name}
              onFinished={beginFight}
            />
          ) : (
            <SkillTimeline
              actions={result.actions}
              activeIndex={activeIndex}
              compact
              manualTitle={playerManual.def.name}
            />
          )}
        </div>

        <p className="battle-cinema__footer">
          {phase === 'banter'
            ? '仙缘对辞 · 话本自动下翻'
            : finished
              ? result.playerWon
                ? `以《${playerManual.def.name}》破敌 · 胜负已分`
                : `不敌 · 《${playerManual.def.name}》锋芒犹在`
              : playing
                ? `演武场中 · 启《${playerManual.def.name}》`
                : '气定神闲'}
        </p>
      </div>
    </section>
  )
}
