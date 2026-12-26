"""Optional loopback launcher for PatchPulse. Requires only Python 3.11+.

    python steam_local.py
    python steam_local.py --port 8765 --no-browser

Only a request to /api/reviews contacts Steam. No key, account or local
database is used. Steam can cache anonymous results for up to ten minutes.
Protocol: https://partner.steamgames.com/doc/webapi/IUserReviewsService
"""
import argparse
from contextlib import closing, contextmanager
from datetime import date, datetime, time as day_time, timezone
from http.client import HTTPException, HTTPSConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import ipaddress
import json
from pathlib import Path
import re
import select
import socket
import ssl
import threading
import time
from urllib.parse import parse_qs, urlencode
import webbrowser

LOOPBACK = '127.0.0.1'
STEAM = 'api.steampowered.com'
API = '/IUserReviewsService/GetAppReviews/v1/'
DOCS = Path(__file__).resolve().parent / 'docs'
FILES = {
    '/index.html': 'text/html; charset=utf-8',
    '/lab.html': 'text/html; charset=utf-8',
    '/workbench.html': 'text/html; charset=utf-8',
    '/case.html': 'text/html; charset=utf-8',
    '/social.png': 'image/png',
    '/UNICODE-NOTICE.txt': 'text/plain; charset=utf-8',
}
PAGE_SIZE = 100
MAX_PAGES = 100
MAX_BYTES = 5 * 1024 * 1024
MAX_REPLY = 8 * 1024 * 1024
PAGE_TIMEOUT = 10
TOTAL_TIMEOUT = 180
INTERVAL = 1.0


class Problem(Exception):
    """Only predefined, public messages are sent to the browser."""

    def __init__(self, status, message, reason='upstream'):
        super().__init__(message)
        self.status = status
        self.reason = reason


class Disconnected(Exception):
    pass


def parse_query(query):
    try:
        values = parse_qs(query, keep_blank_values=True, strict_parsing=True,
                          max_num_fields=4, errors='strict')
        if set(values) - {'appid', 'start', 'end', 'limit'} or any(len(v) != 1 for v in values.values()):
            raise ValueError
        appid, start, end = (values[k][0] for k in ('appid', 'start', 'end'))
        limit = values.get('limit', ['1000'])[0]
        if (not re.fullmatch('[0-9]{1,10}', appid) or not 1 <= int(appid) <= 0xffffffff
                or not re.fullmatch('[0-9]{1,5}', limit) or not 1 <= int(limit) <= 10000):
            raise ValueError
        stamps = []
        for raw in (start, end):
            day = date.fromisoformat(raw)
            if raw != day.isoformat() or not 1970 <= day.year <= 2105:
                raise ValueError
            stamps.append(int(datetime.combine(day, day_time.min, timezone.utc).timestamp()))
        if stamps[0] > stamps[1]:
            raise ValueError
    except (KeyError, ValueError):
        raise Problem(400, 'Use a numeric AppID, ordered UTC dates YYYY-MM-DD and a limit of 1–10000.') from None
    return int(appid), stamps[0], stamps[1] + 86399, int(limit)


def steam_path(appid, start, end, size, cursor):
    params = dict(appid=appid, languages=['schinese'], filter=1, review_type=0,
                  purchase_type=1, filter_offtopic_activity=False, num_per_page=size,
                  date_range_start=start, date_range_end=end, cursor=cursor)
    return API + '?' + urlencode({'input_json': json.dumps(params, separators=(',', ':'))})


def steam_socket():
    # Pin a public A record to this socket. No redirects, proxies, second DNS
    # lookup or user-provided destination. HTTPS still checks Steam's hostname.
    records = socket.getaddrinfo(STEAM, 443, socket.AF_INET, socket.SOCK_STREAM)
    for _, _, _, _, (host, _) in records:
        ip = ipaddress.IPv4Address(host)
        if not ip.is_global or ip.is_multicast or ip.is_reserved:
            continue
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            sock.settimeout(PAGE_TIMEOUT)
            sock.connect((str(ip), 443))
            return sock
        except BaseException:
            sock.close()
            raise
    raise Problem(502, 'Steam did not resolve to a public IPv4 address.')


def require(valid):
    if not valid:
        raise Problem(502, 'Unexpected Steam response. Please try again later.')


@contextmanager
def cancel_on_disconnect(stream, check):
    """Interrupt a pending HTTPS response if the local browser went away."""
    finished = threading.Event()

    def watch():
        while not finished.wait(0.1):
            try:
                check()
            except (Disconnected, Problem):
                try:
                    stream.shutdown(socket.SHUT_RDWR)
                except OSError:
                    pass
                return

    watcher = threading.Thread(target=watch, daemon=True)
    watcher.start()
    try:
        yield
    finally:
        finished.set()
        watcher.join()
        check()


