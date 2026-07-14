#!/usr/bin/env python3
"""Generate immortal general portraits + posters via shqbb gpt-image-2."""

from __future__ import annotations

import base64
import json
import os
import time
import urllib.request
from pathlib import Path

API = 'https://api.shqbb.com/v1/images/generations'
KEY = os.environ.get('SHQBB_KEY', '').strip()
OUT = Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'chars'

PORTRAIT_PREFIX = (
  'Chinese xianxia mobile game character portrait, full body three-quarter view, '
  'single hero centered, feet near bottom, soft parchment beige mist background, '
  'elegant mythic armor, high detail, no text, no UI frame, no watermark, '
)
POSTER_PREFIX = (
  'Chinese xianxia cinematic character key art, wide landscape composition, '
  'single hero dominant in frame, dramatic clouds and immortal aura, '
  'soft gold and cyan lighting, parchment-fog atmosphere, high detail game poster, '
  'no text, no logo, no UI, '
)
SUFFIX = (
  'Journey to the West mythic style, clean readable silhouette, '
  'studio-quality concept art'
)

GENERALS = [
  {
    'code': '001',
    'id': 'sunwukong',
    'name': '孙悟空',
    'portrait': (
      'Sun Wukong Monkey King, golden circlet, phoenix-feather cap, tiger-skin skirt, '
      'holding Ruyi Jingu Bang staff, fiery eyes, mischievous heroic stance facing left'
    ),
    'poster': (
      'Sun Wukong leaping on somersault cloud above mountains, golden staff extended, '
      'divine monkey aura and swirling clouds'
    ),
  },
  {
    'code': '002',
    'id': 'erlang',
    'name': '二郎神',
    'portrait': (
      'Erlang Shen Yang Jian, third heavenly eye on forehead, silver-white armor, '
      'holding three-pointed double-edged spear, celestial hound Xiaotian beside him, '
      'calm martial stance facing left'
    ),
    'poster': (
      'Erlang Shen standing on cliff under immortal sky, third eye glowing, '
      'three-pointed spear raised, Xiaotian howling, solemn divine presence'
    ),
  },
  {
    'code': '003',
    'id': 'nezha',
    'name': '哪吒',
    'portrait': (
      'Nezha youthful immortal prince, lotus incarnation, wind-fire wheels under feet, '
      'red sash Huntian Ling wrapping arms, holding Fire-tipped Spear, '
      'fierce agile pose facing left'
    ),
    'poster': (
      'Nezha racing through flaming clouds on wind-fire wheels, '
      'Fire-tipped Spear thrusting forward, red sash trailing like comet'
    ),
  },
  {
    'code': '004',
    'id': 'niemowang',
    'name': '牛魔王',
    'portrait': (
      'Bull Demon King Niu Mowang, powerful ox-demon warlord, '
      'dark crimson armor with horned helm, massive iron staff, '
      'towering muscular build, aggressive stance facing left'
    ),
    'poster': (
      'Bull Demon King roaring atop volcanic peak, huge iron staff planted, '
      'storm clouds and demon qi erupting around him'
    ),
  },
  {
    'code': '005',
    'id': 'tieshan',
    'name': '铁扇公主',
    'portrait': (
      'Princess Iron Fan Tieshan Gongzhu, elegant demoness princess, '
      'ornate crimson-gold robes, holding Banana Leaf Fan Bajiao Shan, '
      'poised graceful stance facing left'
    ),
    'poster': (
      'Princess Iron Fan unfurling the Banana Leaf Fan, '
      'gale and green-gold wind sweeping a fiery mountain landscape, regal silhouette'
    ),
  },
]


def generate(prompt: str, size: str, out: Path) -> None:
  if out.exists() and out.stat().st_size > 50_000:
    print(f'skip existing {out.name}', flush=True)
    return
  body = {
    'model': 'gpt-image-2',
    'prompt': prompt,
    'n': 1,
    'size': size,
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
  print(f'generating {out.name} ({size}) ...', flush=True)
  with urllib.request.urlopen(req, timeout=300) as resp:
    data = json.loads(resp.read().decode())
  if 'error' in data:
    raise RuntimeError(data['error'])
  raw = base64.b64decode(data['data'][0]['b64_json'])
  out.write_bytes(raw)
  print(f'saved {out} ({len(raw)} bytes) size={data.get("size")}', flush=True)


def main() -> None:
  if not KEY:
    raise SystemExit('SHQBB_KEY missing')
  OUT.mkdir(parents=True, exist_ok=True)
  failed: list[tuple[str, str]] = []
  for g in GENERALS:
    jobs = [
      (
        f'{PORTRAIT_PREFIX}{g["portrait"]}, {SUFFIX}',
        '1024x1536',
        OUT / f'char-{g["code"]}-left.png',
      ),
      (
        f'{POSTER_PREFIX}{g["poster"]}, {SUFFIX}',
        '1536x1024',
        OUT / f'char-{g["code"]}-poster.png',
      ),
    ]
    for prompt, size, path in jobs:
      try:
        generate(prompt, size, path)
        time.sleep(1)
      except Exception as e:
        print(f'FAIL {path.name}: {e}', flush=True)
        failed.append((path.name, str(e)))
        time.sleep(2)
  Path('/tmp/gen-generals-result.json').write_text(
    json.dumps({'failed': failed}, ensure_ascii=False, indent=2)
  )
  print('DONE failed=', len(failed), flush=True)


if __name__ == '__main__':
  main()
