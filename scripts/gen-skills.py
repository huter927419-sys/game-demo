#!/usr/bin/env python3
"""Generate 40 weapon skill icons via gpt-image-2."""

from __future__ import annotations

import base64
import json
import os
import re
import time
import urllib.request
from pathlib import Path

API_CANDIDATES = [
  ('https://api.shqbb.com', 'SHQBB', {'quality': 'high', 'output_format': 'png'}),
  ('https://sz.uyilink.com', 'UYI', None),
]

OUT = Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'skills'

PREFIX = (
  'Chinese xianxia mobile game skill icon card, single martial technique illustration, '
  'centered dynamic action silhouette of a weapon strike effect only, no full character face, '
  'no readable text, no UI frame, soft parchment beige background, elegant mythic energy trails, '
  'high detail game VFX icon, '
)
SUFFIX = (
  ', Journey to the West immortal combat style, clean readable silhouette at small size, '
  'studio concept art'
)

SKILLS: list[tuple[str, str, str]] = [
  # blade
  ('skill-blade-01', '劈刀', 'downward cleaving Chinese dao slash, simple vertical blade arc, modest steel flash'),
  ('skill-blade-02', '横斩', 'horizontal sweeping dao cut, wide crescent blade trail, sharp wind streak'),
  ('skill-blade-03', '撩刀', 'upward rising dao lift-slash, ascending bright arc from ground, sparks'),
  ('skill-blade-04', '回身斩', 'spinning reverse dao slash, circular afterimage arcs, turning momentum'),
  ('skill-blade-05', '裂地斩', 'earth-splitting dao smash, cracked stone shockwave, heavy golden impact'),
  ('skill-blade-06', '狂风斩', 'tempest multi-slash dao storm, swirling wind blades, rapid slash streaks'),
  ('skill-blade-07', '断岳斩', 'mountain-breaking dao strike, cliff fracture and stone debris, thunderous force'),
  ('skill-blade-08', '开天斩', 'sky-rending legendary dao ultimate, heavenly rift light beam, divine gold-white blast'),
  # sword
  ('skill-sword-01', '点剑', 'precise jian tip thrust, tiny focused piercing spark'),
  ('skill-sword-02', '刺剑', 'straight lunging jian pierce, linear cyan thrust trail'),
  ('skill-sword-03', '撩剑', 'upward jian flick, elegant rising blade curve'),
  ('skill-sword-04', '格剑', 'defensive parry with crossed blade sparks, rebound flash'),
  ('skill-sword-05', '云剑', 'cloud-like flowing sword ribbons, soft misty blade paths'),
  ('skill-sword-06', '剑气', 'projected sword qi wave, crescent flying energy blade'),
  ('skill-sword-07', '连环剑', 'chain of consecutive sword thrusts, overlapping afterimages'),
  ('skill-sword-08', '万剑归宗', 'myriad swords converging to one point, storm of flying swords, divine climax'),
  # spear
  ('skill-spear-01', '扎枪', 'basic spear thrust, sharp forward tip flash'),
  ('skill-spear-02', '拦枪', 'blocking spear sweep, defensive lateral shaft barrier'),
  ('skill-spear-03', '拿枪', 'controlling spear bind, twisting shaft catch motion'),
  ('skill-spear-04', '崩枪', 'explosive upward spear snap, shock burst at tip'),
  ('skill-spear-05', '挑枪', 'lifting spear toss-up, rising target launch arc'),
  ('skill-spear-06', '回马枪', 'rearward reverse spear thrust while turning, surprise backstab trail'),
  ('skill-spear-07', '游龙枪', 'serpentine dragon spear dance, coiling green-gold dragon qi'),
  ('skill-spear-08', '百鸟朝凤', 'phoenix and bird silhouettes swirling around spear ultimate, fiery plume climax'),
  # staff
  ('skill-staff-01', '劈棍', 'overhead staff smash, simple downward impact ring'),
  ('skill-staff-02', '扫棍', 'wide low staff sweep, dust and wind along ground'),
  ('skill-staff-03', '撩棍', 'upward staff lift strike, rising blunt force arc'),
  ('skill-staff-04', '点棍', 'precise staff tip poke, concentrated force point'),
  ('skill-staff-05', '盘龙棍', 'staff spinning with coiling dragon motif, spiral qi'),
  ('skill-staff-06', '翻江棍', 'staff stirring river-like waves, water surge impact'),
  ('skill-staff-07', '镇山棍', 'mountain-suppressing staff slam, heavy earth quake rings'),
  ('skill-staff-08', '定海神棍', 'legendary sea-calming staff ultimate, ocean split and golden bands, divine staff radiance'),
  # fan
  ('skill-fan-01', '扇击', 'close-range folding fan strike, short wind puff'),
  ('skill-fan-02', '扇扫', 'horizontal fan sweep, soft crescent breeze'),
  ('skill-fan-03', '风旋', 'spiraling wind vortex from fan, cyan swirl'),
  ('skill-fan-04', '风卷', 'rolling wind coils pulling debris, stronger gale'),
  ('skill-fan-05', '风墙', 'protective wind wall barrier, soft green healing shimmer at edges'),
  ('skill-fan-06', '飓风', 'violent hurricane blades, cutting wind crescents'),
  ('skill-fan-07', '神风', 'divine wind blast, luminous immortal gale columns'),
  ('skill-fan-08', '狂岚', 'cataclysmic storm ultimate, sky-wide tempest and green-gold lightning winds'),
]


