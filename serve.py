"""Run the game on this computer:  python3 serve.py   then open http://localhost:8765
Python's own http.server drops connections when a page asks for many files at once; this one does not.
Only this computer can open it, unless you pass --share, which lets phones and friends on the same Wi-Fi in."""
import functools, http.server, os, sys

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webp': 'image/webp', '.bin': 'application/octet-stream'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')  # always check for a newer file
        super().end_headers()
    def log_message(self, *a): pass

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128; daemon_threads = True; allow_reuse_address = True

if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__)); share = '--share' in sys.argv; port = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8765)
    print(f'Ponman is at http://localhost:{port}' + ('  (open to your Wi-Fi)' if share else '')); Server(('0.0.0.0' if share else '127.0.0.1', port), functools.partial(Handler, directory=here)).serve_forever()
