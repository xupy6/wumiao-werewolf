#!/usr/bin/env python3
"""Persistent open-source Kokoro Chinese TTS worker.

Reads one JSON request per line and writes one JSON response per line.
Model: Kokoro-82M-v1.1-zh (Apache-2.0), inference through kokoro-onnx.
"""
import json
import os
import sys
import time
import traceback

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.environ.get("KOKORO_MODEL", os.path.join(ROOT, "models/kokoro/kokoro-v1.1-zh.int8.onnx"))
VOICES = os.environ.get("KOKORO_VOICES", os.path.join(ROOT, "models/kokoro/voices-v1.1-zh.bin"))

def respond(obj):
    print(json.dumps(obj, ensure_ascii=False), flush=True)

def main():
    try:
        import numpy as np
        import soundfile as sf
        from misaki import zh
        from kokoro_onnx import Kokoro
    except Exception as e:
        respond({"ready": False, "error": f"依赖缺失: {e}"})
        return

    try:
        t0 = time.time()
        g2p = zh.ZHG2P()
        kokoro = Kokoro(MODEL, VOICES)
        respond({"ready": True, "loadSeconds": round(time.time() - t0, 2)})
    except Exception as e:
        respond({"ready": False, "error": f"模型加载失败: {e}"})
        traceback.print_exc(file=sys.stderr)
        return

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
            rid = req.get("id")
            text = str(req.get("text", "")).strip()[:220]
            voice = str(req.get("voice", "zf_001"))
            speed = float(req.get("speed", 1.0))
            speed = max(0.72, min(1.34, speed))
            out = req.get("out")
            if not text or not out:
                raise ValueError("text/out 为空")
            t0 = time.time()
            phonemes, _ = g2p(text)
            if not phonemes:
                raise ValueError("中文音素为空")
            samples, sr = kokoro.create(phonemes, voice=voice, speed=speed, is_phonemes=True)
            samples = np.asarray(samples, dtype=np.float32)
            peak = float(np.max(np.abs(samples))) if len(samples) else 0.0
            if peak > 1.0:
                samples = samples / peak * 0.98
            sf.write(out, samples, sr)
            respond({
                "id": rid,
                "ok": True,
                "path": out,
                "sampleRate": sr,
                "seconds": round(len(samples) / sr, 2),
                "inferSeconds": round(time.time() - t0, 2),
                "provider": "kokoro",
            })
        except Exception as e:
            respond({"id": req.get("id") if 'req' in locals() else None, "ok": False, "error": str(e)})
            traceback.print_exc(file=sys.stderr)

if __name__ == "__main__":
    main()