def recover_keys() -> dict[str, str]:
  keys: dict[str, str] = {}
  env_shqbb = os.environ.get('SHQBB_KEY', '').strip()
  env_uyi = os.environ.get('UYILINK_KEY', '').strip()
  if env_shqbb:
    keys['SHQBB'] = env_shqbb
  if env_uyi:
    keys['UYI'] = env_uyi
  if 'UYI' not in keys:
    keys['UYI'] = 'sk-bNQKhkiHZX7KsufCm4AMAqzlPBSyKmSl5gulS7Vj5ZUBi5ki'
  term = Path('/Users/wanglei/.cursor/projects/Users-wanglei-Projects-my-app/terminals')
  if term.exists() and 'SHQBB' not in keys:
    for p in sorted(term.glob('*.txt'), key=lambda x: -x.stat().st_mtime):
      m = re.search(r"SHQBB_KEY='(sk-[^']+)'", p.read_text(errors='ignore'))
      if m:
        keys['SHQBB'] = m.group(1)
        break
  return keys


def generate(base: str, key: str, prompt: str, extra: dict | None, timeout: int = 300) -> tuple[bytes, object]:
  body: dict = {
    'model': 'gpt-image-2',
    'prompt': prompt,
    'n': 1,
    'size': '1024x1024',
    'response_format': 'b64_json',
  }
  if extra:
    body.update(extra)
  req = urllib.request.Request(
    base.rstrip('/') + '/v1/images/generations',
    data=json.dumps(body).encode(),
    headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'},
    method='POST',
  )
  with urllib.request.urlopen(req, timeout=timeout) as resp:
    data = json.loads(resp.read().decode())
  if 'error' in data:
    raise RuntimeError(data['error'])
  item = data['data'][0]
  b64 = item.get('b64_json') or ''
  if not b64:
    raise RuntimeError(f'no b64 keys={list(item.keys())}')
  return base64.b64decode(b64.split(',')[-1]), data.get('size')


def probe(base: str, key: str, label: str, extra: dict | None) -> bool:
  print(f'=== probe {label} ===', flush=True)
  try:
    probe_extra = dict(extra or {})
    if 'quality' in probe_extra:
      probe_extra['quality'] = 'low'
    raw, size = generate(
      base,
      key,
      'tiny cyan spark skill test icon, parchment background, no text',
      probe_extra,
      timeout=180,
    )
    Path(f'/tmp/probe_skill_{label}.png').write_bytes(raw)
    print(label, 'PROBE_OK', len(raw), 'api_size', size, flush=True)
    return True
  except Exception as e:
    print(label, 'PROBE_FAIL', e, flush=True)
    return False


def main() -> None:
  keys = recover_keys()
  apis: list[tuple[str, str, str, dict | None]] = []
  for base, key_name, extra in API_CANDIDATES:
    key = keys.get(key_name, '')
    if not key:
      print('skip', key_name, 'no key', flush=True)
      continue
    if probe(base, key, key_name.lower(), extra):
      apis.append((base, key, key_name.lower(), extra))
  if not apis:
    raise SystemExit('NO_API_AVAILABLE')

  print('APIS', [a[2] for a in apis], flush=True)
  OUT.mkdir(parents=True, exist_ok=True)
  failed: list[tuple[str, str]] = []

  for filename, name, subject in SKILLS:
    out = OUT / f'{filename}.png'
    if out.exists() and out.stat().st_size > 50_000:
      print(f'skip existing {out.name}', flush=True)
      continue
    prompt = f'{PREFIX}{subject}{SUFFIX}'
    ok = False
    for base, key, label, extra in apis:
      for attempt in range(1, 4):
        print(f'=== {filename} {name} via {label} attempt {attempt} ===', flush=True)
        try:
          raw, size = generate(base, key, prompt, extra, timeout=300)
          out.write_bytes(raw)
          print('saved', out, len(raw), 'api_size', size, flush=True)
          ok = True
          break
        except Exception as e:
          print('FAIL', e, flush=True)
          time.sleep(2)
      if ok:
        break
    if not ok:
      failed.append((filename, name))
    time.sleep(0.8)

  Path('/tmp/gen-skills-result.json').write_text(
    json.dumps({'failed': failed}, ensure_ascii=False, indent=2)
  )
  print('=== final count ===', flush=True)
  pngs = sorted(OUT.glob('skill-*-*.png'))
  print('png_count', len(pngs), flush=True)
  print('DONE failed=', len(failed), failed, flush=True)


if __name__ == '__main__':
  main()
