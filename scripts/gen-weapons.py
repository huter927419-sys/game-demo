#!/usr/bin/env python3
"""Generate per-weapon art via shqbb gpt-image-2."""
from __future__ import annotations

import base64
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

API = 'https://api.shqbb.com/v1/images/generations'
KEY = os.environ.get('SHQBB_KEY', '').strip()
OUT = Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'weapons'

WEAPONS = [
  ('blade-001', '破菜刀', 'blade', 'common', 'a crude kitchen cleaver with chipped iron edge, humble everyday forge marks'),
  ('blade-002', '铁刀', 'blade', 'fine', 'a plain tempered iron war dao, practical guard, no ornament'),
  ('blade-003', '百炼刀', 'blade', 'spirit', 'a refined hundred-fold forged chinese dao with cold blue-steel sheen'),
  ('blade-004', '灵刀', 'blade', 'immortal', 'a spirit dao with faint flowing qi along the edge, elegant immortal metal'),
  ('blade-005', '神刀', 'blade', 'divine', 'a divine sky-cleaving dao, majestic crimson-gold aura, legendary chinese blade'),
  ('sword-101', '木剑', 'sword', 'common', 'a simple polished wooden practice jian, plain hilt wrapping'),
  ('sword-102', '铁剑', 'sword', 'fine', 'a straight iron chinese jian, balanced plain fittings'),
  ('sword-103', '青钢剑', 'sword', 'spirit', 'a cyan-steel jian with cool greenish metal gleam'),
  ('sword-104', '七星剑', 'sword', 'immortal', 'a seven-star immortal jian, subtle star inlays on the blade'),
  ('sword-105', '轩辕剑', 'sword', 'divine', 'the legendary Xuanyuan sword, ancient imperial divine radiance'),
  ('spear-201', '木枪', 'spear', 'common', 'a simple wooden training spear with plain iron tip'),
  ('spear-202', '铁枪', 'spear', 'fine', 'a sturdy iron chinese spear, red tassel, practical shaft'),
  ('spear-203', '龙纹枪', 'spear', 'spirit', 'a spear engraved with dragon patterns, refined metal tip'),
  ('spear-204', '灵枪', 'spear', 'immortal', 'a spirit spear with flowing light along the shaft'),
  ('spear-205', '火尖枪', 'spear', 'divine', 'Nezha Fire-tipped Spear, flaming spearhead, divine mythic weapon'),
  ('staff-301', '木棍', 'staff', 'common', 'a plain hardwood quarterstaff, simple and sturdy'),
  ('staff-302', '铁棍', 'staff', 'fine', 'a solid iron staff, dark metal, martial weapon'),
  ('staff-303', '镔铁棍', 'staff', 'spirit', 'a refined wrought-iron staff with subtle etched rings'),
  ('staff-304', '灵棍', 'staff', 'immortal', 'a spirit staff with soft golden qi bands'),
  ('staff-305', '如意金箍棒', 'staff', 'divine', 'Ruyi Jingu Bang golden-banded staff of Sun Wukong, mythic divine weapon'),
  ('fan-401', '纸扇', 'fan', 'common', 'a simple folded paper folding fan, bamboo ribs'),
  ('fan-402', '铁骨扇', 'fan', 'fine', 'an iron-ribbed war fan, sturdy metal spines'),
  ('fan-403', '灵羽扇', 'fan', 'spirit', 'a spirit feather fan with luminous soft plumes'),
  ('fan-404', '风灵扇', 'fan', 'immortal', 'an immortal wind fan with swirling breeze motifs'),
  ('fan-405', '芭蕉扇', 'fan', 'divine', 'the mythic banana leaf fan, oversized palm-leaf divine fan'),
]

QUALITY = {
  'common': 'muted silver-gray metal, plain humble finish',
  'fine': 'clean tempered steel, modest craftsmanship',
  'spirit': 'subtle spirit glow, refined magical metal',
  'immortal': 'soft gilt immortal aura #B58A45 accents',
  'divine': 'divine radiance, legendary mythic presence, richer ornament',
}

TYPE_NAME = {
  'blade': 'chinese dao blade',
  'sword': 'chinese jian sword',
  'spear': 'chinese spear',
  'staff': 'chinese staff cudgel',
  'fan': 'chinese folding fan',
}

def prompt_for(wid: str, name: str, wtype: str, quality: str, detail: str) -> str:
  return (
    f'Game UI item icon of chinese mythic weapon 「{name}」, a single {TYPE_NAME[wtype]}, '
    f'{detail}. Quality tier {quality}: {QUALITY[quality]}. '
    'Centered hero product shot, weapon fully visible, slight three-quarter angle, '
    'clean soft parchment gradient background #F8F6F2 to #EFE6D6, no character, no hand, '
    'no text, no UI frame, high detail mobile game asset, elegant xianxia style, '
    'studio lighting, sharp silhouette readable at small size'
  )

def generate(wid: str, name: str, wtype: str, quality: str, detail: str) -> Path:
  out = OUT / f'{wid}.png'
  if out.exists() and out.stat().st_size > 50_000:
    print(f'skip existing {out.name}')
    return out
  body = {
    'model': 'gpt-image-2',
    'prompt': prompt_for(wid, name, wtype, quality, detail),
    'n': 1,
    'size': '1024x1024',
    'quality': 'high',
    'output_format': 'png',
    'response_format': 'b64_json',
  }
  req = urllib.request.Request(
    API,
    data=json.dumps(body).encode(),
    headers={
      'Authorization': f'Bearer {KEY}',
      'Content-Type': 'application/json',
    },
    method='POST',
  )
  print(f'generating {wid} {name} ...', flush=True)
  with urllib.request.urlopen(req, timeout=300) as resp:
    data = json.loads(resp.read().decode())
  if 'error' in data:
    raise RuntimeError(data['error'])
  raw = base64.b64decode(data['data'][0]['b64_json'])
  out.write_bytes(raw)
  print(f'saved {out} ({len(raw)} bytes) size={data.get("size")}', flush=True)
  return out

def main() -> None:
  if not KEY:
    raise SystemExit('SHQBB_KEY missing')
  OUT.mkdir(parents=True, exist_ok=True)
  failed = []
  for item in WEAPONS:
    try:
      generate(*item)
      time.sleep(1)
    except Exception as e:
      print(f'FAIL {item[0]}: {e}', flush=True)
      failed.append((item[0], str(e)))
      time.sleep(2)
  Path('/tmp/gen-weapons-result.json').write_text(json.dumps({'failed': failed}, ensure_ascii=False, indent=2))
  print('DONE failed=', len(failed), flush=True)

if __name__ == '__main__':
  main()
