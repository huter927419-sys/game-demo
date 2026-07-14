export interface BanterSideContext {
  id: string
  name: string
  title: string
  weaponName: string
  weaponType: string
  weaponTypeLabel: string
  manualName: string
  native: boolean
  blurb: string
}

export interface BanterLine {
  side: 'ally' | 'enemy'
  speaker: string
  text: string
}

export interface BanterScript {
  lines: BanterLine[]
  source: 'deepseek' | 'fallback'
  model?: string
}
