import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { GENERALS, getGeneralLore } from '../data/generals'
import {
  MANUAL_CATALOG,
  MANUAL_QUALITY_LABEL,
  MANUAL_REALM_LABEL,
  MANUAL_TRAIT_LABEL,
  getManualDef,
} from '../data/manuals'
import { skillAsset, skillAssetFallback } from '../lib/assets'
import { deriveRealm, maxSkillIndex, realmProgress, skillsForManual } from '../lib/manuals'
import {
  getQualityLabel,
  getTypeLabel,
  getWeaponImage,
  getWeaponLore,
  WEAPON_CATALOG,
  WEAPON_TYPE_INFO,
  WEAPON_TYPES,
} from '../data/weapons'
import type {
  General,
  OwnedManual,
  Weapon,
  WeaponQuality,
  WeaponType,
} from '../types/game'
import { BrandLogo } from './BrandLogo'

type CodexLane = 'generals' | 'artifacts' | 'manuals'
type TypeFilter = WeaponType | 'all'
type ViewerKind = 'general' | 'weapon' | 'manual' | null

interface CodexPanelProps {
  ownedWeaponIds: Set<string>
  manuals: OwnedManual[]
  activeManualIdByType: Partial<Record<WeaponType, string>>
}

function formatMult(value: number): string {
  return `×${value.toFixed(2)}`
}

function qualityMark(quality: WeaponQuality): string {
  return getQualityLabel(quality)
}

function skillRank(multiplier: number): string {
  if (multiplier >= 4) return '绝学'
  if (multiplier >= 3) return '大成'
  if (multiplier >= 2) return '小成'
  return '入门'
}

