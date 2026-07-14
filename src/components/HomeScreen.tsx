import { useMemo, useState } from 'react'
import { canUseWeaponBag } from '../lib/inventory'
import type { FortuneLevel, OwnedManual, PlayerStats, Weapon, WeaponType } from '../types/game'
import { BattleHistoryPanel } from './BattleHistoryPanel'
import { BottomNav, type HomeTab } from './BottomNav'
import { BrandLogo } from './BrandLogo'
import { CodexPanel } from './CodexPanel'
import { FortuneBorrowRitual } from './FortuneBorrowRitual'
import { PlayerPanel } from './PlayerBagPanels'
import { ShoreAtmosphere } from './ShoreAtmosphere'

interface HomeScreenProps {
  playerId: string
  email: string
  player: PlayerStats
  weapons: Weapon[]
  manuals: OwnedManual[]
  activeManualIdByType: Partial<Record<WeaponType, string>>
  activeWeaponId: string | null
  todayFortune: FortuneLevel | null
  canStartDaily: boolean
  borrowingFortune: boolean
  onStartDaily: () => void
  onBorrowFortune: () => Promise<FortuneLevel | null>
  onSelectWeapon: (id: string) => void
  onReset: () => void
  onLogout: () => void
}

export function HomeScreen({
  playerId,
  email,
  player,
  weapons,
  manuals,
  activeManualIdByType,
  activeWeaponId,
  todayFortune,
  canStartDaily,
  borrowingFortune,
  onStartDaily,
  onBorrowFortune,
  onSelectWeapon,
  onReset,
  onLogout,
}: HomeScreenProps) {
  const [tab, setTab] = useState<HomeTab>('game')
  const active = weapons.find((w) => w.id === activeWeaponId)
  const ownedWeaponIds = useMemo(() => new Set(weapons.map((w) => w.id)), [weapons])

  return (
    <section className="home-shell">
      <ShoreAtmosphere />
      <div className="home-shell__body">
        {tab === 'game' && (
          <div className="home-challenge">
            <div className="home-challenge__hero">
              <header className="home-challenge__brand">
                <p className="home-challenge__eyebrow" title={email}>
                  仙兵仙将 · <span className="home-challenge__email">{email}</span>
                </p>
                <BrandLogo size="hero" withTitle tagline="兵可养 · 诀可悟 · 将可借" />
              </header>

              <div className="home-challenge__stage">
                <FortuneBorrowRitual
                  currentFortune={todayFortune}
                  busy={borrowingFortune}
                  onBorrow={onBorrowFortune}
                />

                {active && canUseWeaponBag(player.level) ? (
                  <p className="home-challenge__weapon">出战 · {active.name}</p>
                ) : (
                  <p className="home-challenge__weapon home-challenge__weapon--soft">
                    先借气运，再择仙兵入战场
                  </p>
                )}
              </div>
            </div>

            <footer className="home-challenge__footer">
              <p className="home-challenge__tip">
                气运定仙兵锋芒 · 三级启背包自选
              </p>
              <button
                type="button"
                className="btn btn--primary btn--block home-challenge__cta"
                disabled={!canStartDaily}
                onClick={onStartDaily}
              >
                借力演武
              </button>
            </footer>
          </div>
        )}

        {tab === 'codex' && (
          <CodexPanel
            ownedWeaponIds={ownedWeaponIds}
            manuals={manuals}
            activeManualIdByType={activeManualIdByType}
          />
        )}

        {tab === 'records' && <BattleHistoryPanel playerId={playerId} />}

        {tab === 'player' && (
          <PlayerPanel
            player={player}
            weapons={weapons}
            activeWeaponId={activeWeaponId}
            onSelectWeapon={onSelectWeapon}
          />
        )}

        {tab === 'settings' && (
          <div className="home-panel home-panel--settings">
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
                府
              </div>
              <div className="cultivation-banner__copy">
                <div className="cultivation-banner__brand">
                  <BrandLogo size="panel" />
                  <div>
                    <p className="panel-head__eyebrow">洞府</p>
                    <h2 className="cultivation-banner__title">尘事与存档</h2>
                  </div>
                </div>
                <p className="cultivation-banner__verse">一邮一缘 · 各修其道</p>
              </div>
            </header>
            <div className="settings-card">
              <p className="settings-card__seal" aria-hidden="true">
                邮
              </p>
              <p className="settings-card__title">当前仙缘</p>
              <p className="settings-card__body">{email}</p>
            </div>
            <div className="settings-card">
              <p className="settings-card__seal" aria-hidden="true">
                尘
              </p>
              <p className="settings-card__title">本世道纪</p>
              <p className="settings-card__body">
                进度按邮箱独立写入 SQLite。换号不损他人存档；「重开尘缘」仅清空当前邮箱进度。
              </p>
            </div>
            <button type="button" className="btn btn--secondary btn--block" onClick={onLogout}>
              退出换号
            </button>
            <button type="button" className="btn btn--ghost btn--block" onClick={onReset}>
              重开尘缘
            </button>
          </div>
        )}
      </div>

      <BottomNav active={tab} onChange={setTab} />
    </section>
  )
}
