#!/usr/bin/env python3
"""Persistent VITS Chinese TTS worker.

Two open-source VITS checkpoints (ICML 2021 architecture):
  - Theresa: 22.05 kHz, 804 speakers (female voices)
  - Fanchen-C: 16 kHz, 187 speakers (mixed voices)

Reads one JSON request per line, writes one JSON response per line.
"""
import json
import os
import sys
import time
import traceback

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIRS = {
    "theresa": os.path.join(ROOT, "models/vits-zh-theresa"),
    "fanchen": os.path.join(ROOT, "models/vits-zh-fanchen"),
}
TTS = {}

def respond(obj):
    print(json.dumps(obj, ensure_ascii=False), flush=True)

def load_models(np, sf, sherpa_onnx):
    for name, d in DIRS.items():
        model = os.path.join(d, "theresa.onnx" if name == "theresa" else "vits-zh-hf-fanchen-C.onnx")
        if not os.path.exists(model):
            continue
        lexicon = os.path.join(d, "lexicon.txt")
        tokens = os.path.join(d, "tokens.txt")
        if not (os.path.exists(lexicon) and os.path.exists(tokens)):
            continue
        t0 = time.time()
        config = sherpa_onnx.OfflineTtsConfig(
            model=sherpa_onnx.OfflineTtsModelConfig(
                vits=sherpa_onnx.OfflineTtsVitsModelConfig(
                    model=model, lexicon=lexicon, tokens=tokens,
                    data_dir=os.path.join(d, "dict"), dict_dir=os.path.join(d, "dict"),
                ),
                num_threads=4,
            ),
            rule_fsts=",".join([p for p in [os.path.join(d, "number.fst"), os.path.join(d, "date.fst")] if os.path.exists(p)]),
            max_num_sentences=2,
        )
        TTS[name] = {
            "tts": sherpa_onnx.OfflineTts(config),
            "dir": d,
            "np": np,
            "sf": sf,
            "loadSeconds": round(time.time() - t0, 2),
        }

def trim_silence(x, np, threshold=0.006, pad=0.05, sr=22050):
    if len(x) == 0:
        return x
    mask = np.abs(x) > threshold
    if not mask.any():
        return x
    idx = np.where(mask)[0]
    start = max(0, int(idx[0] - pad * sr))
    end = min(len(x), int(idx[-1] + pad * sr))
    return x[start:end]

def main():
    try:
        import numpy as np
        import soundfile as sf
        import sherpa_onnx
    except Exception as e:
        respond({"ready": False, "error": f"依赖缺失: {e}"})
        return
    try:
        load_models(np, sf, sherpa_onnx)
        if not TTS:
            respond({"ready": False, "error": "未找到 VITS 中文模型"})
            return
        respond({"ready": True, "models": list(TTS.keys()), "details": {k: v["loadSeconds"] for k, v in TTS.items()}})
    except Exception as e:
        respond({"ready": False, "error": f"模型加载失败: {e}"})
        traceback.print_exc(file=sys.stderr)
        return

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req = {}
        try:
            req = json.loads(line)
            rid = req.get("id")
            text = str(req.get("text", "")).strip()[:220].replace("：", "，")
            model = str(req.get("model", "theresa"))
            if model not in TTS:
                model = next(iter(TTS))
            sid = int(req.get("sid", 0))
            speed = float(req.get("speed", 1.0))
            speed = max(0.72, min(1.34, speed))
            out = req.get("out")
            if not text or not out:
                raise ValueError("text/out 为空")
            item = TTS[model]
            t0 = time.time()
            audio = item["tts"].generate(text, sid=sid, speed=speed)
            samples = np.asarray(audio.samples, dtype=np.float32)
            sr = int(audio.sample_rate)
            samples = trim_silence(samples, np, threshold=0.006, sr=sr)
            peak = float(np.max(np.abs(samples))) if len(samples) else 0.0
            if peak > 1.0:
                samples = samples / peak * 0.98
            item["sf"].write(out, samples, sr)
            respond({
                "id": rid, "ok": True, "path": out, "sampleRate": sr,
                "seconds": round(len(samples) / sr, 2),
                "inferSeconds": round(time.time() - t0, 2),
                "provider": "vits", "model": model, "sid": sid,
            })
        except Exception as e:
            respond({"id": req.get("id"), "ok": False, "error": str(e)})
            traceback.print_exc(file=sys.stderr)

if __name__ == "__main__":
    main()
