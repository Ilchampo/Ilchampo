"""Six HTTP/1.1 requests on loopback. No packages, outside traffic or files.
Run with Python 3.9+. A teaching proxy, for these six requests only.
"""
from contextlib import ExitStack, contextmanager
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
import threading


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def reply(self, status, body, **headers):
        self.send_response(status)
        if status != 304:
            self.send_header("Content-Length", str(len(body)))
        for key, value in headers.items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)


class Origin(Handler):
    def do_GET(self):
        if self.path == "/map":
            tag = '"layout-7"'
            if self.headers.get("If-None-Match") == tag:
                return self.reply(304, b"", ETag=tag)
            return self.reply(200, b"Main Hall / B7", ETag=tag)
        self.reply(200, b"available", **{"Cache-Control": "no-store"})


class Edge(Handler):
    def do_GET(self):
        state = self.server
        if self.path == "/map" and state.cache and state.fresh:
            return self.reply(200, state.cache[1], Result="HIT", Target="-")
        index = state.origin_calls % len(state.origins)
        state.origin_calls += 1
        upstream = HTTPConnection(*state.origins[index], timeout=5)
        try:
            headers = {}
            if self.path == "/map" and state.cache:
                headers["If-None-Match"] = state.cache[0]
            upstream.request("GET", self.path, headers=headers)
            r = upstream.getresponse()
            body = r.read()
            result = "BYPASS"
            if self.path == "/map":
                if r.status == 304:
                    result, body = "REVALIDATED", state.cache[1]
                else:
                    assert r.status == 200
                    result, state.cache = "MISS", (r.getheader("ETag"), body)
                state.fresh = True
            self.reply(200, body, Result=result, Target="AB"[index],
                       Upstream=str(r.status))
        finally:
            upstream.close()


@contextmanager
def serve(handler):
    server = HTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, args=(0.03,), daemon=True)
    thread.start()
    try:
        yield server
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)


def main():
    with ExitStack() as stack:
        origins = [stack.enter_context(serve(Origin)) for _ in range(2)]
        edge = stack.enter_context(serve(Edge))
        edge.origins = [s.server_address for s in origins]
        edge.cache, edge.fresh, edge.origin_calls = None, False, 0
        client = HTTPConnection(*edge.server_address, timeout=5)
        stack.callback(client.close)
        client.connect()
        frontend = client.sock
        seen = []
        print("GET             target   upstream   browser   result")
        for i, path in enumerate(["/map", "/map", "/available", "/map", "/available", "/map"]):
            if i == 3:
                edge.fresh = False  # Simulate expiry without waiting on a clock.
            client.request("GET", path)
            response = client.getresponse()
            body = response.read()
            assert body == (b"Main Hall / B7" if path == "/map" else b"available")
            assert client.sock is frontend and frontend.fileno() != -1
            row = (response.getheader("Target"), response.getheader("Upstream", "-"),
                   response.status, response.getheader("Result"))
            seen.append(row)
            print(f"{path:16}{row[0]:9}{row[1]:11}{row[2]:<10}{row[3]}")
        assert seen == [("A", "200", 200, "MISS"), ("-", "-", 200, "HIT"),
                        ("B", "200", 200, "BYPASS"), ("A", "304", 200, "REVALIDATED"),
                        ("B", "200", 200, "BYPASS"), ("-", "-", 200, "HIT")]
        assert edge.origin_calls == 4
        print("One client connection. Six requests. Four origin calls.")


if __name__ == "__main__":
    main()

