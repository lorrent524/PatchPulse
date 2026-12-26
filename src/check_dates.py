"""Verify the Steam main-post and edit dates for the first Chinese beta.

--check is completely offline. --fetch compares the two saved tags and entity
digest to the exact original (id_) Internet Archive capture. No files are
written in either mode. A static receipt cannot itself authenticate a remote page.
"""
import argparse
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import gzip
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.request import build_opener, HTTPRedirectHandler, Request

BASE = Path(__file__).resolve().parents[1] / 'data'
TOPIC = '506216918921794871'
MAIN = 'forum_op_' + TOPIC
POST = 'https://steamcommunity.com/app/1030300/discussions/0/' + TOPIC + '/'
CAPTURE = 'https://web.archive.org/web/20251018180838id_/' + POST
LIMIT = 2_000_000
TYPES = {
    'posted': ('forum_op_header', 'date'),
    'edited': ('forum_audit', ''),
}


def require(ok, label):
    if not ok:
        raise ValueError(label)


def utc(d):
    return d.astimezone(timezone.utc).isoformat().replace('+00:00', 'Z')


def read_timestamp(raw, kind):
    # The title uses Pacific daylight time on both observed tags. Parse the
    # English title without assuming a particular operating system locale.
    class Span(HTMLParser):
        def handle_starttag(self, name, attrs):
            require(name == 'span' and not hasattr(self, 'attrs'), 'date tag')
            self.attrs = dict(attrs)

    span = Span()
    span.feed(raw)
    span.close()
    a = span.attrs
    require(a.get('class', '') == TYPES[kind][1], 'date class')
    match = re.fullmatch(r'October (\d{1,2}), 2025 @ (\d{1,2}):(\d\d):(\d\d) (am|pm) PDT', a['title'])
    require(match, 'unexpected Pacific timestamp')
    day, hour, minute, second = map(int, match.groups()[:4])
    require(1 <= hour <= 12, 'clock')
    hour = hour % 12 + (12 if match[5] == 'pm' else 0)
    local = datetime(2025, 10, day, hour, minute, second, tzinfo=timezone(timedelta(hours=-7)))
    seconds = int(a['data-timestamp'])
    require(local.timestamp() == seconds, 'Unix timestamp and PDT disagree')
    return seconds, utc(local)


class MainPost(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.rows = {}
        self.main_count = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = a.get('class', '').split()
        if tag == 'div':
            is_main = a.get('id') == MAIN and 'forum_op' in classes
            self.main_count += int(is_main)
            self.stack.append((is_main, classes))
        if tag != 'span' or 'data-timestamp' not in a:
            return
        start = next((i for i, (main, _) in enumerate(self.stack) if main), None)
        if start is None:
            return
        for kind, (ancestor, cls) in TYPES.items():
            if not any(ancestor in c for _, c in self.stack[start + 1:]):
                continue
            if a.get('class', '') != cls:
                continue
            require(kind not in self.rows, 'duplicate date')
            self.rows[kind] = self.get_starttag_text()

    def handle_endtag(self, tag):
        if tag == 'div' and self.stack:
            self.stack.pop()


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch():
    request = Request(CAPTURE, headers={'User-Agent': 'PatchPulse/0.7.5 (independent research)'})
    with build_opener(NoRedirect).open(request, timeout=20) as response:
        require(response.status == 200 and response.geturl() == CAPTURE, 'capture mismatch')
        stamp = utc(parsedate_to_datetime(response.headers['Memento-Datetime']))
        encoding = response.headers.get('Content-Encoding', 'identity').lower()
        require(encoding in ('gzip', 'identity'), 'unexpected content encoding')
        stream = gzip.GzipFile(fileobj=response) if encoding == 'gzip' else response
        doc = stream.read(LIMIT + 1)
    require(0 < len(doc) <= LIMIT, 'response size')
    parser = MainPost()
    parser.feed(doc.decode('utf-8'))
    parser.close()
    require(parser.main_count == 1 and parser.rows.keys() == TYPES.keys(), 'main post or dates missing')
    rows = {}
    for kind, tag in parser.rows.items():
        seconds, iso = read_timestamp(tag, kind)
        encoded = tag.encode('utf-8')
        require(doc.count(encoded) == 1, 'nonunique tag')
        rows[kind] = dict(opening_tag=tag, offset=doc.index(encoded), timestamp=seconds, utc=iso)
    return dict(memento_utc=stamp, html_bytes=len(doc), html_sha256=sha256(doc).hexdigest(), **rows)


def check(record):
    official = json.loads((BASE / 'events.json').read_text('utf-8'))['events'][0]
    require(record['capture'] == CAPTURE and record['original'] == official['source'] == POST, 'source')
    data = record['receipt']
    require(data['memento_utc'] == '2025-10-18T18:08:38Z', 'archive date')
    require(re.fullmatch('[a-f0-9]{64}', data['html_sha256']), 'digest format')
    last = -1
    for kind in TYPES:
        tag = data[kind]['opening_tag']
        t, iso = read_timestamp(tag, kind)
        require(t == data[kind]['timestamp'] == official['timestamp' if kind == 'posted' else 'edited_timestamp'], 'seconds')
        require(iso == data[kind]['utc'] == official[kind + '_utc'], 'UTC time')
        offset = data[kind]['offset']
        require(last < offset < data['html_bytes'] - len(tag.encode('utf-8')), 'tag order or position')
        last = offset
    require(data['edited']['timestamp'] - data['posted']['timestamp'] == 135, 'edit delay')
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true', help='Check the saved date conversions without network access')
    mode.add_argument('--fetch', action='store_true', help='Additionally request the one fixed archive capture')
    args = parser.parse_args()
    saved = check(json.loads((BASE / 'date-receipt.json').read_text('utf-8')))
    print('PASS offline date tags (PDT, Unix seconds, UTC):', saved['posted']['utc'], saved['edited']['utc'])
    if args.fetch:
        received = fetch()
        require(received == saved, 'capture receipt changed; inspect separately')
        print('PASS remote capture, original post and edit, offsets and decoded HTML SHA-256.')


if __name__ == '__main__':
    main()
