#!/usr/bin/env python3
"""Generate the homepage 「借」 ink glyph via shqbb gpt-image-2."""
from __future__ import annotations

import base64
import json
import os
import urllib.request
from pathlib import Path

API = 'https://api.shqbb.com/v1/images/generations'
OUT_DIR = Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'brand'
OUT = OUT_DIR / 'glyph-borrow.png'
SIZE = '1024x1024'

PROMPT = """
A single monumental Chinese calligraphy character 「借」 for a mobile mythic game UI button.

SQUARE canvas 1024x1024. Character alone, centered, filling about 78% height, large breathing margins.
CRITICAL: do NOT draw any circle, ring, seal border, jade frame, square stamp, ribbon, cloud motifs,
or decorative ornaments around the character. Only the ink glyph on a flat field.

Style: extreme xieyi (写意) wild cursive / semi-cursive calligraphy, more expressive than neat kaishu.
Sweeping diagonal tension, bold opening presses, dry flying-white (飞白) streaks, ink-splash micro flecks
near stroke ends, living irregular edges, asymmetric energy, quiet grandeur, ritual vow atmosphere.
Looks hand-brushed with a large soft wolf-hair brush, not a digital font, not cartoon lettering.

Ink color: rich sumi charcoal #120F0C with slight warm umber, matte. Soft natural bleed at joints.

Background: flat warm parchment cream exactly #F3EBE0 edge to edge. No vignette, no landscape,
no mist clouds, no gold glow, no neon, no particles, no English, no other Chinese characters,
no watermark, no UI chrome.
""".strip()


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


def main() -> None:
  key = load_key()
  if not key:
    raise SystemExit('SHQBB_KEY missing')

  OUT_DIR.mkdir(parents=True, exist_ok=True)
  body = {
    'model': 'gpt-image-2',
    'prompt': PROMPT,
    'n': 1,
    'size': SIZE,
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
  print(f'generating glyph-borrow {SIZE} ...', flush=True)
  print('PROMPT_LEN', len(PROMPT), flush=True)
  with urllib.request.urlopen(req, timeout=300) as resp:
    data = json.loads(resp.read().decode())
  if 'error' in data:
    raise RuntimeError(data['error'])
  raw = base64.b64decode(data['data'][0]['b64_json'])
  OUT.write_bytes(raw)
  meta = {
    'out': str(OUT),
    'bytes': len(raw),
    'size': SIZE,
    'api_size': data.get('size'),
  }
  Path('/tmp/gen-borrow-glyph.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2))
  print(f'saved {OUT} ({len(raw)} bytes)', flush=True)


if __name__ == '__main__':
  main()
