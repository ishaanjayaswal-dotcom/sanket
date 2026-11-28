"""Static server for local runs and the journeys.
Plain `python3 -m http.server` keeps only 5 waiting connections, so parallel browsers got ERR_CONNECTION_RESET.
This one is threaded with a queue of 256. Usage: python3 -I tools/serve.py [port]  (default 8790, 127.0.0.1)"""
import functools
import http.server
import pathlib
import sys


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):  # quiet: the journeys print their own results
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
root = pathlib.Path(__file__).resolve().parent.parent
Handler.extensions_map.update({".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json"})
with Server(("127.0.0.1", port), functools.partial(Handler, directory=str(root))) as s:
    print(f"serving {root} on http://127.0.0.1:{port}/", flush=True)
    s.serve_forever()
