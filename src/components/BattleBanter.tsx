import { useEffect, useRef, useState } from 'react'
import type { BanterLine, BanterScript } from '../types/banter'
import type { General, Weapon } from '../types/game'
import { characterLoadoutAsset, characterPosterAsset } from '../lib/assets'

const LINE_INTERVAL_MS = 1000

interface BattleBanterProps {
  loading: boolean
  script: BanterScript | null
  error: string | null
  ally: General
  enemy: General
  allyWeapon: Weapon
  enemyWeapon: Weapon
  allyManualName: string
  /** 话本播完，进入交锋 */
  onFinished: () => void
}

export function BattleBanter({
  loading,
  script,
  error,
  ally,
  enemy,
  allyWeapon,
  enemyWeapon,
  allyManualName,
  onFinished,
}: BattleBanterProps) {
  const [index, setIndex] = useState(0)
  const lines = script?.lines ?? []
  const line: BanterLine | null = lines[index] ?? null
  const finishedRef = useRef(false)
  const onFinishedRef = useRef(onFinished)
  onFinishedRef.current = onFinished

  useEffect(() => {
    setIndex(0)
    finishedRef.current = false
  }, [script])

  // 每秒自动下翻；末句后再停 1 秒开战
  useEffect(() => {
    if (loading || finishedRef.current) return
    if (!lines.length) {
      finishedRef.current = true
      onFinishedRef.current()
      return
    }

    const timer = window.setTimeout(() => {
      if (index >= lines.length - 1) {
        finishedRef.current = true
        onFinishedRef.current()
        return
      }
      setIndex((n) => n + 1)
    }, LINE_INTERVAL_MS)

    return () => window.clearTimeout(timer)
  }, [loading, lines.length, index])

  const speakerGeneral = line?.side === 'enemy' ? enemy : ally
  const speakerWeapon = line?.side === 'enemy' ? enemyWeapon : allyWeapon
  const portrait =
    line?.side === 'enemy'
      ? characterPosterAsset(speakerGeneral.id)
      : characterLoadoutAsset(speakerGeneral.id, speakerWeapon.id)

  return (
    <div className="battle-banter" aria-live="polite">
      <header className="battle-banter__head">
        <p className="battle-banter__eyebrow">演武话本</p>
        <p className="battle-banter__manual">启《{allyManualName}》</p>
      </header>

      <div className="battle-banter__stage">
        {loading ? (
          <div className="battle-banter__loading">
            <span className="battle-banter__pulse" aria-hidden="true" />
            <p>仙将对辞中……</p>
          </div>
        ) : error && !line ? (
          <div className="battle-banter__loading">
            <p>{error}</p>
            <p className="battle-banter__hint">即将开战</p>
          </div>
        ) : line ? (
          <>
            <div
              className={`battle-banter__speaker battle-banter__speaker--${line.side}`}
              key={`${index}-${line.text}`}
            >
              <img
                className="battle-banter__avatar"
                src={portrait}
                alt=""
                onError={(e) => {
                  e.currentTarget.src = characterPosterAsset(speakerGeneral.id)
                }}
              />
              <div className="battle-banter__bubble">
                <p className="battle-banter__name">
                  <span className="battle-banter__seal" aria-hidden="true">
                    {line.side === 'ally' ? '己' : '敌'}
                  </span>
                  {line.speaker}
                </p>
                <p className="battle-banter__text">{line.text}</p>
              </div>
            </div>
            <ol className="battle-banter__dots" aria-hidden="true">
              {lines.map((_, i) => (
                <li
                  key={i}
                  className={
                    i === index
                      ? 'battle-banter__dot battle-banter__dot--active'
                      : i < index
                        ? 'battle-banter__dot battle-banter__dot--done'
                        : 'battle-banter__dot'
                  }
                />
              ))}
            </ol>
            <p className="battle-banter__hint">自动下翻 · 间隔一秒</p>
          </>
        ) : null}
      </div>

      <div className="battle-banter__actions">
        {!loading && script?.source === 'deepseek' ? (
          <span className="battle-banter__source">DeepSeek 话本</span>
        ) : !loading ? (
          <span className="battle-banter__source">本地话本</span>
        ) : (
          <span className="battle-banter__source">撰辞中</span>
        )}
      </div>
    </div>
  )
}
