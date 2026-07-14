#!/usr/bin/env python3
"""Generate soft immortal-atmosphere decorative plates via shqbb gpt-image-2."""
from __future__ import annotations

import base64
import json
import os
import time
import urllib.request
from pathlib import Path

API = 'https://api.shqbb.com/v1/images/generations'
OUT_DIR = Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'atmosphere'

# Keep visuals sparse: atmosphere plates only, no busy ornament spam.
ASSETS = [
  {
    'id': 'mountains-soft',
    'size': '1536x1024',
    'prompt': """
Wide soft chinese ink-wash mountain silhouette strip for a mobile game UI atmosphere layer.
Horizontal landscape 1536x1024. Lower 55% has very faint layered shan shui ridges in muted taupe
and warm gray ink washes, dissolving upward into fog. Upper half almost empty warm parchment cream #F8F6F2.
No buildings, no people, no weapons, no text, no harsh lines, no neon, no purple, no dark fantasy.
Extremely restrained opacity feel, elegant immortal mist aesthetic, suitable as a faint background plate.
""",
  },
  {
    'id': 'mist-veil',
    'size': '1536x1024',
    'prompt': """
Soft floating immortal mist / cloud veil plate for UI overlay.
Horizontal 1536x1024. Translucent white and ivory mist bands drifting across warm parchment cream #F8F6F2,
gentle density variation, no hard edges, like morning fog over a temple courtyard.
No mountains detail, no characters, no text, no gold glow particles explosion, no neon.
Quiet, sacred, airy. Designed to sit at 40-60% opacity over a game screen.
""",
  },
  {
    'id': 'pale-sun',
    'size': '1024x1024',
    'prompt': """
A single pale distant sun disc for oriental myth UI atmosphere.
Square 1024x1024. Soft ivory-gold sun near upper-right third, very low contrast, matte not shiny,
surrounded by barely-there haze on warm parchment cream #F8F6F2 field.
No rays beams laser, no lens flare chrome, no text, no frames, no mountains.
Quiet dawn light, immortal calm.
""",
  },
  {
    'id': 'crane-whiff',
    'size': '1024x1024',
    'prompt': """
Two tiny distant crane silhouettes for subtle chinese myth UI decoration.
Square 1024x1024. Very small and sparse ink crane pair flying in upper-left quadrant,
minimal brush marks, mostly empty warm parchment cream #F8F6F2.
No big birds filling frame, no landscape detail, no text, no ornate patterns.
Extremely restrained, like a sealed handscroll suggestion.
""",
  },
  {
    'id': 'cloud-corner',
    'size': '1024x1024',
    'prompt': """
A single soft auspicious cloud corner flourish for premium chinese game UI decoration.
Square 1024x1024. One elegant ruyi-cloud motif nestled in the bottom-left corner only,
antique gold #B58A45 at low saturation and warm parchment #F8F6F2 elsewhere.
Not baroque, not dense, not neon, no text, no dragons, no weapons.
Sacred catalogue ornament, quiet and modern-oriental.
""",
  },
  {
    'id': 'jade-ripple',
    'size': '1024x1024',
    'prompt': """
Soft concentric jade-water ripple disc for fortune ritual UI decoration under a circular button.
Square 1024x1024. Pale celadon and ivory concentric rings fading outward into parchment cream #F3EBE0,
matte jade stone feeling, no sharp lines, no text, no cartoon waves, no neon glow.
Centered, serene, immortal calm, intended as a faint underlay behind a calligraphy seal.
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


def generate(item: dict, key: str) -> Path:
  out = OUT_DIR / f"{item['id']}.png"
  body = {
    'model': 'gpt-image-2',
    'prompt': item['prompt'].strip(),
    'n': 1,
    'size': item['size'],
    'quality': 'high',
    'output_format': 'png',
    'response_format': 'b64_json',
  }
  req = urllib.request.Request(
    API,
    data=json.dumps(body).encode(),
    headers={
      'Authorization': f'Bearer {key}',
      'Content-Type': 'application/json',
    },
    method='POST',
  )
  print(f"generating {item['id']} {item['size']} ...", flush=True)
  with urllib.request.urlopen(req, timeout=360) as resp:
    data = json.loads(resp.read().decode())
  if 'error' in data:
    raise RuntimeError(data['error'])
  raw = base64.b64decode(data['data'][0]['b64_json'])
  out.write_bytes(raw)
  print(f"saved {out.name} ({len(raw)} bytes)", flush=True)
  return out


def main() -> None:
  key = load_key()
  if not key:
    raise SystemExit('SHQBB_KEY missing')
  OUT_DIR.mkdir(parents=True, exist_ok=True)
  failed: list[tuple[str, str]] = []
  for item in ASSETS:
    out = OUT_DIR / f"{item['id']}.png"
    if out.exists() and out.stat().st_size > 40_000:
      print(f"skip existing {out.name}", flush=True)
      continue
    try:
      generate(item, key)
      time.sleep(1.2)
    except Exception as e:
      print(f"FAIL {item['id']}: {e}", flush=True)
      failed.append((item['id'], str(e)))
      time.sleep(2)
  Path('/tmp/gen-atmosphere.json').write_text(
    json.dumps({'failed': failed}, ensure_ascii=False, indent=2)
  )
  print('DONE failed=', len(failed), flush=True)


if __name__ == '__main__':
  main()
