'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const web = fs.existsSync(path.join(root, 'dist/index.html')) ? path.join(root, 'dist') : root;

for (const file of ['market', 'statistics', 'engine']) require(path.join(web, file + '.js'));
const { run, defaults, signals, simulate, decision, parseCSV } = Pairs;
const config = {
  a: 'HDFCBANK',
  b: 'ICICIBANK',
  from: MARKET.dates[0],
  to: MARKET.dates.at(-1),
  p: defaults,
};
const prices = (a, b) => [MARKET.series[a], MARKET.series[b]];
const base = run(MARKET, config);
function near(actual, expected, tol = 1e-10) {
  assert.ok(
    Math.abs(actual - expected) < tol,
    `${actual} differs from ${expected} by ${Math.abs(actual - expected)}`
  );
}
test('Every pair and training split agrees with the Python statsmodels reference', () => {
  const entries = Object.entries(MARKET.checks);
  assert.equal(entries.length, 12 * 11 * 8);
  for (const [key, d] of entries) {
    const [a, b, split] = key.split('/');
    const cut = Math.floor((MARKET.dates.length * Number(split)) / 100);
    const result = Statistics.diagnose(...prices(a, b).map((s) => s.slice(0, cut)));
    for (const [k, v] of Object.entries(d)) {
      if (v === null || k === 'rank') assert.equal(result[k], v, key + ' ' + k);
      else near(result[k], v, k === 'p' ? 1e-7 : 1e-8);
    }
  }
});
test('All 132 orderings complete at default settings and have valid ledger events', () => {
  for (const a of Object.keys(MARKET.series))
    for (const b of Object.keys(MARKET.series))
      if (a !== b) {
        const { test: out, train } = run(MARKET, { ...config, a, b });
        for (const s of [out, train]) {
          assert.ok(
            s.rows.every((r) => Number.isFinite(r.equity) && r.equity > 0 && r.dd <= 0 && r.wa + r.wb === 0)
          );
          assert.equal(s.rows.at(-1).side, 0);
          assert.equal(s.rows.filter((r) => r.action === 'Exit').length, s.trades.length);
          near(
            s.trades.reduce((v, t) => v * (1 + t.net), 1),
            1 + s.stats.total
          );
          for (const trade of s.trades) {
            assert.ok(trade.signal < trade.entry && trade.entry < trade.exit);
            assert.equal(s.rows[trade.index - 1].date, trade.signal);
          }
        }
      }
});
test('A rolling fit excludes the current close and is unaffected by later observations', () => {
  const dates = MARKET.dates.slice(0, 400);
  const [a, b] = prices(config.a, config.b).map((x) => x.slice(0, 400));
  const before = signals(dates, a, b, defaults);
  a[300] *= 1.08;
  b[302] *= 1.05;
  const after = signals(dates, a, b, defaults);
  assert.deepEqual(before.slice(0, 300), after.slice(0, 300));
  near(before[300].beta, after[300].beta);
  assert.notEqual(before[300].z, after[300].z);
  assert.equal(before[119].z, null);
  assert.ok(Number.isFinite(before[120].z));
});
test('Changing held-out prices cannot change formation tests or earlier fills', () => {
  const m = { dates: MARKET.dates, series: structuredClone(MARKET.series) };
  const ref = run(m, config);
  m.series[config.a][ref.cut + 60] *= 1.2;
  const changed = run(m, config);
  assert.deepEqual(ref.diagnostics, changed.diagnostics);
  assert.deepEqual(ref.train, changed.train);
  assert.deepEqual(ref.test.rows.slice(0, 60), changed.test.rows.slice(0, 60));
  assert.notEqual(ref.test.rows[60].z, changed.test.rows[60].z);
});
test('Next-close entry, spread direction, drifted turnover and final compounding', () => {
  const rows = [
    [-2.2, 100],
    [-1.2, 200],
    [0, 220],
    [0, 220],
    [0, 220],
  ].map(([z, a], i) => ({ z, a, b: 100, beta: 1, date: i }));
  const { rows: r, trades: t, stats } = simulate(rows, { ...defaults, cost: 10 });
  near(r[0].net, 0);
  near(r[1].net, -0.001);
  near(r[2].gross, 0.05);
  near(r[2].turnover, Math.abs(0.5 - 0.55 / 1.05) + Math.abs(-0.5 + 0.5 / 1.05));
  near(r[3].fee, 0.001);
  near(r[4].net, 0);
  assert.equal(t[0].entry, 1);
  assert.equal(t[0].exit, 3);
  near(stats.total, (1 - 0.001) * (1.05 - 0.00005) * (1 - 0.001) - 1);
  assert.equal(t[0].reason, 'Mean reversion');
});
test('Rolling-beta exposure is capped and nonpositive hedges close positions', () => {
  const obs = [2, 2, -1, 1, 1].map((beta, i) => ({ date: i, a: 100, b: 100, z: 2.3, beta }));
  const { rows: r, trades: t } = simulate(obs, { ...defaults, sizing: 'beta' });
  near(r[1].wa, -1 / 3);
  near(r[1].wb, 2 / 3);
  assert.equal(r[3].side, 0);
  assert.equal(t[0].reason, 'Invalid hedge');
});
test('One-sided stops, reversion across zero and no entry past a stop', () => {
  const rule = (s, z) => decision(s, { z, beta: 1 }, defaults);
  assert.deepEqual(rule(-1, 3.6), [0, 'Stop']);
  assert.deepEqual(rule(1, -3.5), [0, 'Stop']);
  assert.deepEqual(rule(-1, -2.5), [0, 'Mean reversion']);
  assert.deepEqual(rule(1, 0.6), [0, 'Mean reversion']);
  assert.equal(rule(0, 4)[0], 0);
  assert.equal(rule(0, -2)[0], 1);
  assert.equal(rule(0, 2)[0], -1);
});
test('Flat runs have undefined Sharpe and win rate, never a false win', () => {
  const empty = simulate(
    Array.from({ length: 30 }, (_, i) => ({ a: 10, b: 2, z: 0, beta: 1, date: i })),
    defaults
  );
  assert.equal(empty.stats.sharpe, null);
  assert.equal(empty.stats.win, null);
  assert.equal(empty.stats.total, 0);
});
test('Consecutive test blocks compound to the complete test return', () => {
  near(
    base.folds.reduce((v, x) => v * (1 + x.total), 1),
    base.test.stats.total + 1
  );
  assert.equal(
    base.folds.reduce((v, x) => v + x.count, 0),
    base.test.trades.length
  );
  assert.equal(
    base.folds.reduce((v, x) => v + x.sessions, 0),
    base.test.rows.length
  );
});
test('Invalid settings and degenerate price histories are rejected', () => {
  assert.throws(() => run(MARKET, { ...config, b: config.a }));
  assert.throws(() => run(MARKET, { ...config, p: { ...defaults, window: 160 } }));
  assert.throws(() => run(MARKET, { ...config, p: { ...defaults, entry: 0.4 } }));
  assert.throws(() => run(MARKET, { ...config, p: { ...defaults, cost: -5 } }));
  assert.throws(() => run(MARKET, { ...config, from: MARKET.dates.at(-40) }));
  assert.throws(() => Statistics.diagnose(MARKET.series.INFY, MARKET.series.INFY));
  assert.throws(() => Statistics.diagnose(Array(80).fill(1), Array(80).fill(2)));
});
test('Date slices use the dynamic calculation path and a fresh warm-up', () => {
  const result = run(MARKET, { ...config, from: MARKET.dates[300], to: MARKET.dates[900] });
  assert.equal(result.reference, false);
  assert.equal(result.cut, 420);
  assert.equal(result.test.rows[0].date, MARKET.dates[720]);
  assert.equal(result.train.rows[0].date, MARKET.dates[420]);
});
test('CSV sorts dates, enforces positive prices and rejects duplicates or executable headers', () => {
  const source = MARKET.dates
    .slice(0, 250)
    .map((d, i) => [d, MARKET.series.HDFCBANK[i], MARKET.series.ICICIBANK[i]].join(','));
  const text = 'Date,HDFCBANK,ICICIBANK\r\n' + source.slice().reverse().join('\r\n');
  const m = parseCSV(text);
  assert.deepEqual(m.dates, MARKET.dates.slice(0, 250));
  assert.equal(run(m, config).test.stats.sessions, 75);
  assert.throws(() => parseCSV(text + '\n' + source[0]));
  assert.throws(() => parseCSV(text.replace('HDFCBANK', '=SUM(A1)')));
  assert.throws(() => parseCSV(text.replace('ICICIBANK', 'HDFCBANK')));
  assert.throws(() => parseCSV(text.replace(source[0], '2024-02-30,1,2')));
  assert.throws(() => parseCSV(text.replace(source[0], '2024-02-29,0,2')));
  assert.throws(() => parseCSV(text.replace(source[0], '2024-02-29,,2')));
});
