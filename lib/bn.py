"""The offline Bangla voice (indic-tiny-tts-bengali, CC BY 4.0). Stays open: a JSON line in {id, text, speed, out}, a JSON line back {id, words} or {id, error}."""
import difflib, json, re, sys, warnings
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent / "models" / "bn-voice"
sys.path.insert(0, str(HOME))
warnings.filterwarnings("ignore")
import numpy as np
from indic_tiny_tts import TinyTTSOnnx

tts = TinyTTSOnnx.from_pretrained(str(HOME), threads=4)
SPK = tts.voices["female"]
LETTER = re.compile(r"\w", re.U)

def owners(said, words):
    """Which word of the written line each spoken word belongs to: "25" is said as one word, "5 m/s" as several."""
    raw = said.split(); mine = []; own = []
    for i, w in enumerate(raw):
        try: parts = [x for x in tts.normalize(w).split() if LETTER.search(x)]
        except Exception: parts = []
        mine += parts; own += [i] * len(parts)
    strip = lambda l: [re.sub(r"[^\w\u0980-\u09ff]", "", x) for x in l]
    out = [None] * len(words)
    for a, b, n in difflib.SequenceMatcher(None, strip(mine), strip(words), autojunk=False).get_matching_blocks():
        for k in range(n): out[b + k] = own[a + k]
    last = 0
    for k, o in enumerate(out):
        if o is None: out[k] = last
        else: last = o
    return raw, out

def speak(text, speed):
    rate, rng, at, sound, heard = tts.sample_rate, np.random.default_rng(7), 0, [], []
    noise = lambda shape: rng.standard_normal(shape, dtype=np.float32)
    pause = np.zeros(int(0.22 * rate), dtype=np.float32)
    for chunk in tts._chunks(tts.normalize(text)):
        o = tts.acoustic(tts._ids(chunk), SPK, float(tts.length_scale.get(SPK, 1.0)) / speed, noise)
        if o["mel_length"] < 8: continue
        if sound: sound.append(pause); at += len(pause)
        wav = np.clip(tts.vocode(o["mel"]), -1, 1); ends = np.concatenate([[0], np.cumsum(o["w_ceil"])]) * tts.hop / rate
        for m in re.finditer(r"\S+", chunk): # a blank sits before and after every letter: letter i is token 2i+1
            if LETTER.search(m[0]): heard.append([m[0], at / rate + float(ends[2 * m.start() + 1]), at / rate + float(ends[2 * m.end()])])
        sound.append(wav); at += len(wav)
    if not sound: raise ValueError("nothing to say")
    raw, own = owners(text, [h[0] for h in heard]); words = []
    for (w, a, z), i in zip(heard, own):
        if words and words[-1][0] == i: words[-1][2] = z
        elif not words or i > words[-1][0]: words.append([i, a, z])
    return np.concatenate(sound), [[raw[i], round(a, 4), round(z - a, 4)] for i, a, z in words]

if __name__ == "__main__":
  print(json.dumps({"ready": 1}), flush=True)
  for line in sys.stdin:
      q = json.loads(line)
      try:
          wav, words = speak(q["text"], max(0.6, min(1.6, float(q.get("speed", 1)))))
          tts.save_wav(wav, q["out"]); print(json.dumps({"id": q["id"], "words": words}, ensure_ascii=False), flush=True)
      except Exception as e:
          print(json.dumps({"id": q["id"], "error": str(e)[:300]}, ensure_ascii=False), flush=True)
