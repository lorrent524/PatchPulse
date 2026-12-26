"""Offline checks for steam_local. All player examples are synthetic."""

from contextlib import closing
from http.client import HTTPConnection
import json
import socket
import threading
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs

import steam_local as steam


QUERY = 'appid=1030300&start=2025-11-18&end=2025-11-18'
START = 1763424000
END = START + 86399


def item(number, **updates):
    return dict({
        'recommendationid': str(number), 'language': 'schinese', 'review': '手柄连接恢复。',
        'timestamp_created': START, 'timestamp_updated': START + 1, 'voted_up': False,
        'author': {'steamid': 'private-account', 'playtime_at_review': 90,
                   'playtime_forever': 2000},
    }, **updates)


def page(items, total, cursor='next'):
    return {'query_summary': {'num_reviews': len(items)}, 'reviews': items,
            'total_matching': total, 'cursor': cursor}


def params(path):
    return json.loads(parse_qs(path.partition('?')[2])['input_json'][0])


class SteamScan(unittest.TestCase):
    def setUp(self):
        self.service = steam.Collector()
        self.enterContext(patch.object(steam, 'INTERVAL', 0))
        self.fetch = self.enterContext(patch.object(steam, 'fetch'))

    def collect(self, query=QUERY):
        return self.service.collect(query, lambda: False)

    def test_strict_query_and_utc_boundaries(self):
        self.assertEqual(steam.parse_query(QUERY), (1030300, START, END, 1000))
        self.assertEqual(steam.parse_query(QUERY + '&limit=10000')[-1], 10000)
        for query in ('', QUERY + '&limit=0', QUERY + '&limit=10001',
                      QUERY + '&appid=1', QUERY + '&cursor=123',
                      QUERY.replace('1030300', 'http://example.invalid'),
                      QUERY.replace('1030300', '0'), QUERY.replace('1030300', '4294967296'),
                      QUERY.replace('2025-11-18', '20251118'),
                      QUERY.replace('2025-11-18', '2025-11-31'),
                      QUERY.replace('end=2025', 'end=2024')):
            with self.subTest(query=query), self.assertRaises(steam.Problem) as error:
                self.collect(query)
            self.assertEqual(error.exception.status, 400)
        self.fetch.assert_not_called()

    def test_short_page_cursor_dates_and_field_allowlist(self):
        self.fetch.side_effect = [
            page([item(8, timestamp_created=END, timestamp_updated=END,
                       author={'playtime_forever': 500})], 2, 'a?b+/= #&url=other'),
            page([item(9)], 2),
        ]
        result = self.collect()
        self.assertTrue(result['complete'])
        self.assertEqual((result['scanned'], result['pages'], result['matched']), (2, 2, 2))
        self.assertEqual(result['oldest'], '2025-11-18')
        self.assertEqual(result['rows'][1], {
            'review': '手柄连接恢复。', 'date': '2025-11-18', 'voted_up': False,
            'hours': 1.5, 'edited': True,
        })
        self.assertIsNone(result['rows'][0]['hours'])
        self.assertFalse(result['rows'][0]['edited'])
        self.assertNotIn('private-account', json.dumps(result))
        first, second = [params(call.args[0]) for call in self.fetch.call_args_list]
        self.assertEqual(first, dict(appid=1030300, cursor='*', languages=['schinese'],
                                    date_range_start=START, date_range_end=END, filter=1,
                                    purchase_type=1, review_type=0, num_per_page=100,
                                    filter_offtopic_activity=False))
        self.assertEqual(second['cursor'], 'a?b+/= #&url=other')

    def test_no_reviews_and_missing_array(self):
        self.fetch.return_value = {'total_matching': 0, 'query_summary': {'num_reviews': 0}}
        result = self.collect()
        self.assertTrue(result['complete'])
        self.assertEqual(result['rows'], [])
        self.assertIsNone(result['oldest'])

    def test_scanning_all_ids_is_complete_even_with_unusable_rows(self):
        rows = [item(n) for n in range(1, 1399)]
        rows[0]['review'] = '  '
        rows[500]['review'] = None
        rows[-1]['review'] = ''
        self.fetch.side_effect = [page(rows[i:i + 100], len(rows), str(i))
                                  for i in range(0, len(rows), 100)]
        result = self.collect(QUERY + '&limit=3000')
        self.assertEqual((result['complete'], result['reason']), (True, 'complete'))
        self.assertEqual((result['scanned'], result['matched'], result['skipped']), (1398, 1398, 3))
        self.assertEqual((len(result['rows']), result['pages'], self.fetch.call_count), (1395, 14, 14))

    def test_row_validation_does_not_change_scan_coverage(self):
        rows = [item(1, review=None), item(2, voted_up=1), item(3, timestamp_created=None),
                item(4, review='长' * 20001), item(5, review='\ud800'), item(6, timestamp_updated=-1)]
        self.fetch.return_value = page(rows, len(rows), cursor=None)
        result = self.collect()
        self.assertTrue(result['complete'])
        self.assertEqual((result['rows'], result['skipped'], result['oldest']), ([], 6, None))
        self.fetch.assert_called_once()

    def test_repeated_id_is_detected_before_text_validation_across_pages(self):
        self.fetch.side_effect = [page([item(1, review='')], 2),
                                  page([item(1, recommendationid=1)], 2)]
        result = self.collect()
        self.assertEqual((result['complete'], result['reason']), (False, 'mismatch'))
        self.assertEqual((result['scanned'], result['skipped'], result['rows']), (2, 2, []))

    def test_invalid_or_missing_id_never_completes_the_scan(self):
        no_id = item(1)
        del no_id['recommendationid']
        for row in [no_id, None, item(0), item('01'), item('nan'), item(2 ** 64),
                    item(1, recommendationid=True), item(1, recommendationid=None, review='')]:
            with self.subTest(row=row):
                self.fetch.return_value = page([row], 1)
                result = self.collect()
                self.assertEqual((result['complete'], result['reason']), (False, 'mismatch'))
                self.assertEqual(result['skipped'], 1)

    def test_raw_overshoot_and_unknown_total_never_look_complete(self):
        self.fetch.return_value = page([item(1), item(2, review='')], 1)
        self.assertEqual(self.collect()['reason'], 'mismatch')
        self.fetch.return_value = {'query_summary': {'num_reviews': 0}}
        self.assertEqual(self.collect()['reason'], 'mismatch')

    def test_limit_counts_returned_rows_but_cannot_hide_missing_pages(self):
        self.fetch.side_effect = [page([item(1, review=''), item(2)], 4), page([item(3)], 4)]
        result = self.collect(QUERY + '&limit=2')
        self.assertEqual((result['complete'], result['reason']), (False, 'limit'))
        self.assertEqual((result['scanned'], result['skipped'], len(result['rows'])), (3, 1, 2))
        self.assertEqual(params(self.fetch.call_args.args[0])['num_per_page'], 1)
        self.fetch.side_effect = [page([item(1, review='')], 2, cursor=None)]
        self.assertEqual(self.collect()['reason'], 'cursor')

    def test_skip_duplicates_out_of_range_blank_or_invalid(self):
        rows = [item(1), item(1), item(2, language='english'), item(3, review='  '),
                item(4, timestamp_created=START - 1), item(5, voted_up=1),
                item(6, timestamp_created=END + 1, timestamp_updated=END + 1),
                item(7, review='长' * 20001), item(8, review='\ud800')]
        self.fetch.side_effect = [page(rows, len(rows)), page([], len(rows))]
        result = self.collect()
        self.assertEqual(result['reason'], 'mismatch')
        self.assertEqual((len(result['rows']), result['skipped']), (1, 8))
        self.assertFalse(result['complete'])

    def test_total_mismatch_or_change(self):
        for later in (page([], 2), page([item(2)], 1)):
            self.fetch.side_effect = [page([item(1)], 2), later]
            self.assertEqual(self.collect()['reason'], 'mismatch')

    def test_total_must_remain_known_and_stable_across_all_pages(self):
        for middle in (None, 4):
            self.fetch.side_effect = [page([item(1)], 3, 'a'), page([item(2)], middle, 'b'),
                                      page([item(3)], 3, 'c')]
            result = self.collect()
            self.assertEqual((result['scanned'], result['matched'], result['reason']), (3, 3, 'mismatch'))
            self.assertFalse(result['complete'])

    def test_no_more_requests_after_limit_and_exact_total(self):
        self.fetch.return_value = page([item(1)], 123)
        limited = self.collect(QUERY + '&limit=1')
        self.assertEqual(limited['reason'], 'limit')
        self.assertEqual(params(self.fetch.call_args.args[0])['num_per_page'], 1)
        self.fetch.assert_called_once()
        self.fetch.return_value = page([item(1)], 1)
        self.assertTrue(self.collect(QUERY + '&limit=1')['complete'])

    def test_cursor_cycle_and_hard_limits(self):
        self.fetch.return_value = page([item(1)], 500, '*')
        self.assertEqual(self.collect()['reason'], 'cursor')
        with patch.object(steam, 'MAX_PAGES', 1):
            self.fetch.return_value = page([item(1)], 500)
            self.assertEqual(self.collect()['reason'], 'page_limit')
        with patch.object(steam, 'MAX_BYTES', 1100):
            self.assertEqual(self.collect()['reason'], 'size_limit')

    def test_malformed_reply_and_partial_failure(self):
        self.fetch.return_value = {'query_summary': {'num_reviews': 1}}
        with self.assertRaises(steam.Problem):
            self.collect()
        self.fetch.side_effect = [page([item(1)], 500), steam.Problem(502, 'Failure')]
        partial = self.collect()
        self.assertFalse(partial['complete'])
        self.assertEqual((partial['pages'], partial['reason']), (1, 'upstream'))

    def test_throttle_and_abort_between_pages(self):
        self.fetch.return_value = page([item(1)], 500)
        stop = threading.Event()

        def pause(seconds):
            self.assertLessEqual(seconds, 0.1)
            stop.set()

        with patch.object(steam, 'INTERVAL', 1), patch.object(steam.time, 'sleep', pause):
            with self.assertRaises(steam.Disconnected):
                self.service.collect(QUERY, stop.is_set)
        self.fetch.assert_called_once()
        self.assertFalse(self.service.lock.locked())

    def test_busy_or_rate_limited(self):
        with self.service.lock, self.assertRaises(steam.Problem) as busy:
            self.collect()
        self.assertEqual(busy.exception.status, 409)
        self.fetch.side_effect = steam.Problem(429, 'Wait', 'rate_limited')
        for _ in range(2):
            with self.assertRaises(steam.Problem) as limited:
                self.collect()
            self.assertEqual(limited.exception.status, 429)
        self.fetch.assert_called_once()

    def test_timeout_and_inconsistent_steam_totals(self):
        with patch.object(steam, 'TOTAL_TIMEOUT', 0), self.assertRaises(steam.Problem) as failure:
            self.collect()
        self.assertEqual(failure.exception.status, 504)
        self.fetch.assert_not_called()
        report = page([item(1)], 1)
        report['query_summary']['total_reviews'] = 2
        self.fetch.return_value = report
        self.assertEqual(self.collect()['reason'], 'mismatch')

    def test_only_public_address_is_dialed(self):
        with patch.object(socket, 'getaddrinfo') as lookup, patch.object(socket, 'socket') as sock:
            lookup.return_value = [(None, None, None, None, (address, 443)) for address in
                                   ('127.0.0.1', '10.0.0.1', '169.254.169.254', '224.0.0.1')]
            with self.assertRaises(steam.Problem):
                steam.steam_socket()
            sock.assert_not_called()
            lookup.return_value.append((None, None, None, None, ('23.50.131.138', 443)))
            steam.steam_socket()
            sock.return_value.connect.assert_called_once_with(('23.50.131.138', 443))


