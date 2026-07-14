import type { FortuneLevel, WeaponQuality } from '../types/game'

export const QUALITY_COLORS: Record<WeaponQuality, string> = {
  common: 'var(--quality-common)',
  fine: 'var(--quality-fine)',
  spirit: 'var(--quality-spirit)',
  immortal: 'var(--quality-immortal)',
  divine: 'var(--quality-divine)',
}

export const FORTUNE_COLORS: Record<FortuneLevel, string> = {
  curse: 'var(--fortune-curse)',
  flat: 'var(--fortune-flat)',
  luck: 'var(--fortune-luck)',
  smallLuck: 'var(--fortune-smallLuck)',
  greatLuck: 'var(--fortune-greatLuck)',
  destiny: 'var(--fortune-destiny)',
}