export function CodexPanel({
  ownedWeaponIds,
  manuals,
  activeManualIdByType,
}: CodexPanelProps) {
  const [lane, setLane] = useState<CodexLane>('generals')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [manualTypeFilter, setManualTypeFilter] = useState<TypeFilter>('all')
  const [openGeneralId, setOpenGeneralId] = useState<string | null>(GENERALS[0]?.id ?? null)
  const [selectedWeaponId, setSelectedWeaponId] = useState<string | null>(null)
  const [selectedManualId, setSelectedManualId] = useState<string | null>(
    MANUAL_CATALOG[0]?.id ?? null,
  )
  const [viewer, setViewer] = useState<ViewerKind>(null)

  const artifacts = useMemo(
    () =>
      typeFilter === 'all'
        ? WEAPON_CATALOG
        : WEAPON_CATALOG.filter((w) => w.type === typeFilter),
    [typeFilter],
  )

  useEffect(() => {
    if (artifacts.length === 0) {
      setSelectedWeaponId(null)
      return
    }
    setSelectedWeaponId((current) =>
      current && artifacts.some((w) => w.id === current) ? current : artifacts[0].id,
    )
  }, [artifacts])

  useEffect(() => {
    if (!viewer) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewer(null)
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [viewer])

  const ownedCount = useMemo(
    () => WEAPON_CATALOG.filter((w) => ownedWeaponIds.has(w.id)).length,
    [ownedWeaponIds],
  )

  const manualEntries = useMemo(() => {
    const ownedById = new Map(manuals.map((m) => [m.id, m]))
    return MANUAL_CATALOG.filter(
      (def) => manualTypeFilter === 'all' || def.weaponType === manualTypeFilter,
    ).map((def) => ({
      def,
      owned: ownedById.get(def.id) ?? null,
      active: activeManualIdByType[def.weaponType] === def.id,
    }))
  }, [manuals, manualTypeFilter, activeManualIdByType])

  useEffect(() => {
    if (manualEntries.length === 0) {
      setSelectedManualId(null)
      return
    }
    setSelectedManualId((current) =>
      current && manualEntries.some((m) => m.def.id === current)
        ? current
        : manualEntries[0].def.id,
    )
  }, [manualEntries])

  const selectedGeneral = GENERALS.find((g) => g.id === openGeneralId) ?? GENERALS[0]
  const selectedLore = selectedGeneral ? getGeneralLore(selectedGeneral.id) : null
  const selectedWeapon: Weapon | null =
    artifacts.find((w) => w.id === selectedWeaponId) ?? artifacts[0] ?? null
  const selectedTypeInfo = selectedWeapon ? WEAPON_TYPE_INFO[selectedWeapon.type] : null
  const weaponOwned = selectedWeapon ? ownedWeaponIds.has(selectedWeapon.id) : false
  const selectedManualEntry =
    manualEntries.find((m) => m.def.id === selectedManualId) ?? manualEntries[0] ?? null
  const awakenedCount = manuals.length

  return (
    <div className="home-panel codex-panel">
      <img
        className="panel-ornament panel-ornament--br"
        src="/assets/atmosphere/cloud-corner.png"
        alt=""
        width={160}
        height={160}
        decoding="async"
        aria-hidden="true"
      />

      <div className="codex-panel__chrome">
        <header className="codex-banner">
          <div className="codex-banner__mark" aria-hidden="true">
            籍
          </div>
          <div className="codex-banner__copy">
            <div className="codex-banner__brand">
              <BrandLogo size="panel" />
              <div>
                <p className="panel-head__eyebrow">图录</p>
                <h2 className="codex-banner__title">仙籍长卷</h2>
              </div>
            </div>
            <p className="codex-banner__verse">仙将可借 · 仙兵可养 · 兵诀可悟</p>
          </div>
        </header>

        <div className="codex-lanes" role="tablist" aria-label="图鉴分类">
          <button
            type="button"
            role="tab"
            aria-selected={lane === 'generals'}
            className={lane === 'generals' ? 'codex-lane codex-lane--active' : 'codex-lane'}
            onClick={() => {
              setLane('generals')
              setViewer(null)
            }}
          >
            <span className="codex-lane__seal" aria-hidden="true">
              将
            </span>
            <span className="codex-lane__label">仙将录</span>
            <span className="codex-lane__count">{GENERALS.length} 位</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lane === 'artifacts'}
            className={lane === 'artifacts' ? 'codex-lane codex-lane--active' : 'codex-lane'}
            onClick={() => {
              setLane('artifacts')
              setViewer(null)
            }}
          >
            <span className="codex-lane__seal" aria-hidden="true">
              兵
            </span>
            <span className="codex-lane__label">仙兵录</span>
            <span className="codex-lane__count">
              {ownedCount}/{WEAPON_CATALOG.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lane === 'manuals'}
            className={lane === 'manuals' ? 'codex-lane codex-lane--active' : 'codex-lane'}
            onClick={() => {
              setLane('manuals')
              setViewer(null)
            }}
          >
            <span className="codex-lane__seal" aria-hidden="true">
              诀
            </span>
            <span className="codex-lane__label">诀录</span>
            <span className="codex-lane__count">
              {awakenedCount}/{MANUAL_CATALOG.length}
            </span>
          </button>
        </div>
      </div>

      <div className="codex-panel__scroll">
        {lane === 'generals' && selectedGeneral && selectedLore ? (
          <div className="codex-lane-view">
            <ul className="codex-rail" aria-label="仙将列表">
              {GENERALS.map((general) => {
                const lore = getGeneralLore(general.id)
                const active = general.id === selectedGeneral.id
                return (
                  <li key={general.id}>
                    <button
                      type="button"
                      className={
                        active ? 'codex-rail__item codex-rail__item--active' : 'codex-rail__item'
                      }
                      onClick={() => {
                        setOpenGeneralId(general.id)
                        setViewer('general')
                      }}
                    >
                      <span className="codex-rail__frame">
                        <img className="codex-rail__thumb" src={lore.image} alt="" />
                      </span>
                      <span className="codex-rail__name">{general.name}</span>
                      <span className="codex-rail__sub">{lore.title}</span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <button
              type="button"
              className="codex-folio codex-folio--button"
              onClick={() => setViewer('general')}
              aria-label={`放大观详 ${selectedGeneral.name}`}
            >
              <div className="codex-folio__banner">
                <img
                  className="codex-folio__banner-art"
                  src={selectedLore.poster}
                  alt={selectedGeneral.name}
                />
                <div className="codex-folio__banner-veil" aria-hidden="true" />
                <p className="codex-folio__badge" aria-hidden="true">
                  将
                </p>
                <div className="codex-folio__banner-meta">
                  <p className="codex-folio__eyebrow">{selectedLore.title}</p>
                  <h3 className="codex-folio__name">{selectedGeneral.name}</h3>
                  <p className="codex-folio__weapon">本命 · {selectedGeneral.nativeWeapon}</p>
                </div>
              </div>

              <div className="codex-folio__body">
                <p className="codex-folio__blurb">{selectedLore.blurb}</p>
                <p className="codex-folio__hint">轻触放大观详</p>
              </div>
            </button>
          </div>
        ) : null}

        {lane === 'artifacts' && selectedWeapon && selectedTypeInfo ? (
          <div className="codex-lane-view">
            <div className="codex-filters" role="tablist" aria-label="仙兵类型">
              <button
                type="button"
                role="tab"
                aria-selected={typeFilter === 'all'}
                className={
                  typeFilter === 'all' ? 'codex-filter codex-filter--active' : 'codex-filter'
                }
                onClick={() => setTypeFilter('all')}
              >
                全录
              </button>
              {WEAPON_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={typeFilter === type}
                  className={
                    typeFilter === type ? 'codex-filter codex-filter--active' : 'codex-filter'
                  }
                  onClick={() => setTypeFilter(type)}
                >
                  {WEAPON_TYPE_INFO[type].label}
                </button>
              ))}
            </div>

            <ul className="codex-rail" aria-label="仙兵列表">
              {artifacts.map((weapon) => {
                const owned = ownedWeaponIds.has(weapon.id)
                const active = weapon.id === selectedWeapon.id
                return (
                  <li key={weapon.id}>
                    <button
                      type="button"
                      data-quality={weapon.quality}
                      className={
                        active
                          ? 'codex-rail__item codex-rail__item--active'
                          : owned
                            ? 'codex-rail__item codex-rail__item--owned'
                            : 'codex-rail__item'
                      }
                      onClick={() => {
                        setSelectedWeaponId(weapon.id)
                        setViewer('weapon')
                      }}
                    >
                      <span className="codex-rail__frame codex-rail__frame--weapon">
                        <img
                          className="codex-rail__thumb"
                          src={getWeaponImage(weapon)}
                          alt=""
                        />
                      </span>
                      <span className="codex-rail__name">{weapon.name}</span>
                      <span className="codex-rail__sub">
                        {owned ? '已获' : getQualityLabel(weapon.quality)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <button
              type="button"
              className="codex-folio codex-folio--button"
              data-quality={selectedWeapon.quality}
              onClick={() => setViewer('weapon')}
              aria-label={`放大观详 ${selectedWeapon.name}`}
            >
              <div className="codex-folio__treasure">
                <img
                  className="codex-folio__treasure-frame"
                  src="/assets/frames/frame-thumb-alpha.png"
                  alt=""
                  aria-hidden="true"
                />
                <img
                  className="codex-folio__treasure-art"
                  src={getWeaponImage(selectedWeapon)}
                  alt={selectedWeapon.name}
                />
                <p className="codex-folio__badge codex-folio__badge--weapon" aria-hidden="true">
                  兵
                </p>
              </div>

              <div className="codex-folio__body">
                <p className="codex-folio__eyebrow">
                  {qualityMark(selectedWeapon.quality)}
                  {weaponOwned ? ' · 囊中已获' : ' · 尚待开光'}
                </p>
                <h3 className="codex-folio__name">{selectedWeapon.name}</h3>
                <p className="codex-folio__blurb">{getWeaponLore(selectedWeapon.id)}</p>
                <p className="codex-folio__hint">轻触放大观详</p>
              </div>
            </button>

            <section className="codex-scrolls" aria-label="可启兵诀">
              <header className="codex-scrolls__head">
                <p className="codex-scrolls__seal" aria-hidden="true">
                  诀
                </p>
                <div>
                  <h3 className="codex-scrolls__title">{selectedTypeInfo.label}系兵诀</h3>
                  <p className="codex-scrolls__hint">
                    同型可启 · {selectedTypeInfo.role}
                  </p>
                </div>
              </header>
              <ul className="codex-manual-links">
                {MANUAL_CATALOG.filter((m) => m.weaponType === selectedWeapon.type).map(
                  (def) => {
                    const owned = manuals.find((m) => m.id === def.id)
                    const active = activeManualIdByType[def.weaponType] === def.id
                    return (
                      <li key={def.id}>
                        <button
                          type="button"
                          className="codex-manual-link"
                          onClick={() => {
                            setLane('manuals')
                            setManualTypeFilter(def.weaponType)
                            setSelectedManualId(def.id)
                            setViewer(null)
                          }}
                        >
                          <span>《{def.name}》</span>
                          <span>
                            {owned
                              ? `${MANUAL_QUALITY_LABEL[owned.quality]} · ${MANUAL_REALM_LABEL[deriveRealm(owned)]}`
                              : '未悟'}
                            {active ? ' · 常用' : ''}
                          </span>
                        </button>
                      </li>
                    )
                  },
                )}
              </ul>
            </section>
          </div>
        ) : null}

        {lane === 'manuals' && selectedManualEntry ? (
          <div className="codex-lane-view">
            <div className="codex-filters" role="tablist" aria-label="诀录兵种">
              <button
                type="button"
                role="tab"
                aria-selected={manualTypeFilter === 'all'}
                className={
                  manualTypeFilter === 'all'
                    ? 'codex-filter codex-filter--active'
                    : 'codex-filter'
                }
                onClick={() => setManualTypeFilter('all')}
              >
                全录
              </button>
              {WEAPON_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={manualTypeFilter === type}
                  className={
                    manualTypeFilter === type
                      ? 'codex-filter codex-filter--active'
                      : 'codex-filter'
                  }
                  onClick={() => setManualTypeFilter(type)}
                >
                  {WEAPON_TYPE_INFO[type].label}
                </button>
              ))}
            </div>

            <div className="codex-rail codex-rail--manuals" role="list" aria-label="兵诀列表">
              {manualEntries.map(({ def, owned, active }) => {
                const selected = selectedManualId === def.id
                const realm = owned ? MANUAL_REALM_LABEL[deriveRealm(owned)] : '未悟'
                return (
                  <button
                    key={def.id}
                    type="button"
                    role="listitem"
                    className={[
                      'codex-rail__chip',
                      selected ? 'codex-rail__chip--active' : '',
                      owned ? 'codex-rail__chip--owned' : '',
                      active ? 'codex-rail__chip--primed' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setSelectedManualId(def.id)}
                  >
                    <span className="codex-rail__chip-mark" aria-hidden="true">
                      {getTypeLabel(def.weaponType)}
                    </span>
                    <span className="codex-rail__chip-copy">
                      <span className="codex-rail__chip-name">{def.name}</span>
                      <span className="codex-rail__chip-meta">
                        {realm}
                        {active ? ' · 启' : ''}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              className="codex-folio codex-folio--manual codex-folio--button"
              onClick={() => setViewer('manual')}
              aria-label={`放大观详 《${selectedManualEntry.def.name}》`}
            >
              <div className="codex-folio__manual-head">
                <span className="codex-folio__manual-seal" aria-hidden="true">
                  诀
                </span>
                <div className="codex-folio__manual-titles">
                  <p className="codex-folio__eyebrow">
                    {getTypeLabel(selectedManualEntry.def.weaponType)}系 ·{' '}
                    {MANUAL_TRAIT_LABEL[selectedManualEntry.def.trait]}
                    {selectedManualEntry.active ? ' · 常用' : ''}
                  </p>
                  <h3 className="codex-folio__name">《{selectedManualEntry.def.name}》</h3>
                </div>
              </div>
              <div className="codex-folio__body">
                <p className="codex-folio__blurb">{selectedManualEntry.def.blurb}</p>
                {selectedManualEntry.owned ? (
                  <ManualProgress owned={selectedManualEntry.owned} />
                ) : (
                  <p className="codex-folio__hint">尚未悟得此诀</p>
                )}
                <p className="codex-folio__hint">轻触放大观详</p>
              </div>
            </button>

            {selectedManualEntry.owned ? (
              <section className="codex-scrolls" aria-label="招式谱">
                <header className="codex-scrolls__head">
                  <p className="codex-scrolls__seal" aria-hidden="true">
                    式
                  </p>
                  <div>
                    <h3 className="codex-scrolls__title">招式谱</h3>
                    <p className="codex-scrolls__hint">随悟境与分幕启出</p>
                  </div>
                </header>
                <ManualSkillList
                  defId={selectedManualEntry.def.id}
                  owned={selectedManualEntry.owned}
                />
              </section>
            ) : null}
          </div>
        ) : null}
      </div>

      {viewer === 'general' && selectedGeneral && selectedLore ? (
        <CodexViewer
          seal="将"
          onClose={() => setViewer(null)}
          title={selectedGeneral.name}
          eyebrow={selectedLore.title}
        >
          <GeneralViewerBody general={selectedGeneral} />
        </CodexViewer>
      ) : null}

      {viewer === 'weapon' && selectedWeapon && selectedTypeInfo ? (
        <CodexViewer
          seal="兵"
          onClose={() => setViewer(null)}
          title={selectedWeapon.name}
          eyebrow={`${qualityMark(selectedWeapon.quality)} · ${getTypeLabel(selectedWeapon.type)}`}
          quality={selectedWeapon.quality}
        >
          <WeaponViewerBody weapon={selectedWeapon} owned={weaponOwned} />
        </CodexViewer>
      ) : null}

      {viewer === 'manual' && selectedManualEntry ? (
        <CodexViewer
          seal="诀"
          onClose={() => setViewer(null)}
          title={`《${selectedManualEntry.def.name}》`}
          eyebrow={`${getTypeLabel(selectedManualEntry.def.weaponType)}系 · ${MANUAL_TRAIT_LABEL[selectedManualEntry.def.trait]}`}
        >
          <ManualViewerBody entry={selectedManualEntry} />
        </CodexViewer>
      ) : null}
    </div>
  )
}

function ManualProgress({ owned }: { owned: OwnedManual }) {
  const progress = realmProgress(owned)
  return (
    <div className="codex-manual-progress">
      <p className="codex-manual-progress__line">
        <span>
          {MANUAL_QUALITY_LABEL[owned.quality]} · {MANUAL_REALM_LABEL[progress.realm]}
        </span>
        <span className="codex-manual-progress__insight">诀悟 {owned.insight}</span>
      </p>
      {progress.next != null ? (
        <div
          className="codex-manual-progress__bar"
          role="progressbar"
          aria-valuenow={Math.round(progress.ratio * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span style={{ width: `${Math.min(100, Math.round(progress.ratio * 100))}%` }} />
        </div>
      ) : (
        <p className="codex-manual-progress__cap">悟境已满</p>
      )}
    </div>
  )
}

function ManualSkillList({ defId, owned }: { defId: string; owned: OwnedManual }) {
  const def = getManualDef(defId)
  if (!def) return null
  const skills = skillsForManual(def)
  const unlocked = maxSkillIndex(def, owned)
  return (
    <ul className="codex-scrolls__list">
      {skills.map((skill) => {
        const locked = skill.index - 1 > unlocked
        return (
          <li
            key={skill.id}
            className={
              locked ? 'codex-skill-scroll codex-skill-scroll--locked' : 'codex-skill-scroll'
            }
          >
            <span
              className="codex-skill-scroll__rod codex-skill-scroll__rod--start"
              aria-hidden="true"
            />
            <div className="codex-skill-scroll__sheet">
              <p className="codex-skill-scroll__index" aria-hidden="true">
                第{skill.index}式
              </p>
              <div className="codex-skill-scroll__ink">
                <img
                  className="codex-skill-scroll__art"
                  src={skillAsset(skill.weaponType, skill.index)}
                  alt=""
                  width={56}
                  height={56}
                  onError={(e) => {
                    const img = e.currentTarget
                    const fallback = skillAssetFallback(skill.weaponType, skill.index)
                    if (!img.src.endsWith('.svg')) {
                      img.src = fallback
                    } else {
                      img.style.visibility = 'hidden'
                    }
                  }}
                />
              </div>
              <div className="codex-skill-scroll__copy">
                <p className="codex-skill-scroll__name">
                  {locked ? '「？？？」' : `「${skill.name}」`}
                </p>
                <p className="codex-skill-scroll__meta">
                  <span className="codex-skill-scroll__rank">
                    {skillRank(skill.multiplier)}
                  </span>
                  {!locked ? <span>威能 ×{skill.multiplier.toFixed(1)}</span> : <span>未启</span>}
                  {skill.canHeal && !locked ? <span>可愈</span> : null}
                </p>
              </div>
            </div>
            <span
              className="codex-skill-scroll__rod codex-skill-scroll__rod--end"
              aria-hidden="true"
            />
          </li>
        )
      })}
    </ul>
  )
}

function ManualViewerBody({
  entry,
}: {
  entry: {
    def: (typeof MANUAL_CATALOG)[number]
    owned: OwnedManual | null
    active: boolean
  }
}) {
  return (
    <div className="codex-viewer__manual">
      <p>{entry.def.blurb}</p>
      <p>
        诀性 · {MANUAL_TRAIT_LABEL[entry.def.trait]}
        {entry.active ? ' · 本系常用' : ''}
      </p>
      {entry.owned ? (
        <>
          <ManualProgress owned={entry.owned} />
          <ManualSkillList defId={entry.def.id} owned={entry.owned} />
        </>
      ) : (
        <p>尚未悟得。</p>
      )}
    </div>
  )
}

function CodexViewer({
  seal,
  title,
  eyebrow,
  quality,
  onClose,
  children,
}: {
  seal: string
  title: string
  eyebrow: string
  quality?: WeaponQuality
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="codex-viewer" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        className="codex-viewer__backdrop"
        aria-label="关闭"
        onClick={onClose}
      />
      <div
        className="codex-viewer__panel"
        data-quality={quality}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="codex-viewer__head">
          <p className="codex-viewer__seal" aria-hidden="true">
            {seal}
          </p>
          <div className="codex-viewer__titles">
            <p className="codex-viewer__eyebrow">{eyebrow}</p>
            <h3 className="codex-viewer__title">{title}</h3>
          </div>
          <button type="button" className="codex-viewer__close" onClick={onClose}>
            收卷
          </button>
        </header>
        <div className="codex-viewer__body">{children}</div>
      </div>
    </div>
  )
}

function GeneralViewerBody({ general }: { general: General }) {
  const lore = getGeneralLore(general.id)
  return (
    <>
      <div className="codex-viewer__hero codex-viewer__hero--general">
        <img className="codex-viewer__poster" src={lore.poster} alt={general.name} />
        <div className="codex-viewer__hero-veil" aria-hidden="true" />
        <img className="codex-viewer__portrait" src={lore.image} alt="" aria-hidden="true" />
        <p className="codex-viewer__hero-meta">本命 · {general.nativeWeapon}</p>
      </div>
      <p className="codex-viewer__blurb">{lore.blurb}</p>
      <dl className="codex-tally codex-tally--viewer" aria-label="倍率属性">
        <div>
          <dt>攻</dt>
          <dd>{formatMult(general.multipliers.atk)}</dd>
        </div>
        <div>
          <dt>血</dt>
          <dd>{formatMult(general.multipliers.hp)}</dd>
        </div>
        <div>
          <dt>防</dt>
          <dd>{formatMult(general.multipliers.def)}</dd>
        </div>
        <div>
          <dt>灵</dt>
          <dd>{formatMult(general.multipliers.spi)}</dd>
        </div>
      </dl>
    </>
  )
}

function WeaponViewerBody({ weapon, owned }: { weapon: Weapon; owned: boolean }) {
  const typeInfo = WEAPON_TYPE_INFO[weapon.type]
  return (
    <>
      <div className="codex-viewer__hero codex-viewer__hero--weapon">
        <img
          className="codex-viewer__weapon-frame"
          src="/assets/frames/frame-detail-immortal-alpha.png"
          alt=""
          aria-hidden="true"
        />
        <img
          className="codex-viewer__weapon-art"
          src={getWeaponImage(weapon)}
          alt={weapon.name}
        />
      </div>
      <p className="codex-viewer__eyebrow-line">
        {owned ? '囊中已获' : '尚待开光'} · {typeInfo.role}
      </p>
      <p className="codex-viewer__blurb">{getWeaponLore(weapon.id)}</p>
      <dl className="codex-tally codex-tally--viewer" aria-label="仙兵属性">
        <div>
          <dt>品质</dt>
          <dd>{getQualityLabel(weapon.quality)}</dd>
        </div>
        <div>
          <dt>兵种</dt>
          <dd>{getTypeLabel(weapon.type)}</dd>
        </div>
        <div>
          <dt>攻击</dt>
          <dd>{weapon.atk}</dd>
        </div>
        <div>
          <dt>定位</dt>
          <dd>{typeInfo.role}</dd>
        </div>
      </dl>
      <section className="codex-viewer__skills" aria-label="可启兵诀">
        <h4 className="codex-viewer__skills-title">{typeInfo.label}系兵诀</h4>
        <ul className="codex-viewer__skills-list">
          {MANUAL_CATALOG.filter((m) => m.weaponType === weapon.type).map((def) => (
            <li key={def.id}>
              <span>《{def.name}》</span>
              <em>
                {MANUAL_TRAIT_LABEL[def.trait]} · {def.skillIds.length} 式
              </em>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
