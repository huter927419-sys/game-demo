import { useEffect, useState } from 'react'
import { fetchBattleHistory, type BattleHistoryItem } from '../services/gameApi'

interface BattleHistoryPanelProps {
  playerId: string
}

function formatWhen(iso: string): string {
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return iso
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  const h = `${d.getHours()}`.padStart(2, '0')
  const min = `${d.getMinutes()}`.padStart(2, '0')
  return `${m}-${day} ${h}:${min}`
}

export function BattleHistoryPanel({ playerId }: BattleHistoryPanelProps) {
  const [items, setItems] = useState<BattleHistoryItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setError(null)
    fetchBattleHistory(playerId)
      .then((rows) => {
        if (!cancelled) setItems(rows)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '读取失败')
          setItems([])
        }
      })
    return () => {
      cancelled = true
    }
  }, [playerId])

  const wins = items?.filter((b) => b.won).length ?? 0
  const losses = items ? items.length - wins : 0

  return (
    <div className="home-panel history-tome">
      <img
        className="history-tome__range"
        src="/assets/atmosphere/mountains-soft.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />
      <img
        className="history-tome__mist"
        src="/assets/atmosphere/mist-veil.png"
        alt=""
        decoding="async"
        aria-hidden="true"
      />

      <div className="history-tome__sheet">
        <span className="history-tome__rod history-tome__rod--left" aria-hidden="true" />
        <div className="history-tome__inner">
          <header className="history-tome__head">
            <div className="history-tome__seal" aria-hidden="true">
              册
            </div>
            <div className="history-tome__titles">
              <p className="panel-head__eyebrow">战绩</p>
              <h2 className="history-tome__title">演武册</h2>
              <p className="history-tome__verse">刀剑留痕 · 胜负朱批 · 岁月可稽</p>
            </div>
          </header>

          {items && items.length > 0 ? (
            <div className="history-tome__tally" aria-live="polite">
              <div className="history-tome__tally-cell">
                <span>近录</span>
                <strong>{items.length}</strong>
                <em>场</em>
              </div>
              <i aria-hidden="true" />
              <div className="history-tome__tally-cell history-tome__tally-cell--win">
                <span>胜</span>
                <strong>{wins}</strong>
              </div>
              <i aria-hidden="true" />
              <div className="history-tome__tally-cell history-tome__tally-cell--lose">
                <span>负</span>
                <strong>{losses}</strong>
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="history-tome__empty">
              <p className="history-tome__empty-seal" aria-hidden="true">
                阙
              </p>
              <p>{error}</p>
            </div>
          ) : null}

          {items === null ? (
            <div className="history-tome__empty">
              <p className="history-tome__empty-seal" aria-hidden="true">
                阅
              </p>
              <p>翻阅战册中……</p>
            </div>
          ) : items.length === 0 && !error ? (
            <div className="history-tome__empty">
              <p className="history-tome__empty-seal" aria-hidden="true">
                空
              </p>
              <p>册页尚白</p>
              <p className="history-tome__empty-hint">借力演武后，胜负将朱批于此。</p>
            </div>
          ) : (
            <ol className="history-tome__list">
              {items.map((row, index) => (
                <li
                  key={row.id}
                  className={
                    row.won
                      ? 'history-slip history-slip--win'
                      : 'history-slip history-slip--lose'
                  }
                  style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
                >
                  <div className="history-slip__aside">
                    <span className="history-slip__stamp">{row.won ? '胜' : '负'}</span>
                    <span className="history-slip__no">第{items.length - index}痕</span>
                  </div>
                  <div className="history-slip__main">
                    <time className="history-slip__when" dateTime={row.createdAt}>
                      {formatWhen(row.createdAt)}
                    </time>
                    <p className="history-slip__duel">
                      <span>{row.allyName}</span>
                      <em>对</em>
                      <span>{row.enemyName}</span>
                    </p>
                    <p className="history-slip__weapon">执 · {row.playerWeaponName}</p>
                    <div className="history-slip__foot">
                      <span>{row.totalRounds ?? '—'} 合</span>
                      <span>经验 +{row.expGain}</span>
                      <span>银子 +{row.goldGain}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
        <span className="history-tome__rod history-tome__rod--right" aria-hidden="true" />
      </div>
    </div>
  )
}