def fetch(path, check):
    """Read one bounded, authenticated HTTPS response directly into memory."""
    try:
        check()
        context = ssl.create_default_context()
        with closing(HTTPSConnection(STEAM, timeout=PAGE_TIMEOUT, context=context)) as connection:
            connection.auto_open = False  # Never redial without the pinned public address.
            with steam_socket() as raw:
                check()
                connection.sock = context.wrap_socket(raw, server_hostname=STEAM)
            with cancel_on_disconnect(connection.sock, check):
                connection.request('GET', path, headers={
                    'User-Agent': 'PatchPulse/0.8 (local review research)',
                    'Accept': 'application/json',
                })
                with connection.getresponse() as response:
                    if response.status == 429:
                        raise Problem(429, 'Steam rate limit reached. Wait a minute before retrying.', 'rate_limited')
                    if response.status != 200:
                        raise Problem(502, f'Steam returned HTTP {response.status}. Check the AppID or retry later.')
                    require(response.getheader('x-eresult', '1') == '1')
                    require(response.headers.get_content_type() == 'application/json')
                    require(response.length is None or 0 <= response.length <= MAX_REPLY)
                    body = bytearray()
                    while True:
                        check()
                        chunk = response.read1(65536)
                        if not chunk:
                            break
                        body.extend(chunk)
                        require(len(body) <= MAX_REPLY)
        check()
        reply = json.loads(body)
        require(isinstance(reply, dict) and isinstance(reply.get('response'), dict))
        return reply['response']
    except TimeoutError:
        raise Problem(504, 'Steam timed out. Try a shorter period.', 'timeout') from None
    except (HTTPException, OSError):
        raise Problem(502, 'Could not reach Steam over HTTPS. Check your connection.') from None
    except (ValueError, RecursionError):
        raise Problem(502, 'Could not read the Steam response.') from None


def project(item, start, end, seen):
    """Track coverage by Steam ID before deciding if a row can be imported."""
    if not isinstance(item, dict):
        return None
    key = str(item.get('recommendationid', ''))
    if (not re.fullmatch('[1-9][0-9]{0,19}', key)
            or int(key) > 0xffffffffffffffff or key in seen):
        return None
    # The first occurrence counts even if its body or metadata is unusable.
    # IDs live only within this scan and are never included in the projection.
    seen.add(key)
    created = item.get('timestamp_created')
    updated = item.get('timestamp_updated')
    text = item.get('review')
    vote = item.get('voted_up')
    if (item.get('language') != 'schinese' or type(created) is not int
            or not start <= created <= end or type(updated) is not int or updated < created
            or type(vote) is not bool or not isinstance(text, str) or not text.strip()
            or len(text) > 20000 or re.search(r'[\x00\ud800-\udfff]', text)):
        return None
    author = item.get('author')
    minutes = author.get('playtime_at_review') if isinstance(author, dict) else None
    hours = round(minutes / 60, 2) if type(minutes) is int and 0 <= minutes <= 0xffffffff else None
    return dict(review=text, date=datetime.fromtimestamp(created, timezone.utc).date().isoformat(),
                voted_up=vote, hours=hours, edited=updated > created)


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode('utf-8')


