#!/usr/bin/env python3
# Serves the built game (dist/) plus the SOCIAL ZONE API:
#   /api/lounge/*   presence, chat, offers, link battles (tools/lounge.py, in memory)
#
#   python3 tools/serve.py [port] [web dir]      serve (default 8784, dist/)
#
# Account signup, cloud saves, the newsletter forward, hit counter, and gameplay
# analytics endpoints were removed; the client no longer calls them.
import http.server, json, os, sys, threading, time
from urllib.parse import parse_qs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import lounge  # starts the lounge's clock thread
WEB = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(ROOT, 'dist')
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8784
limits, recent = threading.Lock(), {}

def allow(key, n, window):
    """sliding-window rate limit: True if this key has used fewer than n tries in the last `window` seconds"""
    t = time.time()
    with limits:
        hits = [x for x in recent.get(key, []) if t - x < window]
        recent[key] = hits + [t]
        return len(hits) < n

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=WEB, **k)

    def end_headers(self):
        # the page itself always revalidates: its script links carry ?v=<content hash> (tools/build_dist.js), so a
        # fresh page is all it takes for every visitor to pick up a deploy
        p = self.path.split('?')[0]
        if self.command in ('GET', 'HEAD') and (p.endswith('/') or p.endswith('.html')): self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def reply(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
    def body(self, limit=4096):
        n = int(self.headers.get('Content-Length') or 0)
        if not 0 < n <= limit: raise ValueError(n)
        d = json.loads(self.rfile.read(n))
        if not isinstance(d, dict): raise ValueError('not an object')
        return d
    def ip(self): return self.headers.get('CF-Connecting-IP') or self.client_address[0]

    def do_GET(self):
        path = self.path.split('?')[0].rstrip('/')
        if path == '/api/lounge/ws':
            if 'websocket' not in (self.headers.get('Upgrade') or '').lower() or not self.headers.get('Sec-WebSocket-Key'): return self.reply(400, {'ok': False})
            if not allow(('lounge', self.ip()), 30, 60): return self.reply(429, {'ok': False, 'error': 'too many tries'})
            self.close_connection = True
            self.wfile.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '
                              + lounge.ws_accept(self.headers['Sec-WebSocket-Key']) + '\r\n\r\n').encode())
            try: lounge.serve_ws(self, self.ip())
            except Exception: pass
            return
        if path == '/api/lounge/poll':
            q = parse_qs(self.path.partition('?')[2])
            try: since = int((q.get('since') or ['0'])[0])
            except ValueError: since = 0
            out = lounge.poll((q.get('k') or [''])[0], since)
            if out is None: return self.reply(410, {'ok': False, 'error': 'gone'})
            body = out.encode()
            self.send_response(200); self.send_header('Content-Type', 'application/json'); self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
            return
        if path.startswith('/api/'): return self.reply(404, {'ok': False, 'error': 'not found'})
        return super().do_GET()

    def do_POST(self):
        path = self.path.split('?')[0].rstrip('/')
        if path in ('/api/lounge/hello', '/api/lounge/send'):
            try: d = self.body(lounge.MAX_MSG * 4)
            except Exception: return self.reply(400, {'ok': False, 'error': 'bad request'})
            if path == '/api/lounge/hello':
                if not allow(('lounge', self.ip()), 30, 60): return self.reply(429, {'ok': False, 'error': 'too many tries'})
                return self.reply(200, lounge.poll_hello(d, self.ip()))
            ok = lounge.poll_send(str(d.get('k', '')), d.get('m') if isinstance(d.get('m'), list) else [])
            return self.reply(200 if ok else 410, {'ok': ok})
        if path.startswith('/api/'): return self.reply(404, {'ok': False, 'error': 'not found'})
        return self.send_error(404)

    def log_message(self, fmt, *args):  # keep the log to API calls and errors, not every sprite script or lounge message
        if self.path.startswith('/api/lounge/') and not (len(args) > 1 and str(args[1])[:1] == '5'): return
        if self.command in ('POST', 'PUT') or (len(args) > 1 and str(args[1])[:1] in '45'): super().log_message(fmt, *args)

print(f'serving {WEB} on http://127.0.0.1:{PORT}', flush=True)
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
