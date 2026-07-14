#!/usr/bin/env python3
"""Pre-generate all general × weapon art for runtime lookup.

Counts (5 generals × 25 weapons):
  本命版   char-{code}-poster.png                              × 5     (透明底)
  制定版   char-{code}-loadout-{weaponId}.png                  × 125   (透明底)
  对战海报 char-{ally}-poster-{weaponId}-vs-{enemy}.png        × 625   (制定己方 vs 本命敌方，含同将自战)

Resume-safe: skips existing files >50KB.
Modes via GENERAL_ART_MODE: native | loadout | battle-poster | matrix
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
import struct
import subprocess
import time
import urllib.request
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHARS = ROOT / 'public' / 'assets' / 'chars'
BGS = ROOT / 'public' / 'assets' / 'backgrounds'
WEAPONS_DIR = ROOT / 'public' / 'assets' / 'weapons'
API_BASE = 'https://api.shqbb.com'

GENERALS = [
  {'code': '001', 'name': '孙悟空', 'bg': 'bg-001', 'native_weapon': 'staff-305', 'native_name': '如意金箍棒',
   'native_hint': 'holding the golden Ruyi Jingu Bang staff from the weapon reference'},
  {'code': '002', 'name': '二郎神', 'bg': 'bg-003', 'native_weapon': 'blade-005', 'native_name': '三尖两刃刀',
   'native_hint': 'holding a three-pointed double-edged spear-blade; reshape weapon ref into Erlang trident-blade polearm'},
  {'code': '003', 'name': '哪吒', 'bg': 'bg-005', 'native_weapon': 'spear-205', 'native_name': '火尖枪',
   'native_hint': 'holding the Fire-tipped Spear from the weapon reference, flaming tip'},
  {'code': '004', 'name': '牛魔王', 'bg': 'bg-002', 'native_weapon': 'staff-303', 'native_name': '混铁棍',
   'native_hint': 'holding a massive dark mixed-iron staff; use staff reference, heavier and darker'},
  {'code': '005', 'name': '铁扇公主', 'bg': 'bg-002', 'native_weapon': 'fan-405', 'native_name': '芭蕉扇',
   'native_hint': 'holding the Banana Leaf Fan from the weapon reference, unfurled'},
]

WEAPON_IDS = [
  'blade-001', 'blade-002', 'blade-003', 'blade-004', 'blade-005',
  'sword-101', 'sword-102', 'sword-103', 'sword-104', 'sword-105',
  'spear-201', 'spear-202', 'spear-203', 'spear-204', 'spear-205',
  'staff-301', 'staff-302', 'staff-303', 'staff-304', 'staff-305',
  'fan-401', 'fan-402', 'fan-403', 'fan-404', 'fan-405',
]

TRANSPARENT_BG = (
  'CRITICAL cutout pipeline: paint the character on a plain MEDIUM TEAL studio backdrop '
  '(solid #3D8B9A, evenly lit). Do NOT use black, white, light gray, beige parchment, gradients, scenes, or floor. '
  'Do NOT draw checkerboard. '
  'Character must hold the weapon firmly in hand — blade connected to handle, no floating detached weapon parts. '
  'Weapon metal must stay opaque solid steel matching image 2 — NEVER white, never milky, never glass, never missing blade body. '
  'Clean intact silhouette, face hands and weapon complete, no holes punched through the subject. '
  'Leave generous empty teal margin around the full figure including head, feet, weapon tips and flowing cloth'
)

# Loadouts often keep the general's native weapon from the portrait ref — forbid dual arms.
ONE_WEAPON = (
  'CRITICAL weapon rule: the character holds EXACTLY ONE weapon — only the weapon shown in image 2. '
  'Completely REMOVE every other weapon from the character reference (staff, spear, sword, sabre, blade, fan, polearm). '
  'No floating second weapon beside the body. No dual wield. Empty the other hand or use a natural open pose. '
  'Weapon must be gripped in hand, not hovering in mid-air'
)

WEAPON_LABELS = {
  'blade-001': '破菜刀 short kitchen cleaver with short grip',
  'blade-002': '铁刀 handheld Chinese dao: short wood grip, round disc guard, single-edged curved sabre blade — NOT a polearm',
  'blade-003': '百炼刀 refined handheld battle dao, short grip, curved sabre',
  'blade-004': '灵刀 spirit handheld dao, short grip, curved sabre',
  'blade-005': '神刀 divine handheld curved dao, short ornate grip, NOT a long-pole guandao',
  'sword-101': '桃木剑 straight peach-wood jian, short two-edge grip',
  'sword-102': '铁剑 straight iron jian sword',
  'sword-103': '百炼剑 refined straight jian',
  'sword-104': '灵剑 spirit straight jian',
  'sword-105': '神剑 divine straight jian',
  'spear-201': '竹枪 long bamboo spear with pointed tip',
  'spear-202': '铁枪 long iron spear',
  'spear-203': '百炼枪 refined long spear',
  'spear-204': '灵枪 spirit long spear',
  'spear-205': '火尖枪 Fire-tipped Spear, long shaft with flaming spearhead',
  'staff-301': '木棍 wooden quarterstaff, long pole no blade',
  'staff-302': '铁棍 iron staff, long pole no blade',
  'staff-303': '混铁棍 massive mixed-iron staff, long pole no blade',
  'staff-304': '灵棍 spirit staff, long pole no blade',
  'staff-305': '如意金箍棒 golden Ruyi Jingu Bang staff, long golden pole, NO blade tip',
  'fan-401': '蒲扇 cattail leaf hand fan',
  'fan-402': '铁扇 iron war fan',
  'fan-403': '百炼扇 refined war fan',
  'fan-404': '灵扇 spirit fan',
  'fan-405': '芭蕉扇 Banana Leaf Fan, large unfurled leaf fan',
}


def weapon_type_of(weapon_id: str) -> str:
  return weapon_id.split('-', 1)[0]


def weapon_shape_hint(weapon_id: str) -> str:
  """Hard constraints so staff/spear refs don't morph blades into polearms."""
  t = weapon_type_of(weapon_id)
  if t == 'blade':
    return (
      'SHAPE LOCK for 刀/dao: copy image-2 proportions exactly — short handle you can wrap one or two hands around, '
      'circular/disc guard, then a single-edged sabre blade. '
      'METAL LOCK: blade body is dark-to-medium tempered steel matching image 2 (charcoal / gunmetal), '
      'with only small edge highlights — NOT white, NOT chrome mirror, NOT frosted glass, NOT transparent. '
      'The full blade silhouette from guard to tip must be solid and visible. '
      'FORBIDDEN: long spear shaft, guandao, pudao, naginata, glaive, staff with a blade glued on, polearm hybrid. '
      'If the character normally holds a staff, shorten the weapon to handheld dao length.'
    )
  if t == 'sword':
    return (
      'SHAPE LOCK for 剑/jian: straight double-edged sword with short grip from image 2. '
      'METAL LOCK: steel color matching image 2, solid opaque blade, not white washed, not missing. '
      'FORBIDDEN: curved dao, spear, staff, polearm.'
    )
  if t == 'spear':
    return (
      'SHAPE LOCK for 枪/spear: long shaft with a spearhead tip matching image 2. '
      'FORBIDDEN: sabre-only hand dao, fan, short sword without shaft.'
    )
  if t == 'staff':
    return (
      'SHAPE LOCK for 棍/staff: long pole matching image 2, blunt ends, NO blade tip, NO spearhead. '
      'FORBIDDEN: dao, sword, guandao.'
    )
  if t == 'fan':
    return (
      'SHAPE LOCK for 扇/fan: hand fan matching image 2, held by the handle. '
      'FORBIDDEN: swords, spears, staffs.'
    )
  return ''


