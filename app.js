/* Pairwise · workspace controls and reporting */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const iconPaths = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
    bookmark: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5v17L12 17l-7 4.5z"/>',
    book: '<path d="M12 6a12 12 0 0 0-10-1v14c4-1.5 7-1 10 1 3-2 6-2.5 10-1V5a12 12 0 0 0-10 1v14"/>',
    upload: '<path d="M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4M12 15V3m-5 5 5-5 5 5"/>',
    download: '<path d="M3 16v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3M12 3v12m-5-5 5 5 5-5"/>',
    moon: '<path d="M20.9 14A9 9 0 0 1 10 3.1 9 9 0 1 0 20.9 14Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
    swap: '<path d="M3 8h17l-4-4m5 12H4l4 4"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M7.5 2.5v4m9-4v4M3 10h18"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
    collapse: '<path d="M8 3v5H3m13-5v5h5M3 16h5v5m13-5h-5v5"/>',
    tune: '<path d="M3 6h4m4 0h10M3 12h11m4 0h3M3 18h3m4 0h11"/><circle cx="9" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
    reset: '<path d="M3.5 4v6h6M4 10a8 8 0 1 1 .5 6"/>',
    play: '<path d="M5.5 4.5a1.3 1.3 0 0 1 2-1L20 11a1.2 1.2 0 0 1 0 2L7.5 20.5a1.3 1.3 0 0 1-2-1z" fill="currentColor" stroke="none"/>',
    info: '<circle cx="12" cy="12" r="9.2"/><path d="M12 11v5.2M12 7.6v.1" stroke-width="2.1"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 14q0 1 1 1h10q1 0 1-1l1-14M10 10v7m4-7v7"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 10v10"/>',
    file: '<path d="M5 3h9l5 5v13H5zM14 3v5h5M9 12h6m-6 4h6"/>',
  };
  const icon = (k) =>
    `<svg class="ico ${k}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${iconPaths[k]}</svg>`;
  document.querySelectorAll('[data-i]').forEach((i) => (i.innerHTML = icon(i.dataset.i)));
  const companies = {
    HDFCBANK: 'HDFC Bank',
    ICICIBANK: 'ICICI Bank',
    AXISBANK: 'Axis Bank',
    KOTAKBANK: 'Kotak Bank',
    SBIN: 'State Bank of India',
    BANKBARODA: 'Bank of Baroda',
    INFY: 'Infosys',
    TCS: 'TCS',
    HCLTECH: 'HCLTech',
    WIPRO: 'Wipro',
    SUNPHARMA: 'Sun Pharma',
    DRREDDY: 'Dr. Reddy’s',
  };
  const tips = {
    total:
      'Compounded return after trading costs. The line tracks cumulative net performance over the selected sample.',
    sharpe:
      'Annualized mean daily net return divided by its sample volatility, using 252 sessions and a zero cash rate. The line shows the expanding estimate.',
    drawdown: 'Worst percentage loss from a previous equity peak. The line shows each session’s drawdown.',
    win: 'Profitable closed trades divided by all closed trades, including costs. The line tracks cumulative win rate.',
    hedge:
      'Trading sessions used to fit the rolling log-price regression before each signal. Use 20 to 504.',
    window:
      'Recent sessions used to standardize the spread, excluding today. This must fit inside the hedge window.',
    entry:
      'Open when the absolute z-score reaches this level but stays below the stop. A negative value signals a long spread.',
    exit: 'Close on reversion through the inner threshold. A long exits at or above −exit, a short at or below +exit.',
    stop: 'Close after an adverse move reaches this many standard deviations. Execution occurs at the next close.',
    cost: 'One-way cost per rupee traded on both legs, including rebalancing. One basis point is 0.01%.',
    sizing:
      'Equal value targets 50% long and 50% short. Rolling beta weights the second leg by the positive hedge ratio. Gross target is 100% in either case.',
    split:
      'Fit diagnostics on the first portion. Start a fresh backtest on the remaining sessions with earlier prices available for rolling fits.',
    half: 'Sessions for a fitted deviation to halve, using the training residual’s AR(1) coefficient. Interpret cautiously if tests fail.',
    beta: 'Slope of log A on log B estimated using the previous hedge window. It sets the spread even under equal-value sizing.',
    z: 'Current log-price residual measured in recent standard deviations from its trailing mean.',
    spread:
      'Residual from the rolling log-price regression. The sign is relative to the fitted relationship.',
    stats: 'Formation-sample tests are diagnostics. The simulator runs even if one or both tests fail.',
    stability:
      'The last three rows split the held-out path into consecutive blocks. Positions carry through block boundaries. A trade counts when it closes.',
  };
  const info = (k) =>
    `<button type="button" class="help" data-tip="${k}" aria-label="${tips[k]}">${icon('info')}</button>`;
  const escape = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const date = (d) =>
    new Date(d).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  const period = (a, b) => date(a) + ' – ' + date(b);
  const fmt = (n, d = 2) => (Number.isFinite(n) ? n.toFixed(d).replace('-', '−') : '—');
  const pct = (n, d = 2, sign = false) =>
    Number.isFinite(n) ? (sign && n > 0 ? '+' : '') + fmt(100 * n, d) + '%' : '—';
  const color = (n) => (n < 0 ? 'negative' : n > 0 ? 'positive' : '');
  const logo = (t, market) =>
    market === MARKET && t !== 'DRREDDY'
      ? `<span class="logo"><img alt="" src="marks/${t}.webp"></span>`
      : `<span class="logo letter">${escape(t.slice(0, 2).toUpperCase())}</span>`;
  const title = (key, market) => (market === MARKET ? companies[key] : key);
  const form = $('strategy'),
    dialog = $('dialog');
  let timer;
  function toast(message) {
    $('toast').textContent = message;
    $('toast').hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => ($('toast').hidden = true), 3200);
  }
  function modal(heading, body, wide = false) {
    $('dialogInner').innerHTML = `<div class="cardhead"><h2 id="modalTitle">${heading}</h2>
      <button id="closeModal" class="square" aria-label="Close">${icon('close')}</button></div>
      <div class="modalBody">${body}<p role="alert" id="modalError" class="error" hidden></p></div>`;
    dialog.classList.toggle('wide', wide);
    $('closeModal').onclick = () => dialog.close();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  function fail(error) {
    const box = $(dialog.open ? 'modalError' : 'formError');
    box.textContent = error.message || String(error);
    box.hidden = false;
    if (!dialog.open) box.scrollIntoView({ block: 'nearest' });
  }
  function showTip(el) {
    const hint = $('hint');
    hint.textContent = tips[el.dataset.tip];
    hint.hidden = false;
    const r = el.getBoundingClientRect();
    hint.style.left =
      Math.min(innerWidth - hint.offsetWidth - 10, Math.max(10, r.left - hint.offsetWidth / 2 + 7)) + 'px';
    hint.style.top = (r.top > hint.offsetHeight + 18 ? r.top - hint.offsetHeight - 9 : r.bottom + 9) + 'px';
  }
  for (const event of ['pointerover', 'focusin', 'click'])
    document.addEventListener(event, (e) => {
      const btn = e.target.closest('[data-tip]');
      if (btn) showTip(btn);
      else if (event === 'click') $('hint').hidden = true;
    });
  for (const event of ['pointerout', 'focusout'])
    document.addEventListener(event, (e) => {
      if (e.target.closest('[data-tip]')) $('hint').hidden = true;
    });
  window.addEventListener('scroll', () => ($('hint').hidden = true));
  function theme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('theme').innerHTML = icon(dark ? 'sun' : 'moon');
    $('theme').setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  }
  try {
    theme(localStorage.getItem('pairwise:theme') === 'dark');
  } catch {}
  $('theme').onclick = () => {
    theme(document.documentElement.dataset.theme !== 'dark');
    try {
      localStorage.setItem('pairwise:theme', document.documentElement.dataset.theme);
    } catch {}
  };

  let market = MARKET,
    cfg,
    result,
    sample = 'test',
    kind = 'z',
    range = '1Y',
    page = 0,
    dirty = false;
  const fresh = (m, a, b) => ({ a, b, from: m.dates[0], to: m.dates.at(-1), p: { ...Pairs.defaults } });
  function field(key, text, unit, prefix = '') {
    const [min, max, step] = Pairs.limits[key];
    return `<div class="row"><label for="${key}">${text} ${info(key)}</label>
      <div class="control">${prefix}<input autocomplete="off" id="${key}" name="${key}" type="number" min="${min}" max="${max}" step="${step}" required><span>${unit}</span></div></div>`;
  }
  $('lookbacks').innerHTML =
    field('hedge', 'Hedge window', 'days') + field('window', 'Z-score window', 'days');
  $('rules').innerHTML =
    field('entry', 'Entry threshold', 'σ', '±') +
    field('exit', 'Exit threshold', 'σ', '±') +
    field('stop', 'Stop loss', 'σ', '±');
  $('sizing').insertAdjacentHTML('beforeend', field('cost', 'Trading cost', 'bps'));
  form.querySelectorAll('.control').forEach((el) => (el.onclick = () => el.querySelector('input').focus()));
  function params() {
    const p = {};
    for (const [k, v] of new FormData(form)) p[k] = k === 'sizing' ? v : v.trim() === '' ? NaN : Number(v);
    return p;
  }
  function draft() {
    const p = params();
    const pctTrain = p.train;
    $('trainValue').textContent = pctTrain + '% / ' + (100 - pctTrain) + '%';
    $('train').style.setProperty('--range', (100 * (pctTrain - 50)) / 35 + '%');
    dirty = Object.keys(p).some((k) => p[k] !== cfg.p[k]);
    $('formError').hidden = true;
    $('run').querySelector('span').textContent = dirty ? 'Run updated backtest' : 'Run backtest';
  }
  function populate() {
    for (const [k, v] of Object.entries(cfg.p))
      form.elements.namedItem(k).value = ['entry', 'exit', 'stop'].includes(k) ? v.toFixed(1) : v;
    draft();
  }
  form.addEventListener('input', draft);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (run({ ...cfg, p: params() })) {
      toast('Backtest complete · ' + result.test.stats.count + ' out-of-sample trades');
      if (innerWidth < 931) $('metrics').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };
  $('reset').onclick = () => {
    const config = fresh(market, cfg.a, cfg.b);
    if (result.dates.length >= 215) {
      config.from = cfg.from;
      config.to = cfg.to;
    }
    if (market.dates.length < 215) config.p.hedge = 90;
    if (run(config)) toast('Default settings restored');
  };
  function run(candidate, nextMarket = market) {
    let calc;
    try {
      calc = Pairs.run(nextMarket, candidate);
    } catch (e) {
      fail(e);
      return false;
    }
    result = calc;
    market = nextMarket;
    cfg = { ...candidate, from: calc.dates[0], to: calc.dates.at(-1) };
    page = 0;
    populate();
    render();
    if (dialog.open) dialog.close();
    return true;
  }
  function render() {
    for (const [key, id] of [
      ['a', 'legA'],
      ['b', 'legB'],
    ]) {
      const t = cfg[key];
      $(id).innerHTML =
        logo(t, market) +
        `<div><div class="name"><span>${escape(title(t, market))}</span>${icon('down')}</div>
        <small>${escape(t)} · ${market === MARKET ? 'NSE' : 'CSV'}</small></div>`;
      $(id).setAttribute('aria-label', 'Choose stock ' + key.toUpperCase() + ', ' + t);
    }
    $('dates').querySelector('span').textContent = period(cfg.from, cfg.to);
    $('sourceNote').hidden = market === MARKET;
    $('sourceNote').innerHTML =
      `<span>Imported prices · ${result.dates.length} sessions</span><button class="textbtn" id="restore">Return to NSE data</button>`;
    $('restore').onclick = () => run(fresh(MARKET, 'HDFCBANK', 'ICICIBANK'), MARKET);
    $('provenance').textContent =
      market === MARKET
        ? 'Yahoo Finance · NSE adjusted closes · ' +
          result.dates.length.toLocaleString('en-IN') +
          ' sessions'
        : 'Local CSV · ' + result.dates.length.toLocaleString('en-IN') + ' sessions';
    renderMetrics();
    plot();
    diagnostics();
    stability();
    ledger();
  }
  function renderMetrics() {
    const s = result[sample],
      series = Charts.metricSeries(s);
    const { total, sharpe, drawdown, win } = s.stats;
    const cell = (k, label, v, style, c) => `<div class="metric">
      <div class="metricTitle">${label} ${info(k)}</div>
      <div class="metricValue"><strong class="${style}">${v}</strong>${Charts.spark(series[k], c, k)}</div></div>`;
    $('metrics').innerHTML =
      cell(
        'total',
        'Net return',
        pct(total, 2, true),
        color(total),
        total < 0 ? 'var(--short)' : 'var(--long)'
      ) +
      cell('sharpe', 'Sharpe ratio', fmt(sharpe), '', 'var(--blue)') +
      cell('drawdown', 'Max drawdown', pct(drawdown), drawdown < 0 ? 'negative' : '', 'var(--short)') +
      cell('win', 'Win rate', pct(win, 1), '', 'var(--long)');
    $('metrics').setAttribute('aria-label', scope() + ' performance');
  }
  function scope() {
    return sample === 'test' ? 'Out-of-sample' : 'In-sample';
  }
  $('smallView').innerHTML = Object.entries(Charts.names)
    .map(([value, text]) => '<option value="' + value + '">' + text + '</option>')
    .join('');
  $('smallView').onchange = (e) => {
    kind = e.target.value;
    plot();
  };
  function plot() {
    $('smallView').value = kind;
    $('views').innerHTML = Object.entries(Charts.names)
      .map(
        ([k, name]) =>
          `<button data-view="${k}" aria-pressed="${k === kind}" class="${k === kind ? 'active' : ''}">${name}</button>`
      )
      .join('');
    $('ranges').innerHTML = ['1M', '3M', '6M', '1Y', 'All']
      .map(
        (v) =>
          `<button data-range="${v}" aria-pressed="${range === v}" class="${range === v ? 'active' : ''}">${v}</button>`
      )
      .join('');
    $('sample').value = sample;
    Charts.setData({ kind, cfg, rows: result[sample].rows, range });
  }
  $('views').onclick = (e) => {
    if (e.target.dataset.view) {
      kind = e.target.dataset.view;
      plot();
      $('views').querySelector('.active').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };
  $('ranges').onclick = (e) => {
    if (e.target.dataset.range) {
      range = e.target.dataset.range;
      plot();
    }
  };
  $('sample').onchange = (e) => {
    sample = e.target.value;
    page = 0;
    render();
  };
  function expand() {
    const big = $('chartCard').classList.toggle('big');
    $('expand').innerHTML = icon(big ? 'collapse' : 'expand');
    $('expand').title = big ? 'Collapse chart' : 'Expand chart';
    $('expand').setAttribute('aria-label', $('expand').title);
  }
  $('expand').onclick = expand;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $('hint').hidden = true;
      if ($('chartCard').classList.contains('big')) expand();
    }
  });

  function diagnostics() {
    const d = result.diagnostics,
      pass = d.p < 0.05,
      rankOne = d.rank === 1;
    const label =
      pass && rankOne ? 'Both tests passed' : pass || rankOne ? 'Mixed evidence' : 'Weak evidence';
    const status = pass && rankOne ? 'good' : 'amber';
    const trainEnd = result.dates[result.cut - 1];
    $('tests').innerHTML = `<div class="cardhead"><h2>Cointegration tests ${info('stats')}</h2>
      <span class="badge ${status}">${icon(status === 'good' ? 'check' : 'info')}${label}</span></div>
      <div class="tablewrap"><table><thead><tr><th>Test</th><th>Statistic</th><th>5% critical</th><th>Result</th></tr></thead>
      <tbody><tr><td>Engle–Granger</td><td>${fmt(d.stat, 3)}</td><td>${fmt(d.cv, 3)}</td><td>p ${d.p < 0.0001 ? '&lt; 0.0001' : '= ' + fmt(d.p, 4)}</td></tr>
      <tr><td>Johansen trace</td><td>${fmt(d.trace, 3)}</td><td>${fmt(d.critical, 3)}</td><td>Rank ${d.rank}</td></tr></tbody></table></div>
      <p class="note">Training data through ${date(trainEnd)} · ${result.cut} sessions. ${pass && rankOne ? 'Both tests support one cointegrating relationship.' : pass || rankOne ? 'The tests disagree about a single cointegrating relationship.' : 'Neither test supports a single cointegrating relationship.'} ${!pass || !rankOne ? 'Treat the backtest as exploratory.' : ''}</p>`;
    const last = result[sample].rows.at(-1);
    const detail = (key, name, val) =>
      `<div class="row"><span class="lab">${name} ${info(key)}</span><strong>${val}</strong></div>`;
    $('details').innerHTML =
      `<div class="cardhead"><h2>Spread statistics</h2><span class="sub">${date(last.date)}</span></div>
      <div class="detailRows">${detail('z', 'Z-score', fmt(last.z))}${detail('beta', 'Hedge ratio', fmt(last.beta, 4))}
      ${detail('half', 'Half-life', d.half == null ? 'Undefined' : fmt(d.half, 1) + ' days')}
      ${detail('spread', 'Log spread', fmt(last.spread, 4))}</div>`;
  }
  function stability() {
    const { train, test, folds } = result;
    const n = folds.filter((f) => f.total > 0).length;
    const tr = (
      label,
      a,
      b,
      s,
      highlight = false
    ) => `<tr class="${highlight ? 'splitRow' : ''}"><td>${label}</td><td>${period(a, b)}</td>
      <td>${s.sessions}</td><td>${s.count}</td><td class="${color(s.total)}">${pct(s.total, 2, true)}</td><td>${fmt(s.sharpe)}</td><td>${pct(s.drawdown)}</td></tr>`;
    $('stability').innerHTML = `<div class="cardhead"><h2>Out-of-sample stability ${info('stability')}</h2>
      <span class="sub">${n} of 3 test periods profitable</span></div>
      <div class="tablewrap"><table><thead><tr><th>Sample</th><th>Period</th><th>Sessions</th><th>Trades</th><th>Net return</th><th>Sharpe</th><th>Max drawdown</th></tr></thead>
      <tbody>${tr('In-sample', train.rows[0].date, train.rows.at(-1).date, train.stats)}
      ${tr('Out-of-sample', test.rows[0].date, test.rows.at(-1).date, test.stats, true)}
      ${folds.map((f, i) => tr('Test block ' + (i + 1), f.from, f.to, f)).join('')}</tbody></table></div>
      <p class="note">The first ${cfg.p.hedge} sessions warm up the model. Each sample starts flat. The test blocks show consecutive parts of the same run.</p>`;
  }
  function ledger() {
    const s = result[sample],
      count = s.trades.length,
      size = 8,
      pages = Math.ceil(count / size);
    const rows = s.trades
      .slice()
      .reverse()
      .slice(page * size, page * size + size);
    $('ledger').innerHTML =
      `<div class="cardhead"><h2>Trade log <span class="badge">${count}</span></h2><span class="sub">${scope()}</span>
      <button id="tradesCSV" class="btn" ${count ? '' : 'disabled'}>${icon('download')} Trades CSV</button></div>` +
      (!count
        ? '<p class="empty">No trades met these rules. Try a longer sample or a different entry threshold.</p>'
        : `<div class="tablewrap"><table><thead><tr><th>Side</th><th>Signal</th><th>Entry fill</th><th>Exit fill</th><th>Entry z</th><th>Sessions</th><th>Exit reason</th><th>Net return</th></tr></thead>
      <tbody>${rows
        .map(
          (
            t
          ) => `<tr><td>${t.side > 0 ? 'Long' : 'Short'} spread</td><td>${date(t.signal)}</td><td>${date(t.entry)}</td><td>${date(t.exit)}</td>
      <td>${fmt(t.entryZ)}</td><td>${t.days}</td><td>${t.reason}</td><td class="${color(t.net)}"><strong>${pct(t.net, 2, true)}</strong></td></tr>`
        )
        .join('')}</tbody></table></div>
      <div class="footrow"><span>${s.stats.wins} profitable · ${pct(s.stats.exposure, 1)} of sessions invested</span><div>
        <button class="square" id="prev" aria-label="Previous trades" ${page === 0 ? 'disabled' : ''}>${icon('left')}</button>
        ${page + 1} / ${pages}<button class="square" id="next" aria-label="More trades" ${page + 1 >= pages ? 'disabled' : ''}>${icon('right')}</button></div></div>`);
    if (count) {
      $('prev').onclick = () => {
        page--;
        ledger();
      };
      $('next').onclick = () => {
        page++;
        ledger();
      };
      $('tradesCSV').onclick = () => download('trades');
    }
  }
  $('workspace').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  function choose(key) {
    const other = key === 'a' ? 'b' : 'a';
    modal(
      'Choose stock ' + key.toUpperCase(),
      `<input type="search" id="query" class="search" aria-label="Search stocks" placeholder="Search by name or symbol" autocomplete="off">
      <div class="stockList" id="stockList"></div><p class="note">${market === MARKET ? '12 NSE stocks · Import a CSV to test other pairs.' : 'Imported prices · Swap stocks to reverse the order.'}</p>`
    );
    const filter = () => {
      const q = $('query').value.trim().toLowerCase();
      const stocks = Object.keys(market.series).filter((t) =>
        (t + ' ' + title(t, market)).toLowerCase().includes(q)
      );
      $('stockList').innerHTML =
        stocks
          .map(
            (
              t
            ) => `<button data-ticker="${escape(t)}" ${cfg[other] === t ? 'disabled' : ''}>${logo(t, market)}
         <span><strong>${escape(title(t, market))}</strong><small>${escape(t)} · ${market === MARKET ? 'NSE' : 'CSV'}</small></span>
         ${cfg[key] === t ? icon('check') : cfg[other] === t ? '<span class="badge">Other leg</span>' : ''}</button>`
          )
          .join('') || '<p class="empty">No matching stock in this dataset.</p>';
    };
    filter();
    $('query').focus();
    $('query').oninput = filter;
    $('stockList').onclick = (e) => {
      const t = e.target.closest('button')?.dataset.ticker;
      if (t && t !== cfg[other]) run({ ...cfg, [key]: t, p: dirty ? params() : cfg.p });
    };
  }
  $('legA').onclick = () => choose('a');
  $('legB').onclick = () => choose('b');
  $('swap').onclick = () => run({ ...cfg, a: cfg.b, b: cfg.a, p: dirty ? params() : cfg.p });
  $('dates').onclick = () => {
    const first = market.dates[0],
      last = market.dates.at(-1);
    modal(
      'Backtest period',
      `<div class="row">
      <label class="stack">Start date<input type="date" id="from" value="${cfg.from}" min="${first}" max="${last}"></label>
      <label class="stack">End date<input type="date" id="to" value="${cfg.to}" min="${first}" max="${last}"></label></div>
      <div class="presets">${['1Y', '2Y', '3Y', 'All'].map((v) => `<button data-years="${v}">${v}</button>`).join('')}</div>
      <p class="note">Available from ${date(first)} to ${date(last)}. Use the chart range buttons to zoom without changing the backtest.</p>
      <div class="dialogfoot"><button id="applyDates" class="btn run">Apply dates</button></div>`
    );
    dialog.querySelector('.presets').onclick = (e) => {
      const v = e.target.dataset.years;
      if (!v) return;
      const d = new Date(last);
      d.setUTCFullYear(d.getUTCFullYear() - parseInt(v || '0', 10));
      $('from').value = v === 'All' || d < new Date(first) ? first : d.toISOString().slice(0, 10);
      $('to').value = last;
    };
    $('applyDates').onclick = () => {
      const from = $('from').value,
        to = $('to').value;
      if (!from || !to || from < first || to > last || from >= to)
        return fail('Choose a valid range within the available dates.');
      run({ ...cfg, from, to, p: dirty ? params() : cfg.p });
    };
  };
  function saveFile(filename, contents, type = 'text/csv') {
    const url = URL.createObjectURL(new Blob([contents], { type: type + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  const csv = (rows) =>
    rows.map((r) => r.map((v) => (v == null ? '' : String(v))).join(',')).join('\r\n') + '\r\n';
  function pairCSV(m, a, b) {
    return csv([['Date', a, b], ...m.dates.map((d, i) => [d, m.series[a][i], m.series[b][i]])]);
  }
  $('import').onclick = () => {
    modal(
      'Import adjusted prices',
      `<p>Choose a CSV with one row per trading day and three columns in this order.</p>
      <p style="margin-top:10px"><code>Date,HDFCBANK,ICICIBANK</code></p>
      <p class="note">Use YYYY-MM-DD and two positive prices in the same currency. Include 200 to 15,000 unique dates. Your data stays in this browser.</p>
      <input id="csv" class="file" type="file" accept=".csv,text/csv" aria-label="Choose CSV file">
      <div class="dialogfoot"><button id="template" class="textbtn">Download example</button><button class="btn run" id="useFile">Import &amp; run</button></div>`
    );
    $('template').onclick = () => saveFile('example-pair.csv', pairCSV(MARKET, 'HDFCBANK', 'ICICIBANK'));
    $('useFile').onclick = async () => {
      const f = $('csv').files[0];
      if (!f || f.size > 2e6) return fail('Choose a CSV file smaller than 2 MB.');
      try {
        const custom = Pairs.parseCSV(await f.text());
        const [a, b] = custom.symbols;
        const config = fresh(custom, a, b);
        if (custom.dates.length < 215) config.p.hedge = 90;
        if (run(config, custom))
          toast('Imported ' + custom.dates.length + ' sessions · Default settings applied');
      } catch (e) {
        fail(e);
      }
    };
  };
  function download(type) {
    const name = 'pairwise-' + cfg.a + '-' + cfg.b + '-' + sample;
    const s = result[sample];
    if (type === 'trades')
      saveFile(
        name + '-trades.csv',
        csv([
          [
            'Side',
            'Signal',
            'Entry',
            'Exit',
            'EntrySignalZ',
            'ExitSignalZ',
            'Sessions',
            'Reason',
            'NetReturn',
          ],
          ...s.trades.map((t) => [
            t.side === 1 ? 'Long' : 'Short',
            t.signal,
            t.entry,
            t.exit,
            t.entryZ,
            t.exitZ,
            t.days,
            t.reason,
            t.net,
          ]),
        ])
      );
    if (type === 'daily') {
      const keys = [
        'date',
        'a',
        'b',
        'beta',
        'spread',
        'z',
        'signal',
        'action',
        'side',
        'wa',
        'wb',
        'turnover',
        'gross',
        'fee',
        'net',
        'equity',
        'dd',
      ];
      saveFile(
        name + '-daily.csv',
        csv([
          [
            'Date',
            cfg.a,
            cfg.b,
            'Beta',
            'Spread',
            'ZScore',
            'Signal',
            'Fill',
            'Side',
            'WeightA',
            'WeightB',
            'Turnover',
            'GrossReturn',
            'TradingCost',
            'NetReturn',
            'Equity',
            'Drawdown',
          ],
          ...s.rows.map((r) => keys.map((k) => r[k])),
        ])
      );
    }
    if (type === 'summary')
      saveFile(
        name + '-summary.json',
        JSON.stringify(
          {
            config: cfg,
            data: market === MARKET ? 'Yahoo Finance, adjusted closes indexed to 100' : 'Imported CSV',
            diagnostics: result.diagnostics,
            source: result.reference ? 'statsmodels 0.14.6' : 'local calculation',
            trainingThrough: result.dates[result.cut - 1],
            testFrom: result.dates[result.cut],
            train: result.train.stats,
            test: result.test.stats,
            blocks: result.folds,
          },
          null,
          2
        ),
        'application/json'
      );
    if (type === 'pair') saveFile('prices-' + cfg.a + '-' + cfg.b + '.csv', pairCSV(market, cfg.a, cfg.b));
    dialog.close();
  }
  $('export').onclick = () => {
    if (dirty) return toast('Run the updated settings before exporting.');
    const opt = (key, name, note) =>
      `<button class="downloadItem" data-download="${key}">${icon(key === 'summary' ? 'file' : 'table')}<span><strong>${name}</strong><small>${note}</small></span></button>`;
    modal(
      'Export results',
      opt('daily', 'Daily backtest · CSV', scope() + ' returns, signals, weights and trading costs') +
        (result[sample].trades.length
          ? opt('trades', 'Trade log · CSV', scope() + ' fills, exit reasons and net returns')
          : '') +
        opt('summary', 'Research summary · JSON', 'Settings, diagnostics, both samples and stability') +
        opt('pair', 'Pair prices · CSV', 'Full available history for the selected stocks')
    );
    dialog
      .querySelectorAll('[data-download]')
      .forEach((el) => (el.onclick = () => download(el.dataset.download)));
  };

  const storeKey = 'pairwise:runs:1';
  function saved() {
    try {
      const runs = JSON.parse(localStorage.getItem(storeKey) || '[]');
      return Array.isArray(runs) ? runs : [];
    } catch {
      return [];
    }
  }
  function countSaved() {
    $('saveCount').textContent = saved().length || '';
  }
  function persist(runs) {
    try {
      localStorage.setItem(storeKey, JSON.stringify(runs));
      countSaved();
      return true;
    } catch {
      fail('This browser could not save the run. Free some local storage or export the results instead.');
      return false;
    }
  }
  $('save').onclick = () => {
    if (dirty) return toast('Run the updated settings before saving.');
    modal(
      'Save run',
      `<form id="saveForm">
      <label class="stack">Run name<input id="runName" required maxlength="72" value="${escape(cfg.a + ' / ' + cfg.b + ' · ' + cfg.p.hedge + 'd hedge')}"></label>
      <p class="note">Saved on this device with your date range and strategy settings.${market === MARKET ? '' : ' This includes the imported price data.'}</p>
      <div class="dialogfoot"><button class="btn run">Save run</button></div></form>`
    );
    $('runName').select();
    $('saveForm').onsubmit = (e) => {
      e.preventDefault();
      const name = $('runName').value.trim();
      if (!name) return fail('Name this run first.');
      const list = saved();
      list.unshift({
        name,
        cfg,
        custom: market === MARKET ? null : market,
        stats: result.test.stats,
        sample,
        kind,
        range,
      });
      if (persist(list)) {
        dialog.close();
        toast('Saved on this device');
      }
    };
  };
  function showSaved() {
    const list = saved();
    modal(
      'Saved runs',
      list.length
        ? list
            .map(
              ({ name, cfg: c, stats: s }, i) => `<div class="savedRow">
      <div class="content"><h3>${escape(name)}</h3><p class="sub">${escape(c.a)} / ${escape(c.b)} · ${period(c.from, c.to)}</p>
      <p class="sub">Test return <strong class="${color(s.total)}">${pct(s.total, 2, true)}</strong> · Sharpe ${fmt(s.sharpe)} · ${s.count} trades</p></div>
      <button class="btn" data-open="${i}">Open</button><button class="square" data-delete="${i}" aria-label="Delete saved run">${icon('trash')}</button></div>`
            )
            .join('')
        : '<p class="empty">No saved runs yet. Use the bookmark beside the date range to save your first backtest on this device.</p>',
      true
    );
    dialog.querySelectorAll('[data-open]').forEach(
      (el) =>
        (el.onclick = () => {
          const savedRun = list[el.dataset.open];
          sample = savedRun.sample;
          kind = savedRun.kind;
          range = savedRun.range;
          if (run(savedRun.cfg, savedRun.custom || MARKET)) window.scrollTo(0, 0);
        })
    );
    dialog.querySelectorAll('[data-delete]').forEach(
      (el) =>
        (el.onclick = () => {
          const i = Number(el.dataset.delete);
          modal(
            'Delete saved run?',
            `<p>Remove “${escape(list[i].name)}” from this device?</p>
          <div class="dialogfoot"><button class="btn" id="cancelDelete">Cancel</button><button class="btn negative" id="confirmDelete">Delete</button></div>`
          );
          $('cancelDelete').onclick = showSaved;
          $('confirmDelete').onclick = () => {
            list.splice(i, 1);
            if (persist(list)) showSaved();
          };
        })
    );
  }
  $('saved').onclick = showSaved;
  $('method').onclick = () => {
    const p = cfg.p,
      d = result.diagnostics;
    modal(
      'How the backtest works',
      `<article class="reading">
      <h3>Start with the relationship</h3>
      <p>Two stocks can move together while drifting apart over time. Cointegration asks whether a weighted difference tends to return to a stable level. The order matters. Here A is <strong>${escape(cfg.a)}</strong> and B is <strong>${escape(cfg.b)}</strong>.</p>
      <p>We use ${result.dates.length} daily observations. The first ${result.cut} form the training sample. The remaining ${result.test.rows.length} begin on ${date(result.test.rows[0].date)}. The sample menu changes the headline metrics, chart and trade log. Chart range buttons only zoom.</p>
      <h3>Test the training prices</h3>
      <p>Engle–Granger fits log A on log B with an intercept. A residual unit-root test with one lagged difference gives a MacKinnon p-value of ${fmt(d.p, 4)}. A value below 0.05 rejects no cointegration at 5%.</p>
      <p>Johansen’s trace test uses a constant and one lagged difference. At rank zero the trace is ${fmt(d.trace, 3)} against ${d.critical}. The next trace is ${fmt(d.second, 3)} against ${d.critical2}. Sequential testing gives rank ${d.rank}. Rank one supports a single stationary combination. Both tests assume the component log prices are I(1), meaning that taking one difference makes them stationary. Check that assumption separately.</p>
      <p>The half-life comes from a first-order autoregression on the fixed training residual. With coefficient φ between zero and one, it is <code>−ln(2) / ln(φ)</code> trading sessions. The estimate can be misleading when the residual drifts.</p>
      <h3>Build a signal using past data</h3>
      <p>For each close, fit ordinary least squares on the previous ${p.hedge} sessions. Use the resulting intercept α and slope β to compute the current spread.</p>
      <code>spread = ln(A) − α − β × ln(B)</code>
      <p>Apply the same coefficients to the previous ${p.window} sessions. Subtract their mean spread from today’s spread and divide by their sample standard deviation. The resulting z-score measures how unusual today’s move is.</p>
      <h3>From signal to trade</h3>
      <p>At z ≤ −${p.entry}, buy A and short B. At z ≥ +${p.entry}, short A and buy B. Skip new signals at or beyond ±${p.stop}. Exit on reversion through −${p.exit} for a long or +${p.exit} for a short, or at the adverse stop. An unusable signal closes an open position.</p>
      <p>Chart markers identify signal dates. Orders fill at the following close. A position first earns a return after its fill. Each sample starts flat and liquidates on its last close. There is no automatic cointegration filter.</p>
      <h3>Size both legs</h3>
      <p>Equal value targets 50% long and 50% short at each rebalance. Rolling beta allocates the two legs in the ratio 1 to β, with total absolute exposure of 100%. It stays flat for nonpositive beta. Equal rupee amounts do not eliminate market or sector risk.</p>
      <p>Every change from drifted weights costs ${p.cost} basis points per unit of traded value. One basis point is 0.01%. These simulations omit borrow constraints, financing, taxes and additional slippage. A stop cannot guarantee a fill at its threshold.</p>
      <h3>Assess the result</h3>
      <p>Net return compounds daily results after costs. Sharpe divides mean daily return by sample volatility and multiplies by √252, with a zero cash rate. Maximum drawdown is the largest peak-to-trough decline. Undefined statistics appear as a dash. Three consecutive test blocks show how performance changes over time.</p>
      <p>Changing settings after seeing the test results makes that sample less independent. Use a fresh period to validate a strategy you have tuned.</p>
      <h3>Data and calculation</h3>
      <p>${market === MARKET ? 'The historical snapshot uses daily adjusted closes from Yahoo Finance for 12 selected NSE stocks. Each series starts at 100. The selection is fixed and can introduce survivorship bias. These are historical observations, not live quotes.' : 'The calculations use the adjusted price columns from your local CSV. Corporate actions and currency consistency are the responsibility of the data provider.'}</p>
      <p>${result.reference ? 'This run uses training statistics generated by Python with statsmodels 0.14.6.' : 'This run uses the local two-series implementation for custom dates or uploaded prices. It follows the same specification as the Python reference.'} Rolling signals and trades run in your browser.</p>
      <p><a href="https://www.statsmodels.org/stable/generated/statsmodels.tsa.stattools.coint.html" target="_blank" rel="noopener">Engle–Granger reference</a> · <a href="https://www.statsmodels.org/stable/generated/statsmodels.tsa.vector_ar.vecm.coint_johansen.html" target="_blank" rel="noopener">Johansen reference</a></p>
    </article>`,
      true
    );
  };
  countSaved();
  run(fresh(MARKET, 'HDFCBANK', 'ICICIBANK'));
})();
