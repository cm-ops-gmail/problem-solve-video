"""Tries the website version on this computer, like Vercel: the files of public/ and api/voice.py, nothing else.  .venv/bin/python tools/vercel-like.py 4320  ->  http://localhost:4320/?cloud"""
import importlib.util, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("voice", ROOT / "api/voice.py"); voice = importlib.util.module_from_spec(spec); spec.loader.exec_module(voice)

class Site(SimpleHTTPRequestHandler):
    fail, answer = voice.handler.fail, voice.handler.answer
    def do_POST(self): voice.handler.do_POST(self) if self.path == "/api/voice" else self.send_error(404)
    def end_headers(self): self.send_header("Connection", "close"); super().end_headers()
    def log_message(self, *a): pass

ThreadingHTTPServer.request_queue_size = 128 # the page asks for many files at once; with the usual 5 some get lost
ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 4320), partial(Site, directory=str(ROOT / "public"))).serve_forever()
