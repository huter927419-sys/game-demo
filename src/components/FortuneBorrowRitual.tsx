import { useEffect, useRef, useState } from 'react'
import { FORTUNE_WEAPON_HINT, FORTUNES, getFortune } from '../data/fortune'
import type { FortuneLevel } from '../types/game'

const FLASH_LABELS = FORTUNES.map((f) => f.label)
const COMPUTE_MS = 2800
const HOLD_MS = 2000
const FLASH_INTERVAL_MS = 90

interface FortuneBorrowRitualProps {
  currentFortune: FortuneLevel | null
  busy: boolean
  onBorrow: () => Promise<FortuneLevel | null>
}

type RitualPhase = 'idle' | 'computing' | 'reveal'

export function FortuneBorrowRitual({
  currentFortune,
  busy,
  onBorrow,
}: FortuneBorrowRitualProps) {
  const [phase, setPhase] = useState<RitualPhase>('idle')
  const [flashIndex, setFlashIndex] = useState(0)
  const [lastResult, setLastResult] = useState<FortuneLevel | null>(currentFortune)
  const resultRef = useRef<FortuneLevel | null>(null)
  const computeTimerRef = useRef<number | null>(null)
  const holdTimerRef = useRef<number | null>(null)
  const flashTimerRef = useRef<number | null>(null)

  const clearTimers = () => {
    if (computeTimerRef.current != null) {
      window.clearTimeout(computeTimerRef.current)
      computeTimerRef.current = null
    }
    if (holdTimerRef.current != null) {
      window.clearTimeout(holdTimerRef.current)
      holdTimerRef.current = null
    }
    if (flashTimerRef.current != null) {
      window.clearInterval(flashTimerRef.current)
      flashTimerRef.current = null
    }
  }

  useEffect(() => () => clearTimers(), [])

  useEffect(() => {
    if (phase === 'idle' && currentFortune) {
      setLastResult(currentFortune)
    }
  }, [currentFortune, phase])

  useEffect(() => {
    if (phase !== 'computing') {
      if (flashTimerRef.current != null) {
        window.clearInterval(flashTimerRef.current)
        flashTimerRef.current = null
      }
      return
    }

    flashTimerRef.current = window.setInterval(() => {
      setFlashIndex((i) => (i + 1) % FLASH_LABELS.length)
    }, FLASH_INTERVAL_MS)

    return () => {
      if (flashTimerRef.current != null) {
        window.clearInterval(flashTimerRef.current)
        flashTimerRef.current = null
      }
    }
  }, [phase])

  const returnToIdle = (result: FortuneLevel | null) => {
    if (result) setLastResult(result)
    setPhase('idle')
    resultRef.current = null
  }

  const startRitual = async () => {
    if (busy || phase !== 'idle') return

    clearTimers()
    setPhase('computing')
    setFlashIndex(0)
    resultRef.current = null

    const startedAt = Date.now()
    const fortune = await onBorrow()
    resultRef.current = fortune

    if (!fortune) {
      setPhase('idle')
      return
    }

    const remaining = Math.max(0, COMPUTE_MS - (Date.now() - startedAt))
    computeTimerRef.current = window.setTimeout(() => {
      const result = resultRef.current
      if (!result) {
        setPhase('idle')
        return
      }
      setLastResult(result)
      setPhase('reveal')
      holdTimerRef.current = window.setTimeout(() => {
        returnToIdle(result)
      }, HOLD_MS)
    }, remaining)
  }

  const lastInfo = lastResult ? getFortune(lastResult) : null
  const ringClass =
    phase === 'computing'
      ? 'fortune-ring fortune-ring--flash'
      : phase === 'reveal' && lastResult
        ? `fortune-ring fortune-ring--${lastResult} fortune-ring--reveal`
        : 'fortune-ring fortune-ring--idle'

  const label =
    phase === 'computing' ? '窥天感应' : phase === 'reveal' ? '气运已定' : '今日气运'

  const caption =
    phase === 'computing'
      ? '天地流转，静候机缘'
      : phase === 'reveal' && lastInfo
        ? lastInfo.description
        : lastResult && lastInfo
          ? `本次 · ${lastInfo.label} · ${FORTUNE_WEAPON_HINT[lastResult]}`
          : '轻触圆中「借」字，请今日气运'

  return (
    <section className="fortune-inline">
      <p className="home-challenge__label">{label}</p>

      <div className={ringClass}>
        <span className="fortune-ring__halo" aria-hidden="true" />
        <span className="fortune-ring__glow" aria-hidden="true" />

        {phase === 'idle' ? (
          <button
            type="button"
            className="fortune-brush fortune-brush--stage"
            disabled={busy}
            onClick={() => void startRitual()}
            aria-label="点击借气运"
          >
            <img
              className="fortune-brush__glyph"
              src="/assets/brand/glyph-borrow.png?v=alpha2"
              alt=""
              width={512}
              height={512}
              decoding="async"
              draggable={false}
            />
          </button>
        ) : null}

        {phase === 'computing' ? (
          <span className="fortune-ring__inner fortune-ring__inner--flash" aria-live="polite">
            {FLASH_LABELS[flashIndex]}
          </span>
        ) : null}

        {phase === 'reveal' && lastInfo ? (
          <span className="fortune-ring__inner" aria-live="polite">
            {lastInfo.label}
          </span>
        ) : null}
      </div>

      <p className="fortune-inline__caption">{caption}</p>
    </section>
  )
}
