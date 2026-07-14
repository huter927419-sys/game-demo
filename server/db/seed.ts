import type Database from 'better-sqlite3'
import { CATALOG_GENERALS, CATALOG_SKILLS, CATALOG_WEAPONS } from './catalogData.js'

export function seedCatalog(db: Database.Database): void {
  const insertGeneral = db.prepare(`
    INSERT OR IGNORE INTO generals (id, code, name, native_weapon, atk_mult, hp_mult, def_mult, spi_mult)
    VALUES (@id, @code, @name, @nativeWeapon, @atkMult, @hpMult, @defMult, @spiMult)
  `)

  const insertWeapon = db.prepare(`
    INSERT OR IGNORE INTO weapon_catalog (id, code, name, type, quality, base_atk, tier)
    VALUES (@id, @code, @name, @type, @quality, @baseAtk, @tier)
  `)

  const insertSkill = db.prepare(`
    INSERT OR IGNORE INTO skills (id, weapon_type, name, multiplier, skill_index, can_heal)
    VALUES (@id, @weaponType, @name, @multiplier, @skillIndex, @canHeal)
  `)

  const seedGenerals = db.transaction(() => {
    for (const g of CATALOG_GENERALS) {
      insertGeneral.run({
        id: g.id,
        code: g.code,
        name: g.name,
        nativeWeapon: g.nativeWeapon,
        atkMult: g.atkMult,
        hpMult: g.hpMult,
        defMult: g.defMult,
        spiMult: g.spiMult,
      })
    }
  })

  const seedWeapons = db.transaction(() => {
    for (const w of CATALOG_WEAPONS) {
      insertWeapon.run(w)
    }
  })

  const seedSkills = db.transaction(() => {
    for (const s of CATALOG_SKILLS) {
      insertSkill.run(s)
    }
  })

  seedGenerals()
  seedWeapons()
  seedSkills()
}
