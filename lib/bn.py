"""The offline Bangla voices: teacher (indic-tiny-tts-bengali, CC BY 4.0) and apa (bangladeshi-bangla-tts-vits, Apache 2.0, in models/bn-apa).
Stays open: a JSON line in {id, text, speed, out, voice}, a JSON line back {id, words} or {id, error}."""
import difflib, json, os, re, sys, unicodedata, warnings
import wave
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent / "models" / "bn-voice"
sys.path.insert(0, str(HOME))
warnings.filterwarnings("ignore")
import numpy as np
from indic_tiny_tts import TinyTTSOnnx

tts = TinyTTSOnnx.from_pretrained(str(HOME), threads=4)
SPK = tts.voices["female"]
LETTER = re.compile(r"\w", re.U)

# more threads than cores make it slower, and the website has only one or two
CORES = max(1, min(4, len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else os.cpu_count() or 1))

class Apa:
    """A woman's voice from Bangladesh. The text is made ready (numbers, English letters) by the teacher's voice."""
    rate, hop = 22050, 256
    NUKTA = {"\u09a1\u09bc": "\u09dc", "\u09a2\u09bc": "\u09dd", "\u09af\u09bc": "\u09df"} # this voice knows these as one letter
    UNKNOWN = str.maketrans({"?": "।", "!": "।", ".": "।", "-": " ", "–": " ", "—": " ", "ঔ": "অউ", "ৗ": "ৌ", "‘": "", "’": "", "|": " "}) # letters and marks it was never taught
    def __init__(self):
        import onnxruntime as ort
        home = HOME.parent / "bn-apa"; o = ort.SessionOptions(); o.intra_op_num_threads = CORES; o.inter_op_num_threads = 1; o.add_session_config_entry("session.intra_op.allow_spinning", "0")
        self.words, self.sound = (ort.InferenceSession(str(home / f), sess_options=o, providers=["CPUExecutionProvider"]) for f in ("words.onnx", "sound.onnx"))
        self.ids = {c: i for i, c in enumerate(json.loads((home / "letters.json").read_text(encoding="utf-8")))}
    def clean(self, chunk):
        for a, b in self.NUKTA.items(): chunk = chunk.replace(a, b)
        return re.sub(r"\s+", " ", "".join(c for c in chunk.translate(self.UNKNOWN) if c in self.ids)).strip()
    def say(self, chunk, speed, noise):
        x = np.full((1, 2 * len(chunk) + 1), self.ids["<BLNK>"], dtype=np.int64); x[0, 1::2] = [self.ids[c] for c in chunk]
        mean, spread, long = self.words.run(None, {"letters": x, "noise": noise((1, 2, x.shape[1])) * np.float32(0.8)})
        n = np.ceil(long[0, 0] / speed).astype(np.int64); m, s = np.repeat(mean, n, axis=2), np.repeat(spread, n, axis=2)
        return self.sound.run(None, {"z": m + noise(m.shape) * np.exp(s) * np.float32(0.667)})[0][0, 0], n

apa = None

def owners(said, words):
    """Which word of the written line each spoken word belongs to: "25" is said as one word, "5 m/s" as several."""
    raw = said.split(); mine = []; own = []
    for i, w in enumerate(raw):
        try: parts = [x for x in tts.normalize(w).split() if LETTER.search(x)]
        except Exception: parts = []
        mine += parts; own += [i] * len(parts)
    strip = lambda l: [re.sub(r"[^\w\u0980-\u09ff]", "", unicodedata.normalize("NFC", x)) for x in l]
    out = [None] * len(words)
    for a, b, n in difflib.SequenceMatcher(None, strip(mine), strip(words), autojunk=False).get_matching_blocks():
        for k in range(n): out[b + k] = own[a + k]
    last = 0
    for k, o in enumerate(out):
        if o is None: out[k] = last
        else: last = o
    return raw, out

def speak(text, speed, voice="teacher"):
    global apa
    if voice == "apa" and apa is None: apa = Apa()
    who = apa if voice == "apa" else None
    rate, rng, at, sound, heard = who.rate if who else tts.sample_rate, np.random.default_rng(7), 0, [], []
    noise = lambda shape: rng.standard_normal(shape, dtype=np.float32)
    pause = np.zeros(int(0.22 * rate), dtype=np.float32)
    for chunk in tts._chunks(tts.normalize(text)):
        if who:
            chunk = who.clean(chunk)
            if len(LETTER.findall(chunk)) < 1: continue
            wav, long = who.say(chunk, speed, noise); hop = who.hop
        else:
            o = tts.acoustic(tts._ids(chunk), SPK, float(tts.length_scale.get(SPK, 1.0)) / speed, noise)
            if o["mel_length"] < 8: continue
            wav, long, hop = tts.vocode(o["mel"]), o["w_ceil"], tts.hop
        if sound: sound.append(pause); at += len(pause)
        wav = np.clip(wav, -1, 1); ends = np.concatenate([[0], np.cumsum(long)]) * hop / rate
        for m in re.finditer(r"\S+", chunk): # a blank sits before and after every letter: letter i is token 2i+1
            if LETTER.search(m[0]): heard.append([m[0], at / rate + float(ends[2 * m.start() + 1]), at / rate + float(ends[2 * m.end()])])
        sound.append(wav); at += len(wav)
    if not sound: raise ValueError("nothing to say")
    raw, own = owners(text, [h[0] for h in heard]); words = []
    for (w, a, z), i in zip(heard, own):
        if words and words[-1][0] == i: words[-1][2] = z
        elif not words or i > words[-1][0]: words.append([i, a, z])
    return np.concatenate(sound), [[raw[i], round(a, 4), round(z - a, 4)] for i, a, z in words]

def save(wav, path, voice="teacher"):
    pcm = (np.clip(wav, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(Apa.rate if voice == "apa" else tts.sample_rate); f.writeframes(pcm.tobytes())

if __name__ == "__main__":
  print(json.dumps({"ready": 1}), flush=True)
  for line in sys.stdin:
      q = json.loads(line)
      try:
          wav, words = speak(q["text"], max(0.6, min(1.6, float(q.get("speed", 1)))), q.get("voice", "teacher"))
          save(wav, q["out"], q.get("voice", "teacher")); print(json.dumps({"id": q["id"], "words": words}, ensure_ascii=False), flush=True)
      except Exception as e:
          print(json.dumps({"id": q["id"], "error": str(e)[:300]}, ensure_ascii=False), flush=True)