def native_remove_hint(g: dict, weapon_id: str) -> str:
  """Tell the model to strip the portrait's default armament when swapping loadout."""
  native = g['native_weapon']
  if weapon_id == native:
    return f'Keep only the native weapon {g["native_name"]} from image 2; no extra arms.'
  native_label = WEAPON_LABELS.get(native, g['native_name'])
  target = WEAPON_LABELS.get(weapon_id, weapon_id)
  return (
    f'The portrait may show {g["name"]} with {native_label} ({g["native_name"]}) — '
    f'DELETE that weapon entirely. Do NOT stretch or blade-tip the old weapon. '
    f'Replace it with ONLY {target} from image 2, matching image-2 silhouette and length.'
  )

FORCE_TRANSPARENT = os.environ.get('FORCE_TRANSPARENT', '1').strip() not in ('0', 'false', 'False')


def recover_key() -> str:
  key = os.environ.get('SHQBB_KEY', '').strip()
  if key:
    return key
  term = Path('/Users/wanglei/.cursor/projects/Users-wanglei-Projects-my-app/terminals')
  for p in sorted(term.glob('*.txt'), key=lambda x: -x.stat().st_mtime):
    m = re.search(r"SHQBB_KEY='(sk-[^']+)'", p.read_text(errors='ignore'))
    if m:
      return m.group(1)
  raise SystemExit('SHQBB_KEY missing')


def thumb(path: Path, max_side: int = 1024) -> bytes:
  try:
    from PIL import Image

    im = Image.open(path).convert('RGB')
    im.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    im.save(buf, format='PNG', optimize=True)
    return buf.getvalue()
  except Exception:
    return path.read_bytes()


def multipart(fields: dict[str, str], files: list[tuple[str, str, bytes]]) -> tuple[bytes, str]:
  boundary = '----MatrixArtBoundary1c4'
  parts: list[bytes] = []
  for key, value in fields.items():
    parts.append(
      (
        f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'
      ).encode()
    )
  for name, filename, data in files:
    header = (
      f'--{boundary}\r\n'
      f'Content-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'
      f'Content-Type: image/png\r\n\r\n'
    ).encode()
    parts.append(header + data + b'\r\n')
  parts.append(f'--{boundary}--\r\n'.encode())
  return b''.join(parts), boundary


def edit_images(
  key: str,
  prompt: str,
  size: str,
  files: list[tuple[str, Path, int]],
  *,
  transparent: bool = False,
) -> bytes:
  fields = {
    'model': 'gpt-image-2',
    'prompt': prompt,
    'size': size,
    'response_format': 'b64_json',
  }
  if transparent:
    fields['background'] = 'transparent'
    fields['output_format'] = 'png'
  body, boundary = multipart(
    fields,
    [(field, path.name, thumb(path, side)) for field, path, side in files],
  )
  req = urllib.request.Request(
    API_BASE + '/v1/images/edits',
    data=body,
    headers={
      'Authorization': f'Bearer {key}',
      'Content-Type': f'multipart/form-data; boundary={boundary}',
    },
    method='POST',
  )
  with urllib.request.urlopen(req, timeout=360) as resp:
    data = json.loads(resp.read().decode())
  if 'error' in data:
    raise RuntimeError(data['error'])
  b64 = data['data'][0].get('b64_json') or ''
  if not b64:
    raise RuntimeError('no b64')
  return base64.b64decode(b64.split(',')[-1])


