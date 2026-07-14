#!/usr/bin/env python3
"""Generate Street Fighter–style immortal HP HUD pieces via shqbb gpt-image-2.

Pieces (saved under public/assets/ui/):
  hp-rail.png           — long ornate empty HP tray with LEFT portrait socket
  hp-fill-vital.png     — jade-green fill ribbon (chroma BG → transparent)
  hp-fill-crisis.png    — vermilion crisis fill ribbon
  hp-portrait-ring.png  — circular portrait ornament (optional overlay)

Forced regen when FORCE=1. Requires SHQBB_KEY.
"""
from __future__ import annotations

import base64
import json
import os
import time
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

API = 'https://api.shqbb.com/v1/images/generations'
OUT_DIR = Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'ui'
FORCE = os.environ.get('FORCE', '').strip() in ('1', 'true', 'yes')

ASSETS = [
  {
    'id': 'hp-rail',
    'size': '1536x1024',
    'transparent': True,
    'prompt': """
Street Fighter / Tekken style FIGHTING-GAME HEALTH BAR FRAME for oriental myth mobile UI.
Wide horizontal composition. Design ONE player rail only (Player 1, reading left→right):

LAYOUT (critical):
- LEFT: a circular or slightly-rounded-square PORTRAIT SOCKET (empty hole / dark inset),
  about 18–22% of total width, ornate gold rim with tiny jade cloud corners.
- RIGHT of socket: a LONG EMPTY HP TRAY / gauge housing spanning the rest of the width,
  inner track is a flat dark charcoal inset (#2A2622) ready for a colored fill overlay later.
  Top and bottom rails are thin antique gold metal with restrained jade inlays.
- Far RIGHT tip tapers into a sharp elegant finial (cloud / ruyi tip), like classic arcade HP bars.
- Overall silhouette is flat, readable at phone size — not a photo of a sculpture.

STYLE: Immortal chinese jade + antique gold #B58A45, matte lacquer, no neon, no purple glow,
no chrome, no sci-fi. No numbers, letters, character faces, blood, particles, or dual bars.
Full transparent background outside the metal frame. Single isolated HUD asset, centered.
Premium fighting-game HUD ornament.
""",
  },
  {
    'id': 'hp-fill-vital',
    'size': '1536x1024',
    'transparent': False,
    'chroma': True,
    'prompt': """
Fighting-game HEALTH BAR FILL TEXTURE strip only (no frame).
Wide horizontal. A continuous polished jade-green lifebar ribbon:
forest jade #3F9A55 → celadon highlight along top edge, soft horizontal gem sheen.
Capsule / stadium silhouette, thickness about 18% of image height, centered.
Outside the ribbon: solid chroma green screen #00FF00 edge-to-edge (for keying).
No frame, no text, no icons, no black background, no parchment. Clean UI strip.
""",
  },
  {
    'id': 'hp-fill-crisis',
    'size': '1536x1024',
    'transparent': False,
    'chroma': True,
    'prompt': """
Fighting-game HEALTH BAR FILL TEXTURE strip for LOW HP crisis (no frame).
Wide horizontal. A continuous vermilion lifebar ribbon:
deep #C6453B with warm ember highlight, matte lacquer, restrained not cartoon flames.
Capsule / stadium silhouette, thickness about 18% of image height, centered.
Outside the ribbon: solid chroma green screen #00FF00 edge-to-edge (for keying).
No frame, no text, no particles, no black background. Clean UI strip.
""",
  },
  {
    'id': 'hp-portrait-ring',
    'size': '1024x1024',
    'transparent': True,
    'prompt': """
Fighting-game circular PORTRAIT FRAME ring for oriental myth mobile HUD.
Square canvas. A single ornate round medallion RING with empty transparent center
(big open hole for a face photo). Antique gold #B58A45 rim, thin jade cloud notches
at four compass points, matte not chrome. Outer diameter ~70% of canvas.
No face, no text, no numbers. Transparent outside and inside the ring.
Quiet sacred arcade HUD ornament.
""",
  },
]


def load_key() -> str:
  key = os.environ.get('SHQBB_KEY', '').strip()
  if key:
    return key
  env_file = Path('/tmp/shqbb_key.env')
  if env_file.exists():
    for line in env_file.read_text().splitlines():
      line = line.strip()
      if line.startswith('SHQBB_KEY='):
        return line.split('=', 1)[1].strip().strip("'\"")
  return ''


def generate(item: dict, key: str) -> bytes:
  body: dict = {
    'model': 'gpt-image-2',
    'prompt': item['prompt'].strip(),
    'n': 1,
    'size': item['size'],
    'quality': 'high',
    'output_format': 'png',
    'response_format': 'b64_json',
  }
  if item.get('transparent'):
    body['background'] = 'transparent'
  req = urllib.request.Request(
    API,
    data=json.dumps(body).encode(),
    headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'},
    method='POST',
  )
  print(f"generating {item['id']} {item['size']} transparent={bool(item.get('transparent'))} ...", flush=True)
  with urllib.request.urlopen(req, timeout=360) as resp:
    data = json.loads(resp.read().decode())
  if 'error' in data:
    raise RuntimeError(data['error'])
  return base64.b64decode(data['data'][0]['b64_json'])


