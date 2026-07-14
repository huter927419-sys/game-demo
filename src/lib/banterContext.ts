import { GENERAL_NATIVE_WEAPON_ID, getGeneralLore } from '../data/generals'
import { getTypeLabel } from '../data/weapons'
import type { BanterSideContext } from '../types/banter'
import type { General, Weapon } from '../types/game'

export function buildBanterSide(
  general: General,
  weapon: Weapon,
  manualName: string,
  opts: { nativeForced?: boolean } = {},
): BanterSideContext {
  const lore = getGeneralLore(general.id)
  const nativeId = GENERAL_NATIVE_WEAPON_ID[general.id]
  const native =
    opts.nativeForced ??
    (weapon.name === general.nativeWeapon || weapon.id === nativeId)

  return {
    id: general.id,
    name: general.name,
    title: lore.title,
    weaponName: weapon.name,
    weaponType: weapon.type,
    weaponTypeLabel: getTypeLabel(weapon.type),
    manualName,
    native,
    blurb: lore.blurb,
  }
}
