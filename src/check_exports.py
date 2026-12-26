"""Cross-check each of the 32 topic-period records and eight developer notes."""
import csv
import io
import re
from .analysis import check

TOPICS = set('1234567G')
HEADER = '阶段,全部评测,推荐,初筛,双读投诉,双读改善,存疑,类别,双方选择,至少一方选择,每千条'.split(',')
COLUMNS = ('n', 'up', 'screened', 'complaints', 'improved', 'uncertain')


def verify_csv(text, phases, labels):
    rows = list(csv.reader(io.StringIO(text), strict=True))
    check(len(phases) == 4 and len(rows) == 33 and rows[0] == HEADER, 'CSV header or row count')
    topic_keys = {label: key for key, label in labels.items()}
    check(len(topic_keys) == 8, 'ambiguous topic labels')
    periods = [row[0] for row in rows[1:5] if row]
    check(periods == ['10 月上半月 10.01–15','首轮改译公测 10.16–27','玩家译本公测 10.28–11.06','正式上线 11.07–20'], 'CSV period labels')
    seen = set()
    for pos in range(1, len(rows), 4):
        block = rows[pos:pos + 4]
        check(all(len(row) == len(HEADER) for row in block), f'CSV width near row {pos + 1}')
        key = topic_keys.get(block[0][7])
        check(key in TOPICS and key not in seen, f'CSV unknown or duplicate topic near row {pos + 1}')
        seen.add(key)
        for i, (row, phase) in enumerate(zip(block, phases, strict=True)):
            shared = phase['shared'][key]
            expected = [periods[i], *(str(phase[c]) for c in COLUMNS), labels[key],
                        str(shared), str(phase['either'][key]), f"{1000 * shared / phase['n']:.3f}"]
            check(row == expected, f'CSV row {pos + i + 1}, topic {key}, period {i + 1}')
    check(seen == TOPICS, 'CSV incomplete topic coverage')


def verify_md(text, briefs, phases):
    sections = re.split(r'^#{2,6}[ \t]+', text, flags=re.MULTILINE)[1:]
    notes = [part.partition('\n') for part in sections]
    check(len(briefs) == len({b['title'] for b in briefs.values()}) == 8, 'brief titles')
    for r in phases:
        line = f"| {r['complaints']} / {r['n']:,} | {100*r['complaints']/r['n']:.1f}% | {100*r['up']/r['n']:.1f}% | {r['improved']} |"
        check(text.count(line)==1, 'Markdown phase rates')
    for key, brief in briefs.items():
        matches = [body for heading, _, body in notes if brief['title'] in heading]
        check(len(matches) == 1, f'Markdown missing or duplicate heading for {key}')
        check('Reviews by period · '+' / '.join(str(r['shared'][key]) for r in phases) in matches[0], 'Markdown topic counts')
        check(brief['check'] in matches[0], f'Markdown missing check for {key}')