class Upstream(unittest.TestCase):
    def setUp(self):
        self.socket = self.enterContext(patch.object(steam, 'steam_socket'))
        self.tls = self.enterContext(patch.object(steam.ssl, 'create_default_context')).return_value
        self.link = self.enterContext(patch.object(steam, 'HTTPSConnection')).return_value
        self.reply = self.link.getresponse.return_value.__enter__.return_value
        self.reply.status = 200
        self.reply.getheader.return_value = '1'
        self.reply.headers.get_content_type.return_value = 'application/json'
        self.reply.length = None

    def test_one_https_get_no_redirects(self):
        self.reply.status = 302
        with self.assertRaises(steam.Problem) as failure:
            steam.fetch('/example', lambda: None)
        self.assertEqual(failure.exception.status, 502)
        self.socket.assert_called_once()
        self.link.request.assert_called_once()
        self.assertEqual(self.tls.wrap_socket.call_args.kwargs['server_hostname'], steam.STEAM)
        self.reply.read1.assert_not_called()

    def test_errors_are_not_reported_as_empty_results(self):
        self.reply.read1.side_effect = [b'{"response":bad}', b'']
        with self.assertRaises(steam.Problem):
            steam.fetch('/example', lambda: None)
        self.reply.status = 429
        with self.assertRaises(steam.Problem) as failure:
            steam.fetch('/example', lambda: None)
        self.assertEqual(failure.exception.status, 429)


