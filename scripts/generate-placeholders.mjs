#!/usr/bin/env node
/**
 * 生成战斗占位 SVG（UTF-8，带中文标注）
 * 运行: node scripts/generate-placeholders.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets')

const CHARS = [
  { code: 1, name: '孙悟空', color: '#c89a38', accent: '#8b5e1a' },
  { code: 2, name: '二郎神', color: '#6c8cb4', accent: '#3d5a80' },
  { code: 3, name: '哪吒', color: '#c55b47', accent: '#8b3a2e' },
  { code: 4, name: '牛魔王', color: '#7a5c3e', accent: '#4a3520' },
  { code: 5, name: '铁扇公主', color: '#6d9f78', accent: '#3d6b4a' },
]

const BGS = [
  { id: 'bg-001', name: '花果山', sky: '#dce8d4', mid: '#9bb892', far: '#6d9470' },
  { id: 'bg-002', name: '火焰山', sky: '#f5dcc8', mid: '#d4845a', far: '#a84e32' },
  { id: 'bg-003', name: '南天门', sky: '#d8e4f0', mid: '#8aaed4', far: '#5a7ea8' },
  { id: 'bg-004', name: '东海龙宫', sky: '#cce8ee', mid: '#5aabbe', far: '#2d7a8f' },
  { id: 'bg-005', name: '昆仑山', sky: '#e8e0f0', mid: '#a898c8', far: '#6a5a8a' },
]

const WEAPONS = [
  { type: 'blade', label: '刀', stroke: '#c55b47' },
  { type: 'sword', label: '剑', stroke: '#6c8cb4' },
  { type: 'spear', label: '枪', stroke: '#7b63b9' },
  { type: 'staff', label: '棍', stroke: '#b58a45' },
  { type: 'fan', label: '扇', stroke: '#6d9f78' },
]

const SKILL_NAMES = {
  blade: ['劈刀', '横斩', '撩刀', '回身斩', '裂地斩', '狂风斩', '断岳斩', '开天斩'],
  sword: ['点剑', '刺剑', '撩剑', '格剑', '云剑', '剑气', '连环剑', '万剑归宗'],
  spear: ['扎枪', '拦枪', '拿枪', '崩枪', '挑枪', '回马枪', '游龙枪', '百鸟朝凤'],
  staff: ['劈棍', '扫棍', '撩棍', '点棍', '盘龙棍', '翻江棍', '镇山棍', '定海神棍'],
  fan: ['扇击', '扇扫', '风旋', '风卷', '风墙', '飓风', '神风', '狂岚'],
}

function write(rel, content) {
  const full = path.join(root, rel)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, content, 'utf8')
}

for (const c of CHARS) {
  for (const side of ['left', 'right']) {
    const flip = side === 'right' ? 'scale(-1,1) translate(-280,0)' : ''
    write(
      `chars/char-${String(c.code).padStart(3, '0')}-${side}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 360" fill="none">
  <g transform="${flip}">
    <ellipse cx="140" cy="328" rx="72" ry="14" fill="#2f2d2a" opacity="0.14"/>
    <path d="M88 118 Q140 48 192 118 L182 278 Q140 298 98 278Z" fill="${c.color}" opacity="0.32"/>
    <circle cx="140" cy="82" r="34" fill="${c.color}" opacity="0.45"/>
    <path d="M118 128 L162 128 L156 258 L124 258Z" fill="${c.accent}" opacity="0.55"/>
    <path d="M108 148 Q140 168 172 148" stroke="${c.accent}" stroke-width="3" opacity="0.4"/>
  </g>
  <rect x="8" y="8" width="64" height="22" rx="6" fill="rgba(255,255,255,0.75)"/>
  <text x="40" y="23" text-anchor="middle" fill="#7e786f" font-size="11" font-family="Noto Serif SC, serif">${c.name}</text>
  <text x="140" y="352" text-anchor="middle" fill="#9a948c" font-size="10" font-family="sans-serif">占位 · ${side}</text>
</svg>`,
    )
  }
}

for (const bg of BGS) {
  write(
    `backgrounds/${bg.id}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" fill="none">
  <rect width="800" height="500" fill="${bg.sky}"/>
  <circle cx="640" cy="80" r="52" fill="#f5ecd8" opacity="0.9"/>
  <path d="M0 340 Q200 260 400 310 T800 290 V500 H0Z" fill="${bg.mid}" opacity="0.75"/>
  <path d="M80 360 Q300 200 520 320 T800 240 V500 H80Z" fill="${bg.far}" opacity="0.85"/>
  <text x="400" y="42" text-anchor="middle" fill="#fff" font-size="22" font-family="Noto Serif SC, serif" letter-spacing="6" opacity="0.85">${bg.name}</text>
  <text x="400" y="470" text-anchor="middle" fill="#fff" font-size="12" font-family="sans-serif" opacity="0.5">背景占位</text>
</svg>`,
  )
}

for (const w of WEAPONS) {
  const bladePath =
    w.type === 'fan'
      ? '<path d="M100 200 Q180 80 260 200 Q180 240 100 200Z" fill="none" stroke="' + w.stroke + '" stroke-width="4"/>'
      : w.type === 'spear'
        ? '<line x1="80" y1="280" x2="220" y2="80" stroke="' + w.stroke + '" stroke-width="5" stroke-linecap="round"/>'
        : w.type === 'staff'
          ? '<line x1="90" y1="290" x2="210" y2="70" stroke="' + w.stroke + '" stroke-width="8" stroke-linecap="round"/>'
          : w.type === 'sword'
            ? '<line x1="180" y1="60" x2="180" y2="280" stroke="' + w.stroke + '" stroke-width="4"/><line x1="150" y1="100" x2="210" y2="100" stroke="' + w.stroke + '" stroke-width="3"/>'
            : '<path d="M70 250 L230 110" stroke="' + w.stroke + '" stroke-width="6" stroke-linecap="round"/><path d="M230 110 L250 90" stroke="' + w.stroke + '" stroke-width="4" stroke-linecap="round"/>'

  write(
    `weapons/weapon-${w.type}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
  <circle cx="60" cy="60" r="54" fill="#faf8f4" stroke="#e6e1d8"/>
  ${bladePath}
  <text x="60" y="108" text-anchor="middle" fill="#9a948c" font-size="11" font-family="serif">${w.label}</text>
</svg>`,
  )
}

for (const [type, names] of Object.entries(SKILL_NAMES)) {
  const stroke = WEAPONS.find((w) => w.type === type)?.stroke ?? '#b58a45'
  names.forEach((name, i) => {
    const idx = String(i + 1).padStart(2, '0')
    const yArc = 180 + (i % 3) * 20
    write(
      `skills/skill-${type}-${idx}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 440" fill="none">
  <rect width="360" height="440" rx="14" fill="#faf8f4"/>
  <rect x="16" y="16" width="328" height="408" rx="10" fill="#fff" stroke="#e6e1d8"/>
  <path d="M36 ${yArc} H324" stroke="#e6e1d8" stroke-width="2" opacity="0.6"/>
  <path d="M50 ${yArc - 30} Q180 ${yArc - 90} 310 ${yArc + 10}" stroke="${stroke}" stroke-width="14" stroke-linecap="round" opacity="0.8"/>
  <path d="M50 ${yArc - 30} Q180 ${yArc - 90} 310 ${yArc + 10}" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.35"/>
  <text x="180" y="380" text-anchor="middle" fill="#2f2d2a" font-size="20" font-family="Noto Serif SC, serif" letter-spacing="4">【${name}】</text>
  <text x="180" y="410" text-anchor="middle" fill="#9a948c" font-size="11" font-family="sans-serif">招式占位</text>
</svg>`,
    )
  })
  // fallback generic
  write(
    `skills/skill-${type}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 440" fill="none">
  <rect width="360" height="440" rx="14" fill="#faf8f4"/>
  <path d="M50 220 Q180 120 310 240" stroke="${stroke}" stroke-width="12" stroke-linecap="round" opacity="0.75"/>
  <text x="180" y="400" text-anchor="middle" fill="#9a948c" font-size="14" font-family="serif">招式占位</text>
</svg>`,
  )
}

console.log('Placeholder SVGs generated under public/assets/')
