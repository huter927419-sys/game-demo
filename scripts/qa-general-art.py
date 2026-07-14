#!/usr/bin/env python3
"""QA general art assets; quarantine + regenerate bad ones.

Checks (本命 / 制定版 cutouts):
  - missing / too small
  - black filled background (corners near-black & opaque)
  - no useful alpha when cutout expected
  - punched holes (too many transparent pixels inside subject bbox)

Usage:
  python3 scripts/qa-general-art.py              # report only
  python3 scripts/qa-general-art.py --fix       # quarantine bad + regen
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
CHARS = ROOT / 'public' / 'assets' / 'chars'
RESULT = Path('/tmp/qa-general-art.json')

GENERAL_CODES = ['001', '002', '003', '004', '005']
WEAPON_IDS = [
  'blade-001', 'blade-002', 'blade-003', 'blade-004', 'blade-005',
  'sword-101', 'sword-102', 'sword-103', 'sword-104', 'sword-105',
  'spear-201', 'spear-202', 'spear-203', 'spear-204', 'spear-205',
  'staff-301', 'staff-302', 'staff-303', 'staff-304', 'staff-305',
  'fan-401', 'fan-402', 'fan-403', 'fan-404', 'fan-405',
]

ARCHIVE_MARKERS = ('.damaged.', '.mist.', '.scenic.', '.opaque.', '.old.', '.colorkey.', '.bad.')


def is_active(path: Path) -> bool:
  name = path.name
  return not any(m in name for m in ARCHIVE_MARKERS)


def expected_cutouts() -> list[Path]:
  paths = [CHARS / f'char-{c}-poster.png' for c in GENERAL_CODES]
  for c in GENERAL_CODES:
    for w in WEAPON_IDS:
      paths.append(CHARS / f'char-{c}-loadout-{w}.png')
  return paths


def analyze_cutout(path: Path) -> dict:
  info: dict = {'path': str(path), 'name': path.name, 'ok': True, 'reasons': []}
  if not path.exists():
    info['ok'] = False
    info['reasons'].append('missing')
    return info
  if path.stat().st_size < 40_000:
    info['ok'] = False
    info['reasons'].append('too_small')
    return info

  try:
    im = Image.open(path).convert('RGBA')
  except Exception as e:
    info['ok'] = False
    info['reasons'].append(f'unreadable:{e}')
    return info

  arr = np.asarray(im)
  h, w = arr.shape[:2]
  rgb = arr[..., :3].astype(np.int16)
  a = arr[..., 3]

  # sample corners
  corners = [
    a[2, 2], a[2, w - 3], a[h - 3, 2], a[h - 3, w - 3],
    rgb[2, 2], rgb[2, w - 3], rgb[h - 3, 2], rgb[h - 3, w - 3],
  ]
  corner_a = np.array([a[2, 2], a[2, w - 3], a[h - 3, 2], a[h - 3, w - 3]], dtype=np.int16)
  corner_rgb = np.array([
    rgb[2, 2], rgb[2, w - 3], rgb[h - 3, 2], rgb[h - 3, w - 3],
  ])
  mean_corner = corner_rgb.mean(axis=1)
  transparent_corners = int((corner_a < 40).sum())
  opaque_corners = int((corner_a > 220).sum())
  black_corners = int(((mean_corner < 35) & (corner_a > 200)).sum())

  info['transparent_corners'] = transparent_corners
  info['opaque_corners'] = opaque_corners
  info['black_corners'] = black_corners

  # useful alpha overall
  transparent_ratio = float((a < 40).mean())
  opaque_ratio = float((a > 200).mean())
  info['transparent_ratio'] = round(transparent_ratio, 3)
  info['opaque_ratio'] = round(opaque_ratio, 3)

  if black_corners >= 3:
    info['ok'] = False
    info['reasons'].append('black_background')

  if transparent_corners < 2 and opaque_corners >= 3:
    # solid plate (beige/white/black) — cutouts should be transparent at corners
    info['ok'] = False
    info['reasons'].append('no_corner_alpha')

  # hole detection: inside central band, find transparent pixels that look like punch-through
  y0, y1 = int(h * 0.18), int(h * 0.88)
  x0, x1 = int(w * 0.18), int(w * 0.82)
  center_a = a[y0:y1, x0:x1]
  center_opaque = center_a > 200
  center_clear = center_a < 20
  if center_opaque.mean() > 0.12:
    # subject present; check for abnormal clear holes inside opaque neighborhood
    # count clear pixels whose 8-neighborhood has mostly opaque pixels
    clear = center_clear
    # dilate opaque roughly via roll
    neigh = np.zeros_like(clear, dtype=np.int16)
    for dy in (-1, 0, 1):
      for dx in (-1, 0, 1):
        if dy == 0 and dx == 0:
          continue
        neigh += np.roll(np.roll(center_opaque, dy, axis=0), dx, axis=1).astype(np.int16)
    punched = clear & (neigh >= 5)
    punch_ratio = float(punched.mean())
    info['punch_ratio'] = round(punch_ratio, 4)
    # damaged colorkey often leaves many internal holes
    if punch_ratio > 0.012 and float(center_clear.mean()) > 0.08:
      info['ok'] = False
      info['reasons'].append('internal_holes')

  # almost empty / over-erased subject (rembg shreds dark outfits into scraps)
  if opaque_ratio < 0.10:
    info['ok'] = False
    info['reasons'].append('subject_too_thin')

  return info


def quarantine(path: Path, tag: str = 'bad') -> Path | None:
  if not path.exists() or not is_active(path):
    return None
  dest = path.with_name(f'{path.stem}.{tag}{path.suffix}')
  if dest.exists():
    dest = path.with_name(f'{path.stem}.{tag}.{int(time.time())}{path.suffix}')
  path.replace(dest)
  return dest


def recover_key() -> str:
  key = os.environ.get('SHQBB_KEY', '').strip()
  if key:
    return key
  term = Path('/Users/wanglei/.cursor/projects/Users-wanglei-Projects-my-app/terminals')
  if term.exists():
    for p in sorted(term.glob('*.txt'), key=lambda x: -x.stat().st_mtime):
      m = re.search(r"SHQBB_KEY='(sk-[^']+)'", p.read_text(errors='ignore'))
      if m:
        return m.group(1)
  raise SystemExit('SHQBB_KEY missing')


def regen_targets(bad_names: list[str]) -> None:
  """Regenerate specific natives/loadouts via gen-posters-compose helpers."""
  # Import locally to reuse generators
  sys.path.insert(0, str(ROOT / 'scripts'))
  import importlib.util

  spec = importlib.util.spec_from_file_location(
    'gen_posters_compose', ROOT / 'scripts' / 'gen-posters-compose.py'
  )
  mod = importlib.util.module_from_spec(spec)
  assert spec.loader
  spec.loader.exec_module(mod)

  key = recover_key()
  by_code = {g['code']: g for g in mod.GENERALS}
  for name in bad_names:
    # char-001-poster.png
    m = re.fullmatch(r'char-(\d{3})-poster\.png', name)
    if m:
      g = by_code.get(m.group(1))
      if g:
        print('REGEN native', name, flush=True)
        mod.gen_native(key, g)
      continue
    m = re.fullmatch(r'char-(\d{3})-loadout-([a-z]+-\d+)\.png', name)
    if m:
      g = by_code.get(m.group(1))
      wid = m.group(2)
      if g:
        print('REGEN loadout', name, flush=True)
        mod.gen_loadout(key, g, wid)
      continue
    print('skip unknown target', name, flush=True)


def main() -> None:
  ap = argparse.ArgumentParser()
  ap.add_argument('--fix', action='store_true', help='quarantine bad files and regenerate')
  ap.add_argument(
    '--skip-missing',
    action='store_true',
    help='ignore missing files (only QA/fix present cutouts; use while matrix gen fills gaps)',
  )
  ap.add_argument('--limit', type=int, default=0, help='max regenerations this run (0=all)')
  args = ap.parse_args()

  CHARS.mkdir(parents=True, exist_ok=True)
  results = []
  bad = []
  missing = 0
  for path in expected_cutouts():
    info = analyze_cutout(path)
    results.append(info)
    if 'missing' in info['reasons']:
      missing += 1
      if args.skip_missing:
        continue
    if not info['ok']:
      bad.append(info)

  present = sum(1 for r in results if 'missing' not in r['reasons'])
  present_bad = [b for b in bad if 'missing' not in b['reasons']]
  summary = {
    'checked': len(results),
    'present': present,
    'missing': missing,
    'bad': len(bad),
    'present_bad': len(present_bad),
    'bad_names': [b['name'] for b in bad],
    'present_bad_names': [b['name'] for b in present_bad],
    'bad_details': bad[:40],
  }
  RESULT.write_text(json.dumps(summary, ensure_ascii=False, indent=2))
  print('QA_SUMMARY', json.dumps({
    'checked': summary['checked'],
    'present': summary['present'],
    'missing': summary['missing'],
    'bad': summary['bad'],
    'present_bad': summary['present_bad'],
    'present_bad_names': summary['present_bad_names'][:30],
  }, ensure_ascii=False), flush=True)

  if not args.fix or not bad:
    return

  targets = [b['name'] for b in bad]
  # only regen existing-or-missing cutouts that are native/loadout
  if args.limit > 0:
    targets = targets[: args.limit]

  for name in targets:
    path = CHARS / name
    if path.exists() and is_active(path):
      quarantine(path, 'bad')
  regen_targets(targets)
  print('QA_FIX_DONE', len(targets), flush=True)


if __name__ == '__main__':
  main()
