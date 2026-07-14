#!/usr/bin/env python3
"""Probe sz.uyilink.com for text-to-image and multi-image+prompt edits."""

from __future__ import annotations

import base64
import io
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

KEY = os.environ.get(
    'UYILINK_KEY',
    'sk-bNQKhkiHZX7KsufCm4AMAqzlPBSyKmSl5gulS7Vj5ZUBi5ki',
).strip()
BASE = os.environ.get('UYILINK_BASE', 'https://sz.uyilink.com').rstrip('/')


def post_json(path: str, body: dict, timeout: int = 180):
    req = urllib.request.Request(
        BASE + path,
        data=json.dumps(body).encode(),
        headers={
            'Authorization': f'Bearer {KEY}',
            'Content-Type': 'application/json',
        },
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        raw = e.read().decode(errors='ignore')
        try:
            data = json.loads(raw)
        except Exception:
            data = {'raw': raw[:800]}
        return e.code, data
    except Exception as e:
        return None, {'error': str(e)}


def load_thumb(path: Path, max_side: int = 512) -> bytes:
    try:
        from PIL import Image

        im = Image.open(path).convert('RGB')
        im.thumbnail((max_side, max_side))
        buf = io.BytesIO()
        im.save(buf, format='PNG')
        return buf.getvalue()
    except Exception:
        return path.read_bytes()


def multipart(fields: dict[str, str], files: list[tuple[str, str, bytes]]) -> tuple[bytes, str]:
    boundary = '----CursorBoundary7f3a9c'
    parts: list[bytes] = []
    for key, value in fields.items():
        parts.append(
            (
                f'--{boundary}\r\n'
                f'Content-Disposition: form-data; name="{key}"\r\n\r\n'
                f'{value}\r\n'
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


def main() -> None:
    print('BASE', BASE)

    print('=== generations smoke gpt-image-2 ===')
    code, data = post_json(
        '/v1/images/generations',
        {
            'model': 'gpt-image-2',
            'prompt': 'simple blue square icon on white, minimal test, no text',
            'n': 1,
            'size': '1024x1024',
            'response_format': 'b64_json',
        },
        timeout=180,
    )
    print('status', code)
    if isinstance(data, dict) and data.get('data'):
        item = data['data'][0]
        b64 = item.get('b64_json') or ''
        print(
            'GEN_OK',
            'b64_len',
            len(b64),
            'url',
            bool(item.get('url')),
            'keys',
            list(item.keys()),
            'size',
            data.get('size'),
        )
        if b64:
            Path('/tmp/uyi_gen_probe.png').write_bytes(base64.b64decode(b64.split(',')[-1]))
    else:
        print('GEN_FAIL', data)

    print('=== edits multi-image (image[] x2 + prompt) ===')
    root = Path(__file__).resolve().parents[1] / 'public' / 'assets'
    p1 = root / 'weapons' / 'fan-401.png'
    p2 = root / 'chars' / 'char-002-left.png'
    if not p1.exists() or not p2.exists():
        print('missing refs', p1.exists(), p2.exists())
        return

    body, boundary = multipart(
        {
            'model': 'gpt-image-2',
            'prompt': (
                'Combine the two reference images into one simple composition: '
                'keep weapon and character recognizable, parchment background, no text'
            ),
            'response_format': 'b64_json',
            'size': '1024x1024',
        },
        [
            ('image[]', p1.name, load_thumb(p1)),
            ('image[]', p2.name, load_thumb(p2)),
        ],
    )
    req = urllib.request.Request(
        BASE + '/v1/images/edits',
        data=body,
        headers={
            'Authorization': f'Bearer {KEY}',
            'Content-Type': f'multipart/form-data; boundary={boundary}',
        },
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=240) as resp:
            raw = resp.read().decode()
            print('edits status', resp.status)
            data = json.loads(raw)
    except urllib.error.HTTPError as e:
        raw = e.read().decode(errors='ignore')
        print('edits HTTP', e.code, raw[:900])
        return
    except Exception as e:
        print('edits EXC', e)
        return

    if data.get('data'):
        item = data['data'][0]
        b64 = item.get('b64_json') or ''
        print('EDIT_OK', 'b64_len', len(b64), 'keys', list(item.keys()))
        if b64:
            Path('/tmp/uyi_edit_probe.png').write_bytes(base64.b64decode(b64.split(',')[-1]))
    else:
        print('EDIT_FAIL', data)


if __name__ == '__main__':
    main()