def text_gen(key: str, prompt: str, size: str, *, transparent: bool = False) -> bytes:
  body = {
    'model': 'gpt-image-2',
    'prompt': prompt,
    'n': 1,
    'size': size,
    'quality': 'high',
    'output_format': 'png',
    'response_format': 'b64_json',
  }
  if transparent:
    body['background'] = 'transparent'
  req = urllib.request.Request(
    API_BASE + '/v1/images/generations',
    data=json.dumps(body).encode(),
    headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'},
    method='POST',
  )
  with urllib.request.urlopen(req, timeout=360) as resp:
    data = json.loads(resp.read().decode())
  if 'error' in data:
    raise RuntimeError(data['error'])
  return base64.b64decode(data['data'][0]['b64_json'].split(',')[-1])


def exists_ok(path: Path) -> bool:
  return path.exists() and path.stat().st_size > 50_000


def png_has_useful_alpha(raw: bytes) -> bool:
  if raw[:8] != b'\x89PNG\r\n\x1a\n':
    return False
  pos = 8
  ihdr = None
  idat = b''
  while pos + 8 <= len(raw):
    length = struct.unpack('>I', raw[pos : pos + 4])[0]
    ctype = raw[pos + 4 : pos + 8]
    data = raw[pos + 8 : pos + 8 + length]
    pos += 12 + length
    if ctype == b'IHDR':
      ihdr = data
    elif ctype == b'IDAT':
      idat += data
    elif ctype == b'IEND':
      break
  if not ihdr or not idat:
    return False
  width, height, _bit_depth, color_type = struct.unpack('>IIBB', ihdr[:10])
  if color_type not in (4, 6):
    return False
  try:
    decompressed = zlib.decompress(idat)
  except Exception:
    return True
  bpp = 4 if color_type == 6 else 2
  stride = 1 + width * bpp
  transparent = 0
  for y in (0, max(0, height // 2), max(0, height - 1)):
    row = decompressed[y * stride + 1 : (y + 1) * stride]
    if len(row) < width * bpp:
      continue
    for x in (0, max(0, width // 2), max(0, width - 1)):
      a = row[x * bpp + (bpp - 1)]
      if a < 250:
        transparent += 1
  return transparent >= 2


def png_opaque_ratio(raw: bytes) -> float:
  try:
    from PIL import Image
    import io
    import numpy as np

    im = Image.open(io.BytesIO(raw)).convert('RGBA')
    a = np.asarray(im)[..., 3]
    return float((a > 200).mean())
  except Exception:
    return 0.0


MIN_SUBJECT_COVERAGE = 0.10


def estimate_spill_color(arr: 'np.ndarray') -> 'np.ndarray':
  """Estimate residual plate color from semi-transparent edge pixels."""
  import numpy as np

  a = arr[..., 3]
  rgb = arr[..., :3].astype(np.float32)
  opaque = a > 180
  neigh = np.zeros_like(opaque, dtype=np.int16)
  for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
    neigh += np.roll(np.roll(opaque, dy, axis=0), dx, axis=1).astype(np.int16)
  edge = (a > 12) & (a < 220) & (neigh >= 1) & (neigh <= 6)
  if int(edge.sum()) < 80:
    return _corner_plate_color(rgb)
  samples = rgb[edge]
  # prefer lighter / teal-ish spill samples (background leftovers), not gold armor
  lum = samples.mean(axis=1)
  cool = samples[:, 2] >= samples[:, 0] - 8  # B roughly >= R
  pick = samples[(lum > 90) & cool]
  if len(pick) < 40:
    pick = samples[lum > 110]
  if len(pick) < 20:
    pick = samples
  return np.median(pick, axis=0).astype(np.float32)


def defringe_rgba(arr: 'np.ndarray', plate: 'np.ndarray | None' = None) -> 'np.ndarray':
  """Remove studio-plate halo from cutout edges (teal/gray/white spill)."""
  import numpy as np

  out = arr.copy()
  rgb = out[..., :3].astype(np.float32)
  a = out[..., 3].astype(np.float32) / 255.0
  if plate is None:
    plate = estimate_spill_color(out)
  else:
    plate = plate.astype(np.float32)
  spill = estimate_spill_color(out)
  # Always include generation teal plate + common gray/white leftovers
  plates = [
    plate, spill,
    np.array([61, 139, 154], np.float32),   # #3D8B9A studio teal
    np.array([70, 145, 158], np.float32),
    np.array([90, 150, 160], np.float32),
    np.array([120, 160, 168], np.float32),
    np.array([180, 200, 205], np.float32),
    np.array([208, 208, 208], np.float32),
    np.array([230, 230, 230], np.float32),
    np.array([245, 245, 245], np.float32),
  ]

  opaque = out[..., 3] > 180
  neigh = np.zeros_like(opaque, dtype=np.int16)
  for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
    neigh += np.roll(np.roll(opaque, dy, axis=0), dx, axis=1).astype(np.int16)
  edge = (a > 0.02) & (a < 0.97) & (neigh >= 1) & (neigh <= 7)

  # Unmix spill/plate from edge fringe (and soft interior veil)
  if edge.any():
    a_safe = np.maximum(a, 0.12)
    for pcol in (spill, plate, plates[2], plates[3]):
      fg = (rgb - (1.0 - a)[..., None] * pcol) / a_safe[..., None]
      out[edge, :3] = np.clip(fg[edge], 0, 255)
      rgb = out[..., :3].astype(np.float32)

  dist = np.min(np.stack([np.linalg.norm(rgb - p, axis=2) for p in plates], axis=0), axis=0)

  # Hard clear edge / near-edge pixels still close to plate/spill
  kill = edge & (dist < 56)
  out[kill, 3] = 0
  soft = edge & (dist < 82) & (out[..., 3] > 0)
  if soft.any():
    factor = np.clip((dist[soft] - 36.0) / 46.0, 0.0, 1.0)
    out[soft, 3] = (out[soft, 3].astype(np.float32) * factor).astype(np.uint8)

  # Opaque teal floor patches / plate blobs that rembg missed (feet, armpits…)
  rgb = out[..., :3].astype(np.float32)
  dist = np.min(np.stack([np.linalg.norm(rgb - p, axis=2) for p in plates], axis=0), axis=0)
  cool = (rgb[..., 2] + 6 >= rgb[..., 0]) & (rgb[..., 1] + 4 >= rgb[..., 0])
  tealish = cool & (rgb.mean(axis=2) > 55) & (rgb.mean(axis=2) < 195)
  # not deep interior of subject — only fringe band around silhouette
  opaque2 = out[..., 3] > 160
  neigh2 = np.zeros_like(opaque2, dtype=np.int16)
  for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
    neigh2 += np.roll(np.roll(opaque2, dy, axis=0), dx, axis=1).astype(np.int16)
  fringe_band = opaque2 & (neigh2 <= 6)
  near_trans = (out[..., 3] > 0) & (out[..., 3] < 250)
  plate_blob = tealish & (dist < 52) & (fringe_band | near_trans | (neigh2 <= 3))
  out[plate_blob, 3] = 0

  # Drop isolated weak alpha rings
  a2 = out[..., 3]
  opaque3 = a2 > 160
  neigh3 = np.zeros_like(opaque3, dtype=np.int16)
  for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
    neigh3 += np.roll(np.roll(opaque3, dy, axis=0), dx, axis=1).astype(np.int16)
  weak_edge = (a2 > 0) & (a2 < 235) & (neigh3 <= 2)
  out[weak_edge, 3] = 0

  # Checkerboard "fake transparency" trash sometimes baked into RGB
  out = scrub_checkerboard_rgba(out)

  out[out[..., 3] < 30, 3] = 0
  clear = out[..., 3] == 0
  out[clear, :3] = 0
  return out


def scrub_checkerboard_rgba(arr: 'np.ndarray') -> 'np.ndarray':
  """Kill residual Photoshop-style gray checker patches left in RGB/alpha."""
  import numpy as np

  out = arr.copy()
  rgb = out[..., :3].astype(np.float32)
  a = out[..., 3]
  lum = rgb.mean(axis=2)
  # near-neutral mid-gray tiles
  gray = (
    (np.abs(rgb[..., 0] - rgb[..., 1]) < 18)
    & (np.abs(rgb[..., 1] - rgb[..., 2]) < 18)
    & (lum > 85)
    & (lum < 215)
  )
  # high local contrast checker: neighbor lum differs a lot
  lum_shift = np.abs(lum - np.roll(lum, 1, axis=1)) + np.abs(lum - np.roll(lum, 1, axis=0))
  lum_shift2 = np.abs(lum - np.roll(lum, 2, axis=1)) + np.abs(lum - np.roll(lum, 2, axis=0))
  check = gray & ((lum_shift > 22) | (lum_shift2 > 28)) & (a < 252)
  soft_gray = gray & (a > 0) & (a < 230) & (lum_shift > 8)
  kill = check | soft_gray
  if kill.any():
    out[kill, 3] = 0
    out[kill, :3] = 0
  return out


def wipe_studio_teal_rgba(arr: 'np.ndarray') -> 'np.ndarray':
  """Extra pass for stubborn teal floor blobs under skirts / between legs."""
  import numpy as np

  out = arr.copy()
  h, w = out.shape[:2]
  rgb = out[..., :3].astype(np.float32)
  a = out[..., 3]
  lum = rgb.mean(axis=2)
  cool = (rgb[..., 2] + 8 >= rgb[..., 0]) & (rgb[..., 1] + 6 >= rgb[..., 0])
  teal = cool & (lum > 45) & (lum < 195) & (np.abs(rgb[..., 1] - rgb[..., 2]) < 40)
  plate = np.array([61, 139, 154], np.float32)
  dist = np.linalg.norm(rgb - plate, axis=2)
  yy = np.arange(h)[:, None]
  bottom = yy > int(h * 0.52)
  soft = (a > 0) & (a < 248)
  kill = teal & (dist < 62) & (bottom | soft)
  kill2 = teal & (dist < 46) & bottom & (a > 0)
  mask = kill | kill2
  out[mask, 3] = 0
  out[mask, :3] = 0
  return out


def prep_cutout_for_compose(im: 'Image.Image') -> 'Image.Image':
  """Final hygiene before pasting onto scenic backgrounds."""
  from PIL import Image
  import numpy as np

  arr = np.asarray(im.convert('RGBA'))
  plate = np.array([61, 139, 154], np.float32)
  arr = wipe_studio_teal_rgba(arr)
  arr = defringe_rgba(arr, plate)
  arr = scrub_checkerboard_rgba(arr)
  # Premultiply-safe: no RGB trash under transparent pixels
  clear = arr[..., 3] < 12
  arr[clear, :3] = 0
  return Image.fromarray(arr, 'RGBA')


def scrub_file_cutout(path: Path) -> dict:
  """Re-run stronger defringe on an existing transparent cutout in place."""
  from PIL import Image
  import numpy as np

  raw = path.read_bytes()
  arr = np.asarray(Image.open(io.BytesIO(raw)).convert('RGBA'))
  before = float((arr[..., 3] > 200).mean())
  plate = _corner_plate_color(arr[..., :3].astype(np.float32))
  # If corners are already transparent, fall back to teal plate estimate
  if float(arr[..., 3][:8, :8].mean()) < 8:
    plate = np.array([61, 139, 154], np.float32)
  cleaned = defringe_rgba(arr, plate)
  # Second pass with spill re-estimate + teal floor wipe
  cleaned = wipe_studio_teal_rgba(cleaned)
  cleaned = defringe_rgba(cleaned, estimate_spill_color(cleaned))
  cleaned = scrub_checkerboard_rgba(cleaned)
  after = float((cleaned[..., 3] > 200).mean())
  path.write_bytes(rgba_to_png_bytes(cleaned))
  return {'name': path.name, 'coverage_before': round(before, 3), 'coverage_after': round(after, 3)}


def rgba_to_png_bytes(arr: 'np.ndarray') -> bytes:
  from PIL import Image
  import io

  buf = io.BytesIO()
  Image.fromarray(arr, 'RGBA').save(buf, format='PNG')
  return buf.getvalue()


def ensure_transparent(raw: bytes, out: Path) -> bytes:
  """Always produce real alpha for cutouts. Never ship solid studio plates."""
  from PIL import Image
  import numpy as np

  if png_has_useful_alpha(raw) and png_opaque_ratio(raw) >= MIN_SUBJECT_COVERAGE:
    # Still defringe in case alpha exists but plate halo remains
    arr = np.asarray(Image.open(io.BytesIO(raw)).convert('RGBA'))
    plate = _corner_plate_color(arr[..., :3].astype(np.float32))
    cleaned = defringe_rgba(arr, plate)
    print('alpha OK + defringe', out.name, flush=True)
    return rgba_to_png_bytes(cleaned)

  # Prefer plate-key on uniform teal/gray studio plates (cleaner than rembg fringe)
  keyed = plate_to_alpha(raw)
  if keyed is not None and png_has_useful_alpha(keyed) and png_opaque_ratio(keyed) >= MIN_SUBJECT_COVERAGE:
    arr = np.asarray(Image.open(io.BytesIO(keyed)).convert('RGBA'))
    plate = _corner_plate_color(np.asarray(Image.open(io.BytesIO(raw)).convert('RGB')).astype(np.float32))
    cleaned = defringe_rgba(arr, plate)
    print('plate-key alpha OK', out.name, f'coverage={png_opaque_ratio(rgba_to_png_bytes(cleaned)):.3f}', flush=True)
    return rgba_to_png_bytes(cleaned)

  cut = rembg_cutout(raw)
  if cut is not None and png_has_useful_alpha(cut) and png_opaque_ratio(cut) >= MIN_SUBJECT_COVERAGE:
    arr = np.asarray(Image.open(io.BytesIO(cut)).convert('RGBA'))
    plate = _corner_plate_color(np.asarray(Image.open(io.BytesIO(raw)).convert('RGB')).astype(np.float32))
    cleaned = defringe_rgba(arr, plate)
    # Reject face/subject punch-through after rembg
    if has_face_hole(cleaned):
      print('rembg face-hole rejected', out.name, flush=True)
    else:
      print('rembg alpha OK', out.name, f'coverage={png_opaque_ratio(rgba_to_png_bytes(cleaned)):.3f}', flush=True)
      return rgba_to_png_bytes(cleaned)

  print('alpha FAILED', out.name, flush=True)
  return raw


def has_face_hole(arr: 'np.ndarray') -> bool:
  """Detect empty upper-center band (face keyed out)."""
  import numpy as np

  a = arr[..., 3]
  h, w = a.shape
  face = a[int(h * 0.08) : int(h * 0.32), int(w * 0.35) : int(w * 0.65)]
  if face.size == 0:
    return False
  return float((face < 40).mean()) > 0.55 and float((face > 200).mean()) < 0.20


_rembg_session = None


def _corner_plate_color(rgb: 'np.ndarray'):
  import numpy as np

  h, w = rgb.shape[:2]
  corners = np.stack([
    rgb[2, 2], rgb[2, w - 3], rgb[h - 3, 2], rgb[h - 3, w - 3],
  ]).astype(np.float32)
  return np.median(corners, axis=0)


def plate_to_alpha(raw: bytes) -> bytes | None:
  """Corner-sampled soft plate key — safer than global ffmpeg colorkey."""
  try:
    from PIL import Image
    import numpy as np
  except Exception:
    return None
  try:
    im = Image.open(io.BytesIO(raw)).convert('RGBA')
    arr = np.asarray(im).copy()
    rgb = arr[..., :3].astype(np.float32)
    plate = _corner_plate_color(rgb)
    dist = np.linalg.norm(rgb - plate, axis=2)
    # Harder key than before to reduce halo; defringe cleans the rest
    alpha = np.clip((dist - 28.0) / 26.0, 0.0, 1.0)
    alpha = np.where(dist < 28.0, 0.0, alpha)
    arr[..., 3] = (alpha * 255.0).astype(np.uint8)
    arr = defringe_rgba(arr, plate)
    if float((arr[..., 3] > 200).mean()) < MIN_SUBJECT_COVERAGE:
      return None
    if has_face_hole(arr):
      return None
    return rgba_to_png_bytes(arr)
  except Exception as e:
    print('plate-key FAIL', e, flush=True)
    return None


def rembg_cutout(raw: bytes) -> bytes | None:
  global _rembg_session
  try:
    from rembg import remove, new_session
    from PIL import Image
    import numpy as np
  except Exception as e:
    print('rembg unavailable', e, flush=True)
    return None
  try:
    if _rembg_session is None:
      for model in ('u2net',):
        try:
          _rembg_session = new_session(model)
          print('rembg session', model, flush=True)
          break
        except Exception as e:
          print('rembg session skip', model, e, flush=True)
      if _rembg_session is None:
        _rembg_session = new_session()
    cut = bytes(remove(raw, session=_rembg_session))
    orig = np.asarray(Image.open(io.BytesIO(raw)).convert('RGBA'))
    out = np.asarray(Image.open(io.BytesIO(cut)).convert('RGBA')).copy()
    rgb = orig[..., :3].astype(np.float32)
    plate = _corner_plate_color(rgb)
    # Only restore likely subject (not plate); never restore border band
    h, w = rgb.shape[:2]
    yy, xx = np.ogrid[:h, :w]
    border = (yy < 12) | (yy >= h - 12) | (xx < 12) | (xx >= w - 12)
    dist_plate = np.linalg.norm(rgb - plate, axis=2)
    is_plate = dist_plate < 48
    lost = (out[..., 3] < 40) & (~is_plate) & (~border)
    if lost.any():
      out[lost, :3] = orig[lost, :3]
      out[lost, 3] = 255
      print('rembg restore pixels', int(lost.sum()), flush=True)
    out = defringe_rgba(out, plate)
    return rgba_to_png_bytes(out)
  except Exception as e:
    print('rembg FAIL', e, flush=True)
    return None


def quarantine(path: Path, tag: str) -> None:
  if not path.exists():
    return
  # skip already tagged archives
  if f'.{tag}.' in path.name or path.name.endswith(f'.{tag}.png'):
    return
  dest = path.with_name(f'{path.stem}.{tag}{path.suffix}')
  if not dest.exists():
    path.replace(dest)
    print('quarantine', path.name, '->', dest.name, flush=True)
  else:
    path.unlink()
    print('removed', path.name, flush=True)


def save_with_retry(label: str, out: Path, produce, *, force: bool = False, require_alpha: bool = False) -> bool:
  if exists_ok(out) and not force:
    print('skip', out.name, flush=True)
    return True
  if force and out.exists():
    quarantine(out, 'old')
  for attempt in range(1, 5):
    print(f'=== {label} attempt {attempt} ===', flush=True)
    try:
      raw = produce()
      if require_alpha:
        raw = ensure_transparent(raw, out)
      has_alpha = png_has_useful_alpha(raw)
      cov = png_opaque_ratio(raw) if has_alpha else 1.0
      print('alpha' if has_alpha else 'opaque', out.name, f'coverage={cov:.3f}', flush=True)
      if require_alpha and (not has_alpha or cov < MIN_SUBJECT_COVERAGE):
        print('reject non-transparent cutout, retry', flush=True)
        time.sleep(2)
        continue
      out.write_bytes(raw)
      print('saved', out.name, len(raw), 'alpha=', has_alpha, f'coverage={cov:.3f}', flush=True)
      return True
    except Exception as e:
      print('FAIL', e, flush=True)
      time.sleep(min(30, 4 * attempt * attempt))
  return False


def gen_native(key: str, g: dict) -> bool:
  out = CHARS / f'char-{g["code"]}-poster.png'
  char_path = CHARS / f'char-{g["code"]}-left.png'
  weapon_path = WEAPONS_DIR / f'{g["native_weapon"]}.png'
  weapon_label = WEAPON_LABELS.get(g['native_weapon'], g['native_name'])
  prompt = (
    f'Chinese xianxia character cutout key art, wide 16:9, hero {g["name"]} from image 1, '
    f'{g["native_hint"]}, ONLY weapon from image 2 ({weapon_label} / {g["native_name"]}), '
    f'{ONE_WEAPON}, {TRANSPARENT_BG}, no text, no UI, no watermark'
  )

  def produce():
    # Prefer generations first — /edits on shqbb is flaky (EOF/SSL) under load.
    # Ask for light-gray plate (not API transparent) so rembg can cut cleanly.
    try:
      return text_gen(
        key,
        f'Chinese xianxia character cutout 16:9 {g["name"]} {g["native_hint"]}, '
        f'holds ONLY {weapon_label}, no second weapon, {TRANSPARENT_BG}, no text',
        '1536x1024',
        transparent=False,
      )
    except Exception as e:
      print('text_gen FAIL', e, flush=True)
    return edit_images(
      key, prompt, '1536x1024',
      [('image[]', char_path, 1024), ('image[]', weapon_path, 1024)],
      transparent=False,
    )

  return save_with_retry(f'native {g["code"]}', out, produce, require_alpha=True)


def gen_loadout(key: str, g: dict, weapon_id: str) -> bool:
  out = CHARS / f'char-{g["code"]}-loadout-{weapon_id}.png'
  char_path = CHARS / f'char-{g["code"]}-left.png'
  weapon_path = WEAPONS_DIR / f'{weapon_id}.png'
  weapon_label = WEAPON_LABELS.get(weapon_id, weapon_id)
  swap = native_remove_hint(g, weapon_id)
  shape = weapon_shape_hint(weapon_id)
  prompt = (
    f'Chinese xianxia character cutout key art, wide 16:9, hero {g["name"]} from image 1, '
    f'battle loadout: gripping ONLY {weapon_label} from image 2 ({weapon_id}) in hand. '
    f'{swap} {shape} {ONE_WEAPON}. '
    f'{TRANSPARENT_BG}, no text, no UI, no watermark'
  )
  text_prompt = (
    f'Chinese xianxia character cutout 16:9 {g["name"]} gripping ONLY {weapon_label} in hand, '
    f'{swap} {shape} {ONE_WEAPON}, {TRANSPARENT_BG}, no text'
  )

  def produce():
    # Prefer edits with weapon ref so blade metal/color matches catalog art
    try:
      return edit_images(
        key, prompt, '1536x1024',
        [('image[]', char_path, 1024), ('image[]', weapon_path, 1024)],
        transparent=False,
      )
    except Exception as e:
      print('edits FAIL', e, flush=True)
    return text_gen(key, text_prompt, '1536x1024', transparent=False)

  return save_with_retry(f'loadout {g["code"]}+{weapon_id}', out, produce, require_alpha=True)


VS_POSTER_RE = re.compile(
  r'^char-(\d{3})-poster-([a-z]+-\d+)-vs-(\d{3})\.png$'
)
# Old single-character mission posters (no opponent): quarantine these.
SOLO_POSTER_RE = re.compile(
  r'^char-\d{3}-poster-(?:blade|sword|spear|staff|fan)-\d+\.png$'
)


def poster_path(ally_code: str, weapon_id: str, enemy_code: str) -> Path:
  return CHARS / f'char-{ally_code}-poster-{weapon_id}-vs-{enemy_code}.png'


def quarantine_solo_posters() -> int:
  """Move obsolete single-hero battle posters aside so they are not mistaken for VS art."""
  n = 0
  for p in sorted(CHARS.glob('char-*-poster-*.png')):
    if VS_POSTER_RE.match(p.name):
      continue
    if not SOLO_POSTER_RE.match(p.name):
      continue
    quarantine(p, 'solo')
    n += 1
  return n


def quarantine_vs_posters(tag: str = 'wrongbg') -> int:
  """Archive AI VS posters that ignored official mission backgrounds."""
  n = 0
  for p in sorted(CHARS.glob('char-*-poster-*-vs-*.png')):
    if not VS_POSTER_RE.match(p.name):
      continue
    quarantine(p, tag)
    n += 1
  return n


def _trim_rgba(im: 'Image.Image') -> 'Image.Image':
  from PIL import Image  # noqa: F401 — type only via annotation

  bbox = im.split()[-1].getbbox() if im.mode == 'RGBA' else im.getbbox()
  return im.crop(bbox) if bbox else im


def _core_height(im: 'Image.Image') -> int:
  """Readable body/weapon mass height — ignores sparse pole tips that inflate bbox."""
  import numpy as np

  a = np.asarray(im.split()[-1])
  opaque = a > 24
  if not opaque.any():
    return max(im.height, 1)
  row = opaque.sum(axis=1)
  # rows with meaningful fill (not a 1–2px spear tip)
  thresh = max(8, int(im.width * 0.035))
  ys = np.where(row >= thresh)[0]
  if len(ys) < 2:
    ys = np.where(row > 0)[0]
  return max(1, int(ys[-1] - ys[0] + 1))


def _fit_fighter(im: 'Image.Image', canvas_w: int, canvas_h: int) -> 'Image.Image':
  """Scale by core silhouette height so wide natives aren't crushed vs loadouts."""
  from PIL import Image

  im = _trim_rgba(im.convert('RGBA'))
  target_h = int(canvas_h * 0.82)
  max_w = int(canvas_w * 0.54)
  core = _core_height(im)
  ratio = target_h / max(core, 1)
  new_w = max(1, int(im.width * ratio))
  new_h = max(1, int(im.height * ratio))
  if new_w > max_w:
    # Prefer keeping core height; only shrink if still over budget
    ratio = max_w / max(im.width, 1)
    new_w = max(1, int(im.width * ratio))
    new_h = max(1, int(im.height * ratio))
  return im.resize((new_w, new_h), Image.Resampling.LANCZOS)


def _match_fighter_heights(
  left: 'Image.Image',
  right: 'Image.Image',
  canvas_w: int,
) -> tuple['Image.Image', 'Image.Image']:
  """Equalize core heights so 本命/制定 read at the same visual scale."""
  from PIL import Image

  lc, rc = _core_height(left), _core_height(right)
  ref = max(lc, rc)
  if lc != ref:
    r = ref / max(lc, 1)
    left = left.resize(
      (max(1, int(left.width * r)), max(1, int(left.height * r))),
      Image.Resampling.LANCZOS,
    )
  if rc != ref:
    r = ref / max(rc, 1)
    right = right.resize(
      (max(1, int(right.width * r)), max(1, int(right.height * r))),
      Image.Resampling.LANCZOS,
    )

  # Allow slight mid overlap so equalizing height doesn't crush both figures
  max_w = int(canvas_w * 0.56)
  scale = min(1.0, max_w / max(left.width, 1), max_w / max(right.width, 1))
  if scale < 0.999:
    left = left.resize(
      (max(1, int(left.width * scale)), max(1, int(left.height * scale))),
      Image.Resampling.LANCZOS,
    )
    right = right.resize(
      (max(1, int(right.width * scale)), max(1, int(right.height * scale))),
      Image.Resampling.LANCZOS,
    )
  return left, right


def compose_vs_poster(ally_cut: Path, enemy_cut: Path, bg_path: Path) -> bytes:
  """Hard-lock mission background: official bg-* plate + transparent cutouts.

  AI edits were inventing dark fantasy arenas and ignoring bg references.
  """
  from PIL import Image, ImageFilter

  W, H = 1536, 1024
  bg = Image.open(bg_path).convert('RGB').resize((W, H), Image.Resampling.LANCZOS)
  canvas = bg.convert('RGBA')

  left = _fit_fighter(prep_cutout_for_compose(Image.open(ally_cut)), W, H)
  right = _fit_fighter(prep_cutout_for_compose(Image.open(enemy_cut)), W, H)
  left, right = _match_fighter_heights(left, right, W)
  # Face each other for VS read
  right = right.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

  bottom = int(H * 0.04)
  lx = int(W * 0.03)
  rx = W - int(W * 0.03) - right.width
  ly = H - bottom - left.height
  ry = H - bottom - right.height

  def drop_shadow(fig: 'Image.Image', xy: tuple[int, int]) -> None:
    alpha = fig.split()[-1]
    shadow = Image.new('RGBA', fig.size, (20, 16, 10, 0))
    shadow.putalpha(alpha.point(lambda a: min(140, a // 2)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(12))
    sx, sy = xy[0] + 10, min(H - shadow.height, xy[1] + 18)
    canvas.alpha_composite(shadow, (sx, sy))

  drop_shadow(left, (lx, ly))
  drop_shadow(right, (rx, ry))
  canvas.alpha_composite(left, (lx, ly))
  canvas.alpha_composite(right, (rx, ry))

  buf = io.BytesIO()
  canvas.convert('RGB').save(buf, format='PNG', optimize=True)
  return buf.getvalue()


def gen_poster(key: str, ally: dict, weapon_id: str, enemy: dict) -> bool:
  """制定己方 (loadout) vs 本命敌方 on the ally's official mission bg-*.

  Background is composited from public/assets/backgrounds — never AI-invented scenery.
  When ally == enemy: same immortal twice — left customized loadout, right native destiny.
  """
  del key  # compose path does not call the image API
  out = poster_path(ally['code'], weapon_id, enemy['code'])
  ally_cut = CHARS / f'char-{ally["code"]}-loadout-{weapon_id}.png'
  if not exists_ok(ally_cut):
    ally_cut = CHARS / f'char-{ally["code"]}-poster.png'
  enemy_cut = CHARS / f'char-{enemy["code"]}-poster.png'
  bg_path = BGS / f'{ally["bg"]}.png'
  if not exists_ok(ally_cut) or not exists_ok(enemy_cut) or not bg_path.exists():
    print(
      'skip missing refs',
      out.name,
      'ally', exists_ok(ally_cut),
      'enemy', exists_ok(enemy_cut),
      'bg', bg_path.exists(),
      flush=True,
    )
    return False

  label = f'vs-compose {ally["code"]}+{weapon_id} vs {enemy["code"]}+{ally["bg"]}'
  # In-place replace — avoid quarantining hundreds of compose outputs as .old
  if os.environ.get('VS_RECOMPOSE', '').strip() in ('1', 'true', 'True') and out.exists():
    out.unlink()
  return save_with_retry(
    label,
    out,
    lambda: compose_vs_poster(ally_cut, enemy_cut, bg_path),
  )


def inventory() -> dict:
  native_ok = sum(1 for g in GENERALS if exists_ok(CHARS / f'char-{g["code"]}-poster.png'))
  loadout_ok = sum(
    1
    for g in GENERALS
    for wid in WEAPON_IDS
    if exists_ok(CHARS / f'char-{g["code"]}-loadout-{wid}.png')
  )
  poster_total = len(GENERALS) * len(WEAPON_IDS) * len(GENERALS)
  poster_ok = sum(
    1
    for ally in GENERALS
    for wid in WEAPON_IDS
    for enemy in GENERALS
    if exists_ok(poster_path(ally['code'], wid, enemy['code']))
  )
  return {
    'native': {'done': native_ok, 'total': len(GENERALS)},
    'loadout': {'done': loadout_ok, 'total': len(GENERALS) * len(WEAPON_IDS)},
    'poster_vs': {'done': poster_ok, 'total': poster_total},
  }


def main() -> None:
  key = recover_key()
  mode = os.environ.get('GENERAL_ART_MODE', 'matrix').strip()
  print('KEY_OK mode=', mode, 'FORCE_TRANSPARENT=', FORCE_TRANSPARENT, flush=True)

  if FORCE_TRANSPARENT and mode in ('native', 'loadout', 'matrix'):
    # Only quarantine active files that lack useful alpha — never wipe good cutouts on resume.
    archive = ('.mist.', '.scenic.', '.opaque.', '.old.', '.damaged.', '.colorkey.', '.bad.')
    print('quarantine opaque-only natives/loadouts for transparent regen', flush=True)
    candidates: list[Path] = [CHARS / f'char-{g["code"]}-poster.png' for g in GENERALS]
    candidates.extend(CHARS.glob('char-*-loadout-*.png'))
    for p in candidates:
      if not p.exists() or any(x in p.name for x in archive):
        continue
      try:
        raw = p.read_bytes()
      except OSError:
        continue
      if png_has_useful_alpha(raw):
        continue
      quarantine(p, 'opaque')

  if mode in ('battle-poster', 'matrix', 'poster'):
    moved = quarantine_solo_posters()
    print('quarantined solo posters', moved, flush=True)
    if os.environ.get('QUARANTINE_VS', '').strip() in ('1', 'true', 'True'):
      n = quarantine_vs_posters('wrongbg')
      print('quarantined wrong-bg VS posters', n, flush=True)

  print('PLAN', json.dumps(inventory()), flush=True)
  failed: list[str] = []

  do_native = mode in ('native', 'matrix')
  do_loadout = mode in ('loadout', 'matrix')
  do_poster = mode in ('battle-poster', 'matrix', 'poster')

  if do_native:
    for g in GENERALS:
      if not gen_native(key, g):
        failed.append(f'native-{g["code"]}')
      time.sleep(0.5)

  if do_loadout:
    for g in GENERALS:
      for wid in WEAPON_IDS:
        if not gen_loadout(key, g, wid):
          failed.append(f'loadout-{g["code"]}-{wid}')
        time.sleep(0.4)

  if do_poster:
    for ally in GENERALS:
      for wid in WEAPON_IDS:
        for enemy in GENERALS:
          if not gen_poster(key, ally, wid, enemy):
            failed.append(f'poster-{ally["code"]}-{wid}-vs-{enemy["code"]}')
          time.sleep(0.4)

  result = {'inventory': inventory(), 'failed': failed}
  Path('/tmp/gen-general-matrix-result.json').write_text(
    json.dumps(result, ensure_ascii=False, indent=2)
  )
  print('DONE', json.dumps(result), flush=True)


if __name__ == '__main__':
  main()
