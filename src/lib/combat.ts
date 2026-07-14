import { getFoundationManual } from '../data/manuals'
import type {
  BattleAction,
  BattleEffect,
  BattleResult,
  Combatant,
  General,
  ManualDef,
  OwnedManual,
  PlayerStats,
  Skill,
  Weapon,
} from '../types/game'
import { scaleWeaponForBattle } from './inventory'
import {
  BATTLE_INSIGHT_LOSE,
  BATTLE_INSIGHT_WIN,
  createFoundationOwned,
  pickSkillFromManual,
} from './manuals'

const HP_SCALE = 1.4

const DESCRIPTIONS: Record<BattleEffect, string[]> = {
  hit: ['招式相接，气浪荡开。', '锋芒掠过，对方身形一震。', '金铁交鸣，烟尘四起。'],
  crit: ['刀势破空，护体灵气瞬间破碎。', '一击贯虹，天地为之失色。', '神力迸发，敌势骤散。'],
  dodge: ['身形一晃，险险避过。', '步法如电，攻势落空。', '残影一闪，难觅其踪。'],
  block: ['盾光浮现，堪堪挡下。', '气墙横陈，伤害大减。', '守势沉稳，化劲于无形。'],
  heal: ['清风环绕，伤势逐渐恢复。', '灵息回流，气血再盈。', '柔风拂体，创口渐合。'],
}

function describe(effect: BattleEffect, skillName: string, targetName: string): string {
  const pool = DESCRIPTIONS[effect]
  const line = pool[Math.floor(Math.random() * pool.length)]
  if (effect === 'hit') return `${skillName}落下，${targetName}身形后退。`
  if (effect === 'dodge') return `${targetName}身形一晃，${skillName}落空。`
  return line
}

function baseDamage(attacker: Combatant, skill: Skill): number {
  const raw = (attacker.atk + attacker.weapon.atk) * attacker.multipliers.atk * skill.multiplier
  return Math.round(raw)
}

function resolveHit(
  attacker: Combatant,
  defender: Combatant,
  skill: Skill,
): { damage: number; heal: number; effect: BattleEffect } {
  if (skill.canHeal) {
    const heal = Math.round(attacker.maxHp * 0.08 + attacker.spi * 0.15)
    return { damage: 0, heal, effect: 'heal' }
  }

  const dodgeChance = Math.min(0.22, defender.spi * 0.0008 + defender.multipliers.spi * 0.04)
  if (Math.random() < dodgeChance) {
    return { damage: 0, heal: 0, effect: 'dodge' }
  }

  let damage = baseDamage(attacker, skill)
  const blockChance = Math.min(0.18, defender.def * 0.0006)
  if (Math.random() < blockChance) {
    damage = Math.round(damage * 0.35)
    return { damage, heal: 0, effect: 'block' }
  }

  const critChance = Math.min(0.25, attacker.multipliers.atk * 0.05 + skill.multiplier * 0.02)
  if (Math.random() < critChance) {
    damage = Math.round(damage * 1.65)
    return { damage, heal: 0, effect: 'crit' }
  }

  damage = Math.max(1, damage - Math.round(defender.def * defender.multipliers.def * 0.35))
  return { damage, heal: 0, effect: 'hit' }
}

function buildCombatant(
  general: General,
  weapon: Weapon,
  player: PlayerStats,
  manual: { def: ManualDef; owned: OwnedManual },
  levelOffset = 0,
): Combatant {
  const level = player.level + levelOffset
  const maxHp = Math.round(player.maxHp * general.multipliers.hp * HP_SCALE)
  const battleWeapon = scaleWeaponForBattle(weapon, player.level)
  return {
    name: general.name,
    generalId: general.id,
    weapon: battleWeapon,
    level,
    hp: maxHp,
    maxHp,
    atk: player.atk,
    def: player.def,
    spi: player.spi,
    multipliers: general.multipliers,
    manualId: manual.def.id,
    manualName: manual.def.name,
  }
}

export function buildPlayerCombatant(
  general: General,
  weapon: Weapon,
  player: PlayerStats,
  manual: { def: ManualDef; owned: OwnedManual },
): Combatant {
  return buildCombatant(general, weapon, player, manual)
}

export function buildEnemyCombatant(
  general: General,
  weapon: Weapon,
  player: PlayerStats,
  manual?: { def: ManualDef; owned: OwnedManual },
): Combatant {
  const enemyManual =
    manual ??
    (() => {
      const def = getFoundationManual(weapon.type)
      return { def, owned: createFoundationOwned(weapon.type) }
    })()
  return buildCombatant(general, weapon, player, enemyManual, Math.floor(Math.random() * 3))
}

export function simulateBattle(
  playerSide: Combatant,
  enemySide: Combatant,
  playerManual: { def: ManualDef; owned: OwnedManual },
  enemyManual: { def: ManualDef; owned: OwnedManual },
): BattleResult {
  const player = { ...playerSide, hp: playerSide.maxHp }
  const enemy = { ...enemySide, hp: enemySide.maxHp }
  const actions: BattleAction[] = []
  const totalRounds = 14 + Math.floor(Math.random() * 5)

  for (let round = 1; round <= totalRounds; round += 1) {
    if (player.hp <= 0 || enemy.hp <= 0) break

    const order: Array<'player' | 'enemy'> =
      player.spi * player.multipliers.spi >= enemy.spi * enemy.multipliers.spi
        ? ['player', 'enemy']
        : ['enemy', 'player']

    for (const side of order) {
      if (player.hp <= 0 || enemy.hp <= 0) break

      const attacker = side === 'player' ? player : enemy
      const defender = side === 'player' ? enemy : player
      const manual = side === 'player' ? playerManual : enemyManual
      const skill = pickSkillFromManual(
        manual.def,
        manual.owned,
        round,
        totalRounds,
        attacker.hp / attacker.maxHp,
        defender.hp / defender.maxHp,
      )
      const { damage, heal, effect } = resolveHit(attacker, defender, skill)

      if (heal > 0) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal)
      } else {
        defender.hp = Math.max(0, defender.hp - damage)
      }

      actions.push({
        round,
        actorSide: side,
        actorName: attacker.name,
        weaponName: attacker.weapon.name,
        skillName: skill.name,
        skillType: skill.weaponType,
        manualName: manual.def.name,
        damage,
        heal,
        effect,
        description: describe(effect, skill.name, defender.name),
        actorHpAfter: attacker.hp,
        targetHpAfter: defender.hp,
      })
    }
  }

  const playerWon = player.hp > 0 && player.hp >= enemy.hp

  return {
    actions,
    totalRounds,
    playerWon,
    rewards: {
      exp: playerWon ? 55 : 22,
      gold: playerWon ? 45 : 18,
      weaponExp: playerWon ? 20 : 8,
      insight: playerWon ? BATTLE_INSIGHT_WIN : BATTLE_INSIGHT_LOSE,
    },
  }
}