class Collector:
    """One local scan at a time. Throttle across scans as well as across pages."""

    def __init__(self):
        self.lock = threading.Lock()
        self.next_request = 0
        self.cooldown = 0

    def collect(self, query, disconnected):
        args = parse_query(query)
        if not self.lock.acquire(blocking=False):
            raise Problem(409, 'A Steam request is already in progress.')
        try:
            if time.monotonic() < self.cooldown:
                raise Problem(429, 'Steam rate limit reached. Wait a minute before retrying.', 'rate_limited')
            return self._scan(*args, disconnected)
        finally:
            self.lock.release()

    def _scan(self, appid, start, end, limit, disconnected):
        deadline = time.monotonic() + TOTAL_TIMEOUT
        rows, seen, cursors = [], set(), set()
        pages = scanned = skipped = size = 0
        matched = None
        cursor = '*'
        changed = False

        def check():
            if disconnected():
                raise Disconnected
            if time.monotonic() >= deadline:
                raise Problem(504, 'Steam scan timed out. Try a shorter period.', 'timeout')

        def result(reason):
            return dict(rows=rows, complete=reason == 'complete', reason=reason,
                        scanned=scanned, pages=pages, skipped=skipped, matched=matched,
                        oldest=min((row['date'] for row in rows), default=None))

        try:
            while pages < MAX_PAGES:
                check()
                while (delay := self.next_request - time.monotonic()) > 0:
                    time.sleep(min(delay, 0.1))
                    check()
                take = min(PAGE_SIZE, limit - len(rows))
                cursors.add(cursor)
                self.next_request = time.monotonic() + INTERVAL
                page = fetch(steam_path(appid, start, end, take, cursor), check)
                check()
                info = page.get('query_summary')
                items = page.get('reviews', [])
                require(isinstance(items, list) and len(items) <= take and isinstance(info, dict))
                require(type(info.get('num_reviews')) is int and info['num_reviews'] == len(items))
                total = page.get('total_matching', info.get('total_reviews'))
                require(total is None or (type(total) is int and total >= 0))
                if not pages:
                    matched = total
                elif total != matched:
                    changed = True
                if 'total_reviews' in info and info['total_reviews'] != matched:
                    changed = True
                pages += 1
                scanned += len(items)
                for item in items:
                    row = project(item, start, end, seen)
                    if row is None:
                        skipped += 1
                        continue
                    size += len(encode(row)) + 1
                    if size > MAX_BYTES - 1024:
                        return result('size_limit')
                    rows.append(row)
                # Coverage is about the upstream scan, not the usable subset.
                # A missing, invalid or repeated ID leaves fewer IDs than rows.
                if not items or (matched is not None and scanned >= matched):
                    ok = not changed and matched == scanned == len(seen)
                    return result('complete' if ok else 'mismatch')
                if len(rows) >= limit:
                    return result('limit')
                cursor = page.get('cursor')
                if (not isinstance(cursor, str) or not 0 < len(cursor) <= 2048
                        or cursor in cursors):
                    return result('cursor')
            return result('page_limit')
        except Problem as exc:
            if exc.status == 429:
                self.cooldown = time.monotonic() + 60
            if not rows:
                raise
            return result(exc.reason)


class Handler(BaseHTTPRequestHandler):
    timeout = 15

    def log_message(self, *args):
        pass  # No request paths, IDs, player text or account information in logs.

    def reply(self, status, body, content_type='application/json; charset=utf-8'):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('Content-Security-Policy', "frame-ancestors 'none'")
        self.send_header('Referrer-Policy', 'no-referrer')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def send_error(self, code, message=None, explain=None):
        self.reply(code, encode({'error': 'Unsupported request.'}))

    def disconnected(self):
        try:
            return bool(select.select([self.connection], [], [], 0)[0]) and not self.connection.recv(1, socket.MSG_PEEK)
        except OSError:
            return True

    def dispatch(self):
        host = LOOPBACK if self.server.server_port == 80 else f'{LOOPBACK}:{self.server.server_port}'
        if (self.headers.get_all('Host') != [host]
                or self.headers.get_all('Origin', []) not in ([], ['http://' + host])
                or self.headers.get('Sec-Fetch-Site', 'none') not in ('same-origin', 'none')):
            raise Problem(403, 'Use the local PatchPulse address.')
        if self.requestline.split()[1] != self.path:
            raise Problem(400, 'Invalid request path.')
        path, _, query = self.path.partition('?')
        if path == '/api/health':
            return self.reply(200, encode({'ok': True}))
        if path == '/api/reviews':
            if self.command != 'GET':
                raise Problem(405, 'Use GET for reviews.')
            result = self.server.collector.collect(query, self.disconnected)
            return self.reply(200, encode(result))
        if path == '/':
            path = '/index.html'
        if path in FILES:
            file = DOCS / path[1:]
            if file.is_file() and file.resolve() == file:
                return self.reply(200, file.read_bytes(), FILES[path])
        raise Problem(404, 'File not found.')

    def do_GET(self):
        try:
            try:
                self.dispatch()
            except Problem as exc:
                self.reply(exc.status, encode({'error': str(exc)}))
        except (Disconnected, ConnectionError, TimeoutError):
            pass

    do_HEAD = do_GET


def make_server(port=0):
    server = ThreadingHTTPServer((LOOPBACK, port), Handler)
    server.collector = Collector()
    return server


def main():
    parser = argparse.ArgumentParser(description='Run the optional local Steam reader (Ctrl+C to stop).')
    parser.add_argument('--port', type=int, default=0, help='Local port. Default: auto-select.')
    parser.add_argument('--no-browser', action='store_true', help='Print the address without opening a browser.')
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error('Port must be 0–65535.')
    try:
        server = make_server(args.port)
    except OSError:
        parser.error('Cannot open this local port. Omit --port to select a free one.')
    with server:
        url = f'http://{LOOPBACK}:{server.server_port}/lab.html'
        print(f'PatchPulse: {url}  (Ctrl+C to stop)', flush=True)
        if not args.no_browser:
            threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
