/* Research engine. Pure functions work in browsers and Node with no network. */
(function (root) {
  'use strict';
  const defaults = Object.freeze({
    hedge: 120,
    window: 30,
    entry: 2,
    exit: 0.5,
    stop: 3.5,
    cost: 5,
    train: 70,
    sizing: 'equal',
  });
  const limits = {
    hedge: [20, 504, 1],
    window: [5, 252, 1],
    entry: [0.1, 5, 0.1],
    exit: [0, 4.9, 0.1],
    stop: [0.2, 10, 0.1],
    cost: [0, 200, 0.5],
    train: [50, 85, 5],
  };
  function validate(p, length) {
    for (const [key, [lo, hi, step]] of Object.entries(limits)) {
      const x = p[key];
      if (!Number.isFinite(x) || x < lo || x > hi || Math.abs(x / step - Math.round(x / step)) > 1e-7)
        throw Error(
          'Check the ' + key + ' setting. Use ' + lo + ' to ' + hi + ' in steps of ' + step + '.'
        );
    }
    if (!['equal', 'beta'].includes(p.sizing)) throw Error('Choose a position sizing rule.');
    if (p.window > p.hedge) throw Error('Z-score window must fit inside the hedge window.');
    if (!(p.exit < p.entry && p.entry < p.stop)) throw Error('Keep exit below entry and stop above entry.');
    const cut = Math.floor((length * p.train) / 100);
    if (cut < p.hedge + 30 || length - cut < 30)
      throw Error(
        'Leave at least 30 sessions in each sample after warm-up. Extend the dates or shorten the hedge window.'
      );
    return cut;
  }

  // Fit on the previous H sessions, excluding t. The same fit is applied to
  // all Z trailing observations to keep residuals on a common basis.
  function signals(dates, a, b, p) {
    const x = b.map(Math.log),
      y = a.map(Math.log);
    return dates.map((date, t) => {
      const row = { date, a: a[t], b: b[t], beta: null, spread: null, z: null };
      if (t < p.hedge) return row;
      let mx = 0,
        my = 0,
        xx = 0,
        xy = 0;
      for (let i = t - p.hedge, j = 1; i < t; i++, j++) {
        const dx = x[i] - mx;
        mx += dx / j;
        my += (y[i] - my) / j;
        xx += dx * (x[i] - mx);
        xy += dx * (y[i] - my);
      }
      if (xx <= 1e-15) return row;
      const beta = xy / xx,
        r = (i) => y[i] - my - beta * (x[i] - mx);
      let m = 0,
        ss = 0;
      for (let i = t - p.window, j = 1; i < t; i++, j++) {
        const v = r(i),
          d = v - m;
        m += d / j;
        ss += d * (v - m);
      }
      const sd = Math.sqrt(ss / (p.window - 1)),
        spread = r(t);
      return { ...row, beta, spread, z: sd > 1e-10 ? (spread - m) / sd : null };
    });
  }

  function decision(side, row, p) {
    const { z, beta } = row;
    if (z === null || (p.sizing === 'beta' && !(beta > 0))) return [0, 'Invalid hedge'];
    if (side === 0) {
      if (Math.abs(z) >= p.entry && Math.abs(z) < p.stop) return [z > 0 ? -1 : 1, 'Entry'];
      return [0, ''];
    }
    if (side * z <= -p.stop) return [0, 'Stop'];
    if (side * z >= -p.exit) return [0, 'Mean reversion'];
    return [side, ''];
  }

  function summarize(rows, trades) {
    const n = rows.length,
      mean = rows.reduce((a, r) => a + r.net, 0) / n;
    const vol = Math.sqrt(rows.reduce((a, r) => a + (r.net - mean) ** 2, 0) / (n - 1));
    const wins = trades.filter((t) => t.net > 0).length;
    return {
      sharpe: vol > 1e-14 ? (mean / vol) * Math.sqrt(252) : null,
      total: rows.at(-1).equity - 1,
      drawdown: rows.reduce((m, r) => Math.min(m, r.dd), 0),
      win: trades.length ? wins / trades.length : null,
      count: trades.length,
      wins,
      sessions: n,
      exposure: rows.filter((r) => r.side !== 0).length / n,
      turnover: rows.reduce((s, r) => s + r.turnover, 0),
      cost: rows.reduce((s, r) => s + r.fee, 0),
    };
  }

  function simulate(series, p) {
    let side = 0,
      wa = 0,
      wb = 0,
      equity = 1,
      peak = 1,
      trade = null;
    const trades = [],
      rows = [];
    for (let i = 0; i < series.length; i++) {
      const today = series[i],
        prev = series[i - 1];
      // Existing holdings earn today's return. Only yesterday's signal can
      // change today's closing position. Liquidate at the segment boundary.
      const ra = i ? today.a / prev.a - 1 : 0,
        rb = i ? today.b / prev.b - 1 : 0;
      const gross = wa * ra + wb * rb;
      if (1 + gross <= 0) throw Error('Capital exhausted. Check the prices and sizing.');
      const [next, reason] =
        i === 0 ? [0, ''] : i === series.length - 1 ? [0, 'Period end'] : decision(side, prev, p);
      const ratio = next && p.sizing === 'beta' ? prev.beta : 1;
      const targetA = next / (1 + ratio),
        targetB = -targetA * ratio;
      const turnover =
        Math.abs(targetA - (wa * (1 + ra)) / (1 + gross)) +
        Math.abs(targetB - (wb * (1 + rb)) / (1 + gross));
      const fee = ((1 + gross) * turnover * p.cost) / 10000;
      const net = gross - fee;
      if (net <= -1) throw Error('Capital exhausted after fees. Check the prices and costs.');
      const before = equity;
      equity *= 1 + net;
      peak = Math.max(equity, peak);
      let action = '';
      if (next !== side) {
        if (next) {
          trade = {
            side: next,
            signal: prev.date,
            entry: today.date,
            entryZ: prev.z,
            base: before,
            index: i,
          };
          action = next > 0 ? 'Long' : 'Short';
        } else {
          trades.push({
            ...trade,
            exit: today.date,
            exitZ: reason === 'Period end' ? null : prev.z,
            net: equity / trade.base - 1,
            days: i - trade.index,
            reason,
          });
          trade = null;
          action = 'Exit';
        }
        if (reason !== 'Period end') rows[i - 1].signal = action;
      }
      side = next;
      wa = targetA;
      wb = targetB;
      rows.push({
        ...today,
        side,
        wa,
        wb,
        action,
        signal: '',
        turnover,
        gross,
        fee,
        net,
        equity,
        dd: equity / peak - 1,
      });
    }
    return { rows, trades, stats: summarize(rows, trades) };
  }

  function run(market, config) {
    const { a, b, from, to, p } = config;
    if (a === b || !Object.hasOwn(market.series, a) || !Object.hasOwn(market.series, b))
      throw Error('Choose two different stocks.');
    const start = market.dates.findIndex((d) => d >= from),
      last = market.dates.findLastIndex((d) => d <= to);
    if (start < 0 || last < start) throw Error('Select a date range within the available prices.');
    const dates = market.dates.slice(start, last + 1);
    const x = market.series[a].slice(start, last + 1),
      y = market.series[b].slice(start, last + 1);
    const cut = validate(p, dates.length);
    const ref =
      start === 0 && last === market.dates.length - 1 && market.checks?.[a + '/' + b + '/' + p.train];
    const diagnostics = ref || root.Statistics.diagnose(x.slice(0, cut), y.slice(0, cut));
    const all = signals(dates, x, y, p);
    if (all.slice(cut).every((r) => r.z === null)) throw Error('The test spread has no usable variation.');
    const train = simulate(all.slice(p.hedge, cut), p);
    const test = simulate(all.slice(cut), p);
    const folds = Array.from({ length: 3 }, (_, i) => {
      const sub = test.rows.slice(
        Math.floor((i * test.rows.length) / 3),
        Math.floor(((i + 1) * test.rows.length) / 3)
      );
      let equity = 1,
        peak = 1;
      const adjusted = sub.map((r) => {
        equity *= 1 + r.net;
        peak = Math.max(peak, equity);
        return { ...r, equity, dd: equity / peak - 1 };
      });
      const trades = test.trades.filter((t) => t.exit >= sub[0].date && t.exit <= sub.at(-1).date);
      return { from: sub[0].date, to: sub.at(-1).date, ...summarize(adjusted, trades) };
    });
    return { train, test, diagnostics, folds, cut, dates, reference: !!ref };
  }

  function parseCSV(text) {
    const lines = text
      .replace(/^\uFEFF/, '')
      .trim()
      .split(/\r\n|\n|\r/)
      .filter((l) => l.trim());
    const fields = (l) =>
      l.split(',').map((f) =>
        f
          .trim()
          .replace(/^"([^"]*)"$/, '$1')
          .trim()
      );
    if (!lines.length) throw Error('The CSV is empty.');
    const header = fields(lines.shift()),
      [name, a, b] = header;
    if (
      header.length !== 3 ||
      name.toLowerCase() !== 'date' ||
      a === b ||
      ![a, b].every((t) => /^[a-z0-9][a-z0-9._&-]{0,19}$/i.test(t)) ||
      a.toLowerCase() === b.toLowerCase()
    )
      throw Error('Use Date followed by two different ticker names, such as Date,HDFCBANK,ICICIBANK.');
    if (lines.length < 200 || lines.length > 15000)
      throw Error('Include 200 to 15,000 aligned daily prices.');
    const seen = new Set();
    const rows = lines
      .map((l, i) => {
        const row = fields(l),
          [d, x, y] = row;
        if (
          row.length !== 3 ||
          !/^\d{4}-\d\d-\d\d$/.test(d) ||
          !Number.isFinite(Date.parse(d)) ||
          new Date(d).toISOString().slice(0, 10) !== d
        )
          throw Error('Check the date or column count at row ' + (i + 2) + '. Use YYYY-MM-DD.');
        if (seen.has(d)) throw Error('Duplicate session on ' + d + '.');
        seen.add(d);
        if (
          ![x, y].every(
            (v) => /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v) && +v > 0 && Number.isFinite(+v)
          )
        )
          throw Error('Supply two positive numeric prices on ' + d + '.');
        return [d, +x, +y];
      })
      .sort((r, s) => r[0].localeCompare(s[0]));
    return {
      symbols: [a, b],
      dates: rows.map((r) => r[0]),
      series: { [a]: rows.map((r) => r[1]), [b]: rows.map((r) => r[2]) },
    };
  }
  root.Pairs = { defaults, limits, run, parseCSV, simulate, signals, decision, validate, summarize };
})(globalThis);
