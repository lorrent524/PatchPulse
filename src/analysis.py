"""Reconstruct the published 51-day analysis from joint counts. No review text is read."""
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
import csv
import io
import json

ROOT = Path(__file__).resolve().parents[1]
DAYS = [(date(2025, 10, 1) + timedelta(days=i)).isoformat() for i in range(51)]
CUTS = (0, 15, 27, 37, 51)
CODES = '1234567G'
CRITICAL = frozenset('OR')
STATE = frozenset('ORQFNU')
EXPLICIT = frozenset('BVU')
HEAD = ['day','n','up','recommended_pct','screened','complaints','complaint_pct',
        'improved','uncertain','remaining']


def check(ok, label):
    if not ok:
        raise ValueError(label)


def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def positive_table(table):
    check(isinstance(table,dict) and all(type(n) is int and n > 0
                                      for n in table.values()), 'frequency table')
    return dict(sorted(table.items()))


def states(table):
    table = positive_table(table)
    flagged, uncertain = 0, 0
    for v,n in table.items():
        check(len(v)==2 and set(v)<=STATE, 'invalid paired states')
        if set(v)<=CRITICAL:
            flagged += n
        elif 'U' in v or set(v)&CRITICAL:
            uncertain += n
    total = sum(table.values())
    improved = table.get('FF',0)
    # "other" includes jointly improved reviews, but excludes
    # uncertain. "remaining" is the residual after complaints and improvements.
    return dict(cells=table, screened=total, complaints=flagged,
                improved=improved, uncertain=uncertain,
                other=total-flagged-uncertain, remaining=total-flagged-improved)


def topic(label):
    check(label and label[0] in STATE, 'bad state')
    codes = label[1:]
    check((label[0] in CRITICAL) == bool(codes), 'wrong state for topic')
    check(codes=='G' or (set(codes)<=set('1234567') and
                        codes==''.join(sorted(set(codes)))), 'bad topics')
    return set(codes)


def classify(table,expected):
    by_state,common,either = Counter(),Counter(),Counter()
    specific, different = 0,0
    for key,n in positive_table(table).items():
        a,b = key.split('_')
        x,y = topic(a),topic(b)
        by_state[a[0]+b[0]] += n
        for code in x&y:
            common[code] += n
        for code in x|y:
            either[code] += n
        if (x&y)-{'G'}:
            specific += n
        if x and y and not x&y:
            different += n
    check(by_state==expected['cells'], 'topic states vs daily outcomes')
    check(specific+different+common['G']==expected['complaints'], 'complaint partition')
    return dict(bothSpecific=specific, differentThemes=different,
                shared={k:common[k] for k in CODES}, either={k:either[k] for k in CODES})


def association(table):
    cells=positive_table(table)
    check(all(len(x)==2 and set(x)<=set('BVUIN') for x in cells), 'mention codes')
    return dict(cells=cells, assessed=sum(cells.values()),
                explicit=sum(n for x,n in cells.items() if set(x)<=EXPLICIT))


def combined(days):
    tally=sum((Counter(day['cells']) for day in days),Counter())
    return dict(n=sum(day['n'] for day in days), up=sum(day['up'] for day in days),
                **states(tally))


def check_votes(rec,up):
    check(type(up) is int and 0<=up<=min(rec['up'],rec['complaints']) and
          rec['complaints']-up<=rec['n']-rec['up'], 'complaint vote counts')


def analyze(aggregates):
    days = aggregates['days']
    check(sorted(days)==DAYS and sorted(aggregates['dailyStates'])==DAYS, '51-day calendar')
    daily = []
    for day in DAYS:
        n, up = days[day]
        row = dict(day=day, n=n, up=up, **states(aggregates['dailyStates'][day]))
        check(type(n) is int and type(up) is int and n>0 and
              0<=up<=n and 0<=row['screened']<=n, 'daily totals')
        daily.append(row)
    check(len(aggregates['complaints_up'])==len(aggregates['phaseTopics'])==4, 'four periods')
    phases=[]
    for j,(lo,hi) in enumerate(zip(CUTS,CUTS[1:])):
        summary=combined(daily[lo:hi])
        up=aggregates['complaints_up'][j]
        if j:
            check_votes(summary,up)
        else:
            check(up is None,'unavailable vote split')
        details=classify(aggregates['phaseTopics'][j],summary)
        phases.append(dict(start=DAYS[lo],end=DAYS[hi-1],**summary,complaints_up=up,**details))
    total=combined(daily)
    check([total[k] for k in ('n','up','screened','complaints')]==[10668,9412,837,583],
          'full counts')
    check(phases[-1]['complaints_up']==17,'post-patch vote cross-tab')
    surge=combined(daily[15:17])
    check_votes(surge,aggregates['surgeVotes'])
    current=association(aggregates['surgeMentions'])
    unedited=association(aggregates['surgeUnedited'])
    check(Counter(unedited['cells'])<=Counter(current['cells']), 'timing edit subset')
    check(surge['complaints']==current['assessed'], 'timing coverage')
    check([surge['n'],surge['complaints'],current['assessed'],current['explicit'],
           unedited['assessed'],unedited['explicit']]==[437,54,54,17,45,14],'spike selection')
    check([current['cells'].get(x) for x in ('BB','VV','UU')]==[3,10,4],
          'explicit mention categories')
    check(aggregates['surgeVotes']==35,'timing votes')
    surge.update(start=DAYS[15],end=DAYS[16],complaints_up=aggregates['surgeVotes'],
                 assessed=current['assessed'],explicit=current['explicit'],
                 unassessed=surge['complaints']-current['assessed'],
                 mentionCells=current['cells'],unedited=unedited)
    return dict(daily=daily, phases=phases, surge=surge, total=total)


def daily_csv(data):
    s=io.StringIO(newline='')
    writer=csv.DictWriter(s,fieldnames=HEAD,extrasaction='ignore')
    writer.writeheader()
    for r in data['daily']:
        writer.writerow(dict(r,recommended_pct=f"{r['up']*100/r['n']:.4f}",
                             complaint_pct=f"{r['complaints']*100/r['n']:.4f}"))
    return s.getvalue().encode('utf-8-sig')
