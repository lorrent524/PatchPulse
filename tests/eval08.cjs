#!/usr/bin/env node
'use strict';
/*
 * One fixed, synthetic Chinese challenge set. No source reviews or network access.
 *   node tests/eval08.cjs --check-only    Verify fixture without loading the engine.
 *   node tests/eval08.cjs --self-test     Exercise scoring on small test doubles.
 *   node tests/eval08.cjs --errors        Run once, with paired diagnostics in JSON.
 *   node tests/eval08.cjs                 Run once, summary only.
 *
 * The unit is an event within a review. Predictions are matched one-to-one
 * against the multiset of (topic,status) labels. Evidence checks cover exact
 * source offsets, not semantic sufficiency. No threshold or human benchmark.
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

const FINGERPRINT = 'acca5b60ed79de43d28132733ab81ccb9aad0937b573b58c4037729962bdda76';
const TOPICS = [
  'localization', 'controller', 'stability', 'performance', 'save',
  'network', 'balance', 'ui', 'content', 'other'
];
const STATUSES = ['current', 'recurring', 'resolved', 'reported', 'unclear', 'request'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const nonempty = x => typeof x === 'string' && x.trim().length > 0;
const knownPair = x => isObject(x) && TOPICS.includes(x.topic) && STATUSES.includes(x.status);
const active = x => x.status === 'current' || x.status === 'recurring';
const key = x => x.topic + '/' + x.status;
const ratio = (x, n) => n ? Number((x / n).toFixed(6)) : null;
const rate = (count, total) => ({ count, total, rate: ratio(count, total) });
const histogram = (list, labels, field) =>
  Object.fromEntries(labels.map(k => [k, list.filter(x => x[field] === k).length]));

function loadFixture() {
  const file = fs.readFileSync(path.join(__dirname, 'holdout08.json'));
  assert.equal(sha256(file), FINGERPRINT, 'Challenge bytes changed. Check line endings and release version.');
  const samples = JSON.parse(file.toString('utf8'));
  assert.ok(Array.isArray(samples) && samples.length === 80);
  const seen = new Set();
  for (const [i, row] of samples.entries()) {
    assert.equal(row.id, 'S' + String(i + 1).padStart(2, '0'));
    assert.ok(nonempty(row.game) && nonempty(row.text) && !seen.has(row.text), row.id);
    seen.add(row.text);
    assert.ok(Array.isArray(row.expected) && row.expected.every(knownPair), row.id);
    // A resolved/active pair for a single topic would require a finer gold anchor.
    for (const expected of row.expected.filter(active)) {
      assert.ok(!row.expected.some(e => e.topic === expected.topic &&
        ['resolved', 'reported'].includes(e.status)), row.id);
    }
  }
  const expected = samples.flatMap(s => s.expected);
  const games = new Set(samples.map(s => s.game)).size;
  const byTopic = histogram(expected, TOPICS, 'topic');
  const byStatus = histogram(expected, STATUSES, 'status');
  assert.equal(games, 6);
  assert.equal(expected.length, 80);
  assert.ok(Object.values(byTopic).every(n => n > 0));
  assert.ok(Object.values(byStatus).every(n => n > 0));
  return {
    samples,
    info: {
      sha256: FINGERPRINT,
      kind: 'synthetic Chinese challenge, not a population sample',
      reviews: samples.length, games, events: expected.length,
      noEvent: samples.filter(s => !s.expected.length).length,
      multiEvent: samples.filter(s => s.expected.length > 1).length,
      byTopic, byStatus
    }
  };
}

function inspectEvent(raw, chars) {
  const e = isObject(raw) ? raw : {};
  const faults = [];
  if (!TOPICS.includes(e.topic)) faults.push('topic');
  if (!STATUSES.includes(e.status)) faults.push('status');
  if (!nonempty(e.issue)) faults.push('issue');
  if (!nonempty(e.reason)) faults.push('reason');
  // A missing trigger should be represented explicitly as null or an empty string.
  if (e.trigger !== null && typeof e.trigger !== 'string') faults.push('trigger');
  const range = Number.isSafeInteger(e.start) && Number.isSafeInteger(e.end) &&
    e.start >= 0 && e.end > e.start && e.end <= chars.length;
  const anchored = range && nonempty(e.quote) && e.quote === chars.slice(e.start, e.end).join('');
  if (!range) faults.push('codePointRange');
  else if (!anchored) faults.push('exactQuote');
  return {
    topic: TOPICS.includes(e.topic) ? e.topic : null,
    status: STATUSES.includes(e.status) ? e.status : null,
    start: Number.isSafeInteger(e.start) ? e.start : null,
    end: Number.isSafeInteger(e.end) ? e.end : null,
    quote: typeof e.quote === 'string' ? e.quote : null,
    anchored, faults
  };
}

function counts() {
  return { tp: 0, fp: 0, fn: 0 };
}

function metrics({ tp, fp, fn }) {
  return {
    tp, fp, fn, expected: tp + fn, predicted: tp + fp,
    precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn),
    f1: ratio(2 * tp, 2 * tp + fp + fn)
  };
}

function match(expected, actual, total, identify = key, eligible = () => true) {
  const missed = expected.slice();
  const extra = [];
  const found = [];
  for (const prediction of actual) {
    const pos = eligible(prediction)
      ? missed.findIndex(e => identify(e) === identify(prediction)) : -1;
    if (pos === -1) extra.push(prediction);
    else found.push(missed.splice(pos, 1)[0]);
  }
  total.tp += found.length;
  total.fp += extra.length;
  total.fn += missed.length;
  return { found, missed, extra };
}

function groupBreakdown(labels) {
  const groups = Object.fromEntries(labels.map(k => [k, counts()]));
  groups.invalid = counts();
  return groups;
}

function updateGroups(groups, field, result) {
  for (const [items, name] of [[result.found, 'tp'], [result.extra, 'fp'], [result.missed, 'fn']]) {
    for (const e of items) groups[e[field] || 'invalid'][name] += 1;
  }
}

function reportGroups(groups) {
  return Object.fromEntries(Object.entries(groups)
    .filter(([name, c]) => name !== 'invalid' || c.fp)
    .map(([name, c]) => [name, metrics(c)]));
}

function evaluate(samples, analyze, includeErrors) {
  const exact = counts(), anchored = counts(), currentOrRecurring = counts();
  const byTopic = groupBreakdown(TOPICS), byStatus = groupBreakdown(STATUSES);
  const errors = [];
  let exactRows = 0, anchoredRows = 0, brokenRows = 0, failedCalls = 0;
  let predictions = 0, validSpans = 0, wellFormed = 0;
  let resolved = 0, reopened = 0, onlyResolved = 0, onlyResolvedOpened = 0;
  let reported = 0, hearsayOpened = 0, neutral = 0, neutralFlagged = 0, neutralOpened = 0;
  for (const { id, game, text, expected } of samples) {
    // The engine gets the text only. Never pass the sample object or expected events.
    const chars = Array.from(text);
    let actual = [], failure;
    try {
      const events = analyze(text);
      if (Array.isArray(events)) actual = Array.from(events, e => inspectEvent(e, chars));
      else failure = 'analyze did not return an array';
    } catch (error) {
      failure = 'analyze threw ' + (error?.name || 'an exception');
    }
    const contractProblem = !!failure || actual.some(e => e.faults.length);
    if (failure) failedCalls++;
    if (contractProblem) brokenRows++;
    predictions += actual.length;
    validSpans += actual.filter(e => e.anchored).length;
    wellFormed += actual.filter(e => !e.faults.length).length;

    const paired = match(expected, actual, exact);
    const evidence = match(expected, actual, anchored, key, e => e.anchored);
    const open = actual.filter(active);
    match(expected.filter(active), open, currentOrRecurring, e => e.topic);
    updateGroups(byTopic, 'topic', paired);
    updateGroups(byStatus, 'status', paired);
    if (!failure && !paired.missed.length && !paired.extra.length) exactRows++;
    if (!failure && !evidence.missed.length && !evidence.extra.length) anchoredRows++;

    // One false opening per affected reference event, even with duplicate predictions.
    const sameTopicOpened = gold => open.some(e => e.topic === gold.topic);
    const fixed = expected.filter(e => e.status === 'resolved');
    const quotes = expected.filter(e => e.status === 'reported');
    resolved += fixed.length;
    reopened += fixed.filter(sameTopicOpened).length;
    reported += quotes.length;
    hearsayOpened += quotes.filter(sameTopicOpened).length;
    if (fixed.length && fixed.length === expected.length) {
      onlyResolved++;
      if (open.length) onlyResolvedOpened++;
    }
    if (!expected.length) {
      neutral++;
      if (actual.length) neutralFlagged++;
      if (open.length) neutralOpened++;
    }
    if (includeErrors && (contractProblem || paired.extra.length || paired.missed.length)) {
      errors.push({
        id, game, text, expected, actual, failure,
        missed: paired.missed.map(key), extra: paired.extra.map(key),
        anchoredMisses: evidence.missed.map(key)
      });
    }
  }
  return {
    topicStatus: metrics(exact),
    anchoredTopicStatus: metrics(anchored),
    currentOrRecurringByTopic: metrics(currentOrRecurring),
    byStatus: reportGroups(byStatus), byTopic: reportGroups(byTopic),
    exactReview: rate(exactRows, samples.length),
    anchoredExactReview: rate(anchoredRows, samples.length),
    falseOpen: {
      resolvedSameTopic: rate(reopened, resolved),
      resolvedOnlyReviewsAnyTopic: rate(onlyResolvedOpened, onlyResolved),
      reportedSameTopic: rate(hearsayOpened, reported),
      neutralReviews: rate(neutralOpened, neutral)
    },
    neutralReviewsWithAnyPrediction: rate(neutralFlagged, neutral),
    contract: {
      failedCalls, reviewsWithViolations: brokenRows,
      wellFormedEvents: rate(wellFormed, predictions),
      exactSourceSpans: rate(validSpans, predictions)
    },
    ...(includeErrors ? { errors } : {})
  };
}

function selfTest() {
  // Created solely to test arithmetic. Never run the real engine here.
  const label = (topic, status) => ({ topic, status });
  const a = label('ui', 'current'), b = label('save', 'resolved');
  const c = label('network', 'reported'), d = label('content', 'request');
  const sample = expected => ({ id: 'check', text: '🍵甲乙', expected });
  const event = x => ({ ...x, start: 1, end: 2, quote: '甲', trigger: '', issue: 'example', reason: 'test' });
  const run = (wanted, got) => evaluate([sample(wanted)], () => got, true);

  const full = run([a, b], [event(b), event(a)]);
  assert.equal(full.exactReview.rate, 1);
  assert.equal(full.anchoredTopicStatus.tp, 2);
  assert.equal(full.falseOpen.resolvedSameTopic.count, 0);
  assert.equal(full.errors.length, 0);
  const duplicate = run([a, b], [event(a), event(a)]);
  assert.deepEqual(duplicate.topicStatus, metrics({ tp: 1, fp: 1, fn: 1 }));
  assert.equal(duplicate.byStatus.current.fp, 1);
  assert.equal(duplicate.byStatus.resolved.fn, 1);
  assert.equal(duplicate.byTopic.ui.precision, 0.5);

  const wrongSpan = run([a], [{ ...event(a), start: 2, end: 3 }]);
  assert.equal(wrongSpan.topicStatus.tp, 1);
  assert.equal(wrongSpan.anchoredTopicStatus.tp, 0);
  assert.equal(wrongSpan.anchoredTopicStatus.fp, 1);
  assert.equal(wrongSpan.anchoredTopicStatus.fn, 1);
  assert.deepEqual(wrongSpan.errors[0].actual[0].faults, ['exactQuote']);
  assert.equal(run([a], [{ ...event(a), end: 4 }]).contract.exactSourceSpans.rate, 0);
  assert.equal(run([a], [{ ...event(a), quote: '' }]).contract.exactSourceSpans.rate, 0);
  const relapse = run([a], [event(label('ui', 'recurring'))]);
  assert.equal(relapse.topicStatus.tp, 0);
  assert.equal(relapse.currentOrRecurringByTopic.tp, 1);
  const badOpen = run([b], [event(label('save', 'recurring')), event(label('save', 'current'))]);
  assert.equal(badOpen.falseOpen.resolvedSameTopic.rate, 1);
  assert.equal(badOpen.falseOpen.resolvedOnlyReviewsAnyTopic.rate, 1);
  assert.equal(run([b], [event(a)]).falseOpen.resolvedSameTopic.count, 0);
  assert.equal(run([c], [event(label('network', 'current'))]).falseOpen.reportedSameTopic.rate, 1);
  assert.equal(run([], [event(d)]).falseOpen.neutralReviews.rate, 0);
  assert.equal(run([], [event(d)]).neutralReviewsWithAnyPrediction.rate, 1);
  assert.equal(run([a], []).topicStatus.precision, null);
  assert.equal(run([a], []).topicStatus.recall, 0);
  assert.equal(run([], []).exactReview.rate, 1);
  assert.equal(run([], null).exactReview.rate, 0);
  assert.equal(run([], [null]).topicStatus.fp, 1);
  assert.equal(evaluate([sample([a])], () => { throw Error('mock'); }, true).contract.failedCalls, 1);
  return 'PASS';
}

function main() {
  const flags = new Set(process.argv.slice(2));
  for (const flag of flags) assert.ok(
    ['--check-only', '--self-test', '--errors'].includes(flag), 'Unsupported flag ' + flag);
  const { samples, info } = loadFixture();
  const result = { fixture: info };
  if (flags.has('--self-test')) result.scoringSelfTest = selfTest();
  if (!flags.has('--check-only') && !flags.has('--self-test')) {
    const engine = path.join(__dirname, '..', 'src', 'events08.js');
    result.engineSha256 = sha256(fs.readFileSync(engine));
    const { analyze } = require(engine);
    assert.equal(typeof analyze, 'function', 'Expected analyze(text)');
    result.notes = [
      'Review-local, one-to-one topic/status matches. Fractions use the range 0 to 1. Null means zero denominator.',
      'Anchored scores require a nonempty verbatim quote at the exact Unicode code-point offsets [start,end).',
      'Current/recurring detection merges these statuses by topic only. Requests do not count as open faults.',
      'False opens divide affected reference events or reviews by all eligible events or reviews. Inspect recall alongside.',
      'Field and quote checks do not verify whether an issue or trigger is semantically supported.',
      'Engine errors count as missed labels. A failed call cannot earn an exact-review match.'
    ];
    Object.assign(result, evaluate(samples, analyze, flags.has('--errors')));
    if (result.contract.reviewsWithViolations) process.exitCode = 2;
  }
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

main();
