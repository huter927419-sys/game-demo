export const BACKGROUNDS = [
  { id: 'bg-001', name: '花果山', hue: 142 },
  { id: 'bg-002', name: '火焰山', hue: 12 },
  { id: 'bg-003', name: '南天门', hue: 210 },
  { id: 'bg-004', name: '东海龙宫', hue: 195 },
  { id: 'bg-005', name: '昆仑山', hue: 260 },
] as const

/** Matches scripts/gen-posters-compose.py GENERALS[].bg pairing */
const GENERAL_MISSION_BG: Record<string, (typeof BACKGROUNDS)[number]['id']> = {
  sunwukong: 'bg-001',
  erlang: 'bg-003',
  nezha: 'bg-005',
  niemowang: 'bg-002',
  tieshan: 'bg-002',
}

export function pickBackground() {
  return BACKGROUNDS[Math.floor(Math.random() * BACKGROUNDS.length)]
}

export function missionBackgroundForGeneral(generalId: string) {
  const id = GENERAL_MISSION_BG[generalId] ?? 'bg-001'
  return BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0]
}
