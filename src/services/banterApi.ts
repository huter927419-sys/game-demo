import type { BanterScript, BanterSideContext } from '../types/banter'

export async function fetchBattleBanter(
  ally: BanterSideContext,
  enemy: BanterSideContext,
): Promise<BanterScript> {
  const res = await fetch('/api/battle/banter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ally, enemy }),
  })
  if (!res.ok) throw new Error('话本未至')
  return res.json() as Promise<BanterScript>
}