class Launcher(unittest.TestCase):
    def test_launcher_prints_and_opens_lab(self):
        with patch('sys.argv', ['steam_local.py']), patch.object(steam, 'make_server') as make, \
                patch('builtins.print') as output, patch.object(threading, 'Thread') as thread:
            make.return_value.server_port = 8765
            steam.main()
            url = 'http://127.0.0.1:8765/lab.html'
            self.assertIn(url, output.call_args.args[0])
            thread.assert_called_once_with(target=steam.webbrowser.open, args=(url,), daemon=True)
            thread.return_value.start.assert_called_once()


class LocalServer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = steam.make_server()
        cls.thread = threading.Thread(target=cls.server.serve_forever, kwargs={'poll_interval': .02})
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.thread.join()
        cls.server.server_close()

    def request(self, path, headers=None, method='GET'):
        with closing(HTTPConnection('127.0.0.1', self.server.server_port, timeout=3)) as connection:
            connection.request(method, path, headers=headers or {})
            response = connection.getresponse()
            self.assertEqual(response.getheader('Cache-Control'), 'no-store')
            self.assertIsNone(response.getheader('Access-Control-Allow-Origin'))
            return response.status, response.read()

    def test_local_files_and_health(self):
        self.assertEqual(self.server.server_address[0], '127.0.0.1')
        status, body = self.request('/api/health')
        self.assertEqual((status, json.loads(body)), (200, {'ok': True}))
        self.assertEqual(self.request('/'), (200, (steam.DOCS / 'index.html').read_bytes()))
        for path in ('/index.html', '/case.html', '/workbench.html', '/social.png', '/UNICODE-NOTICE.txt'):
            self.assertEqual(self.request(path)[0], 200, path)
        for path in ('/steam_local.py', '/.git/config', '/docs/index.html', '/../README.md',
                     '/%2e%2e/LICENSE', '/data/counts.json', '/api/other'):
            self.assertEqual(self.request(path)[0], 404, path)

    def test_lab_route_is_distinct_from_the_case(self):
        # Test route selection even when the static pages are being rebuilt.
        with patch.object(steam.Path, 'is_file', return_value=True), \
                patch.object(steam.Path, 'read_bytes', lambda path: path.name.encode()):
            for path, target in [('/', b'index.html'), ('/index.html', b'index.html'),
                                 ('/case.html', b'case.html'), ('/lab.html', b'lab.html')]:
                self.assertEqual(self.request(path), (200, target))
            self.assertEqual(self.request('/lab.js')[0], 404)

    def test_origin_host_and_method(self):
        with patch.object(steam, 'fetch') as fetch:
            for headers in ({'Host': 'example.invalid'}, {'Origin': 'http://example.invalid'},
                            {'Sec-Fetch-Site': 'cross-site'}, {'Origin': 'null'}):
                self.assertEqual(self.request('/api/reviews?' + QUERY, headers)[0], 403)
            self.assertEqual(self.request('/api/reviews?' + QUERY, method='HEAD')[0], 405)
            self.assertEqual(self.request('/api/reviews?' + QUERY, method='POST')[0], 501)
            status, body = self.request('/api/reviews?appid=0')
            self.assertEqual(status, 400)
            self.assertEqual(set(json.loads(body)), {'error'})
            fetch.assert_not_called()

    def test_disconnect_interrupts_pending_response(self):
        started, stopped = threading.Event(), threading.Event()

        def pending(path, check):
            class Stream:
                def shutdown(self, how):
                    stopped.set()
            with steam.cancel_on_disconnect(Stream(), check):
                started.set()
                stopped.wait(2)
            return page([], 0)

        with patch.object(steam, 'fetch', side_effect=pending):
            with socket.create_connection(self.server.server_address, timeout=2) as client:
                request = (f'GET /api/reviews?{QUERY} HTTP/1.1\r\n'
                           f'Host: 127.0.0.1:{self.server.server_port}\r\n\r\n')
                client.sendall(request.encode('ascii'))
                self.assertTrue(started.wait(2))
            self.assertTrue(stopped.wait(1), 'blocked upstream read was not cancelled')
            self.assertTrue(self.server.collector.lock.acquire(timeout=1))
            self.server.collector.lock.release()

    def test_local_json_projection(self):
        with patch.object(steam, 'fetch', return_value=page([item(123)], 1)):
            origin = f'http://127.0.0.1:{self.server.server_port}'
            status, body = self.request('/api/reviews?' + QUERY, {'Origin': origin})
            self.assertEqual(status, 200)
            result = json.loads(body)
            self.assertTrue(result['complete'])
            self.assertEqual(set(result['rows'][0]), {'review', 'date', 'voted_up', 'hours', 'edited'})
            self.assertNotIn(b'private-account', body)


if __name__ == '__main__':
    unittest.main()
