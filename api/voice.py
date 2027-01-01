"""The only server part of the website: one line of text in, its sound and the time of every word out.
Answer: 4 bytes with the length of the JSON, the JSON {"words": [[word, start, seconds], ...]}, then the sound (WAV or MP3)."""
import asyncio, json, struct, sys, tempfile
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "lib"))
EDGE = {"nabanita": "bn-BD-NabanitaNeural", "pradeep": "bn-BD-PradeepNeural", "tanishaa": "bn-IN-TanishaaNeural", "bashkar": "bn-IN-BashkarNeural"}

def offline(text, speed, voice):
    import bn # loading the voice takes a few seconds, once for each running copy of this function
    wav, words = bn.speak(text, max(0.6, min(1.6, 1 + speed / 100)), voice)
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        bn.save(wav, f.name, voice)
        return Path(f.name).read_bytes(), words

async def online(text, voice, speed):
    import edge_tts
    sound, words = b"", []
    async for x in edge_tts.Communicate(text, voice, rate=f"{speed:+d}%", boundary="WordBoundary").stream():
        if x["type"] == "audio": sound += x["data"]
        else: words.append([x["text"], x["offset"] / 1e7, x["duration"] / 1e7])
    return sound, words

class handler(BaseHTTPRequestHandler):
    def answer(self, code, body, kind="application/json; charset=utf-8"):
        self.send_response(code); self.send_header("Content-Type", kind); self.send_header("Content-Length", str(len(body))); self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(body)

    def fail(self, code, m): self.answer(code, json.dumps({"error": m}, ensure_ascii=False).encode())

    def do_POST(self):
        origin = self.headers.get("Origin") # only this site's own pages
        if origin and urlparse(origin).netloc != (self.headers.get("X-Forwarded-Host") or self.headers.get("Host")): return self.fail(403, "other sites cannot use this")
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if not 0 < n < 20000: return self.fail(413, "too long")
            q = json.loads(self.rfile.read(n)); text = " ".join(str(q.get("text", "")).split())[:1200]; speed = max(-30, min(40, int(q.get("speed") or 0))); voice = q.get("voice")
        except (ValueError, TypeError, AttributeError): return self.fail(400, "bad request")
        if not any(c.isalnum() for c in text): return self.fail(400, "nothing to say")
        try: sound, words = asyncio.run(online(text, EDGE[voice], speed)) if voice in EDGE else offline(text, speed, "apa" if voice == "apa" else "teacher")
        except Exception as e:
            print("voice failed:", type(e).__name__, e, file=sys.stderr); return self.fail(502, "voice failed")
        if not sound: return self.fail(502, "no sound")
        head = json.dumps({"words": words}, ensure_ascii=False).encode()
        self.answer(200, struct.pack("<I", len(head)) + head + sound, "application/octet-stream")

    def log_message(self, *a): pass # the text of the users is not written into the log
