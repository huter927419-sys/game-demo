export type HomeTab = 'game' | 'codex' | 'records' | 'player' | 'settings'

interface BottomNavProps {
  active: HomeTab
  onChange: (tab: HomeTab) => void
}

function NavIcon({ name }: { name: HomeTab }) {
  if (name === 'game') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.6" fill="none" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </svg>
    )
  }
  if (name === 'codex') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M6 5.5h9.5a2.5 2.5 0 0 1 2.5 2.5V19H8.5A2.5 2.5 0 0 0 6 21.5V5.5z"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="none"
          strokeLinejoin="round"
        />
        <path
          d="M6 5.5A2.5 2.5 0 0 1 8.5 3H18"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
        <path d="M9.5 9h6M9.5 12.5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    )
  }
  if (name === 'records') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M7 4.5h10v15H7z"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="none"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 8h5M9.5 11.5h5M9.5 15h3.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (name === 'player') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.6" fill="none" />
        <path
          d="M5 20c1.5-3.5 4-5 7-5s5.5 1.5 7 5"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" fill="none" />
      <path
        d="M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

const LABELS: Record<HomeTab, string> = {
  game: '演武',
  codex: '图录',
  records: '战绩',
  player: '修行',
  settings: '洞府',
}

const TABS: HomeTab[] = ['game', 'codex', 'records', 'player', 'settings']

export function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="主导航">
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          className={
            active === tab ? 'bottom-nav__item bottom-nav__item--active' : 'bottom-nav__item'
          }
          onClick={() => onChange(tab)}
        >
          <NavIcon name={tab} />
          <span>{LABELS[tab]}</span>
        </button>
      ))}
    </nav>
  )
}
