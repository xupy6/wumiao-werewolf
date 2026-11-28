#!/usr/bin/env python3
"""Download the two open-source VITS Chinese checkpoints used by 雾灯村。

Theresa: 22.05 kHz, 804 speakers (female voices)
Fanchen-C: 16 kHz, 187 speakers (mixed voices)
Both are Apache-2.0 conversions from sherpa-onnx.
"""
import os, sys, time, urllib.request

FILES = {
  'models/vits-zh-theresa': {
    'base': 'https://huggingface.co/csukuangfj/vits-zh-hf-theresa/resolve/main/',
    'files': ['theresa.onnx', 'lexicon.txt', 'tokens.txt', 'number.fst', 'date.fst'],
  },
  'models/vits-zh-fanchen': {
    'base': 'https://huggingface.co/csukuangfj/vits-zh-hf-fanchen-C/resolve/main/',
    'files': ['vits-zh-hf-fanchen-C.onnx', 'lexicon.txt', 'tokens.txt', 'number.fst', 'date.fst'],
  },
}

for directory, spec in FILES.items():
    os.makedirs(directory, exist_ok=True)
    for name in spec['files']:
        dest = os.path.join(directory, name)
        if os.path.exists(dest) and os.path.getsize(dest) > 100:
            print('exists', dest); continue
        for attempt in range(4):
            try:
                req = urllib.request.Request(spec['base'] + name, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=60) as r, open(dest + '.part', 'wb') as f:
                    total = int(r.headers.get('Content-Length', 0)); done = 0; last = time.time()
                    while True:
                        chunk = r.read(1024 * 256)
                        if not chunk: break
                        f.write(chunk); done += len(chunk)
                        if time.time() - last > 4:
                            print(f'{name}: {done / 1048576:.1f}/{total / 1048576:.1f} MB', flush=True); last = time.time()
                os.replace(dest + '.part', dest)
                print('done', dest, os.path.getsize(dest), flush=True); break
            except Exception as e:
                print('retry', name, attempt, repr(e), flush=True); time.sleep(2)
        else:
            print('FAILED', dest); sys.exit(1)
print('VITS models ready. Restart the server.')