def chroma_to_alpha(raw: bytes, key_rgb=(0, 255, 0), thresh: float = 48.0) -> bytes:
  """Key near-chroma green to transparent; keep the fill ribbon opaque."""
  im = Image.open(__import__('io').BytesIO(raw)).convert('RGBA')
  arr = np.asarray(im).astype(np.float32)
  rgb = arr[..., :3]
  key = np.array(key_rgb, dtype=np.float32)
  dist = np.linalg.norm(rgb - key, axis=2)
  # Also catch bright green spill
  greenish = (rgb[..., 1] > rgb[..., 0] + 25) & (rgb[..., 1] > rgb[..., 2] + 25) & (rgb[..., 1] > 140)
  alpha = np.clip((dist - thresh) / 28.0, 0.0, 1.0)
  alpha = np.where(greenish & (dist < 90), 0.0, alpha)
  alpha = np.where(dist < thresh, 0.0, alpha)
  out = arr.copy()
  out[..., 3] = (alpha * 255.0).astype(np.uint8)
  # Crop tight to opaque content
  mask = out[..., 3] > 16
  ys, xs = np.where(mask)
  if len(xs) > 40:
    pad = 8
    y0, y1 = max(0, ys.min() - pad), min(out.shape[0], ys.max() + pad + 1)
    x0, x1 = max(0, xs.min() - pad), min(out.shape[1], xs.max() + pad + 1)
    out = out[y0:y1, x0:x1]
  buf = __import__('io').BytesIO()
  Image.fromarray(out.astype(np.uint8), 'RGBA').save(buf, format='PNG')
  return buf.getvalue()


def punch_rail_sockets(raw: bytes) -> bytes:
  """Make portrait socket + HP tray transparent so UI layers show through."""
  im = Image.open(__import__('io').BytesIO(raw)).convert('RGBA')
  arr = np.asarray(im).astype(np.float32)
  h, w = arr.shape[:2]
  lum = arr[..., :3].mean(axis=2)
  a = arr[..., 3]
  dark = (lum < 70) & (a > 40)
  dark_bin = dark.astype(np.uint8)
  neigh = np.zeros_like(dark_bin, dtype=np.int16)
  for dy in (-2, -1, 0, 1, 2):
    for dx in (-2, -1, 0, 1, 2):
      neigh += np.roll(np.roll(dark_bin, dy, axis=0), dx, axis=1)
  interior = dark & (neigh >= 12)
  xs = np.arange(w)[None, :].repeat(h, axis=0)
  socket = interior & (xs < int(w * 0.34))
  tray = interior & (xs >= int(w * 0.30))

  def erode(mask: np.ndarray, r: int = 2) -> np.ndarray:
    m = mask.astype(np.uint8)
    n = np.zeros_like(m, dtype=np.int16)
    for dy in range(-r, r + 1):
      for dx in range(-r, r + 1):
        if dy * dy + dx * dx <= r * r:
          n += np.roll(np.roll(m, dy, axis=0), dx, axis=1)
    return n >= (r * r)

  hole = erode(socket, 3) | erode(tray, 2)
  out = arr.copy()
  out[hole, 3] = 0
  out[hole, :3] = 0
  buf = __import__('io').BytesIO()
  Image.fromarray(out.astype(np.uint8), 'RGBA').save(buf, format='PNG')
  return buf.getvalue()


def main() -> None:
  key = load_key()
  if not key:
    raise SystemExit('SHQBB_KEY missing')
  OUT_DIR.mkdir(parents=True, exist_ok=True)
  failed: list[tuple[str, str]] = []

  # Retire old mismatched pieces so CSS doesn't keep pointing at bad art
  for stale in ('hp-frame-wide.png', 'hp-nameplate.png'):
    p = OUT_DIR / stale
    if p.exists():
      archive = OUT_DIR / f'_legacy_{stale}'
      p.rename(archive)
      print(f'archived {stale} → {archive.name}', flush=True)

  for item in ASSETS:
    out = OUT_DIR / f"{item['id']}.png"
    if out.exists() and out.stat().st_size > 30_000 and not FORCE:
      print(f'skip existing {out.name}', flush=True)
      continue
    try:
      raw = generate(item, key)
      if item.get('chroma'):
        raw = chroma_to_alpha(raw)
        print(f'chroma-keyed {item["id"]}', flush=True)
      if item['id'] == 'hp-rail':
        raw = punch_rail_sockets(raw)
        print('punched socket/tray holes in hp-rail', flush=True)
      out.write_bytes(raw)
      print(f'saved {out.name} ({len(raw)} bytes)', flush=True)
      time.sleep(1.2)
    except Exception as e:
      print(f'FAIL {item["id"]}: {e}', flush=True)
      failed.append((item['id'], str(e)))
      time.sleep(2)

  Path('/tmp/gen-hp-bars.json').write_text(json.dumps({'failed': failed}, ensure_ascii=False, indent=2))
  print('DONE failed=', len(failed), flush=True)


if __name__ == '__main__':
  main()
