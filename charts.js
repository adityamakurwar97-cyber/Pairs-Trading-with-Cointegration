/* Inline SVG keeps the interactive plot independent of third-party chart services. */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const plot = $('plot'),
    draw = $('drawing'),
    tip = $('hover'),
    cursor = $('cursor');
  const blue = 'var(--blue)',
    green = 'var(--long)',
    red = 'var(--short)',
    gray = 'var(--hint)';
  const has = Number.isFinite,
    two = (n) => n.toFixed(2);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateLabel = (d) =>
    new Date(d).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  const names = {
    z: 'Spread z-score',
    spread: 'Spread',
    prices: 'Prices',
    beta: 'Hedge ratio',
    equity: 'Equity curve',
  };
  const fmt = (n, places = 2) => (has(n) ? n.toFixed(places).replace('-', '−') : '—');
  const hidden = new Set();
  let data,
    points,
    scale,
    layout,
    selected = -1;
  function path(values, x, y) {
    let pen = false,
      result = '';
    values.forEach((v, i) => {
      if (!has(v)) {
        pen = false;
        return;
      }
      result += (pen ? 'L' : 'M') + two(x(i)) + ' ' + two(y(v));
      pen = true;
    });
    return result;
  }
  function spark(values, c, key) {
    const a = values.filter(has);
    if (a.length < 2) return '';
    const bins = Math.min(62, a.length);
    const vals = Array.from({ length: bins }, (_, i) => a[Math.round((i * (a.length - 1)) / (bins - 1))]);
    const min = Math.min(...vals),
      max = Math.max(...vals);
    const line = path(
      vals,
      (i) => (100 * i) / (bins - 1),
      (v) => (max === min ? 18 : 31 - (28 * (v - min)) / (max - min))
    );
    return `<svg class="spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
       <defs><linearGradient id="s${key}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${c}" stop-opacity=".18"/><stop offset="1" stop-color="${c}" stop-opacity=".015"/></linearGradient></defs>
       <path d="${line}L100 36H0Z" fill="url(#s${key})"/><path d="${line}" fill="none" stroke="${c}" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function metricSeries(s) {
    let wins = 0,
      avg = 0,
      m2 = 0;
    return {
      total: s.rows.map((r) => r.equity),
      drawdown: s.rows.map((r) => r.dd),
      win: s.trades.map((t, i) => (wins += Number(t.net > 0)) / (i + 1)),
      sharpe: s.rows.map(({ net }, i) => {
        const d = net - avg;
        avg += d / (i + 1);
        m2 += d * (net - avg);
        return i > 10 && m2 > 0 ? avg * Math.sqrt((252 * i) / m2) : null;
      }),
    };
  }
  function marker(action, x, y, size = 6.3) {
    if (action === 'Exit')
      return `<circle cx="${x}" cy="${y}" r="${size * 0.59}" stroke="${gray}" fill="var(--paper)" stroke-width="1.8"/>`;
    const sign = action === 'Long' ? 1 : -1,
      c = sign > 0 ? green : red;
    return `<path d="M${x} ${y - sign * size}l${size} ${sign * size * 1.78}h-${size * 2}Z" fill="${c}" stroke="var(--paper)" stroke-width="1.35" stroke-linejoin="round"/>`;
  }
  function legend() {
    const { kind, cfg } = data;
    const line = (label, c) =>
      `<span><svg width="19" height="12" aria-hidden="true"><path d="M1 6H18" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/></svg>${label}</span>`;
    const toggle = (id, label) =>
      `<button data-event="${id}" aria-pressed="${!hidden.has(id)}"><svg width="15" height="15" aria-hidden="true">${marker(id, 7.5, 7.5, 7)}</svg>${label}</button>`;
    if (kind === 'z')
      $('legend').innerHTML =
        line('Z-score', blue) +
        toggle('Long', 'Long entry') +
        toggle('Short', 'Short entry') +
        toggle('Exit', 'Exit');
    else if (kind === 'prices')
      $('legend').innerHTML = line(cfg.a, blue) + line(cfg.b, '#f29638') + '<span>Indexed to 100</span>';
    else if (kind === 'equity') $('legend').innerHTML = line('Cumulative net return', blue);
    else $('legend').innerHTML = line(kind === 'spread' ? 'Log-price residual' : 'Rolling OLS beta', blue);
  }
  function setData(state) {
    data = state;
    const { rows, range, kind } = state;
    const start = new Date(rows.at(-1).date);
    if (range !== 'All') {
      const day = start.getUTCDate();
      start.setUTCDate(1);
      start.setUTCMonth(start.getUTCMonth() - (range === '1Y' ? 12 : parseInt(range, 10)));
      start.setUTCDate(
        Math.min(day, new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate())
      );
    }
    points = range === 'All' ? rows : rows.filter((r) => r.date >= start.toISOString().slice(0, 10));
    if (points.length < 2) points = rows.slice(-2);
    const left = points[0];
    scale =
      kind === 'prices'
        ? [points.map((r) => (100 * r.a) / left.a), points.map((r) => (100 * r.b) / left.b)]
        : [points.map((r) => (kind === 'equity' ? 100 * (r.equity - 1) : r[kind]))];
    legend();
    render();
  }
  function stepFor(v) {
    const pow = 10 ** Math.floor(Math.log10(v));
    return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => x * pow >= v) || 10) * pow;
  }
  function render() {
    hideTip();
    if (!data) return;
    const width = plot.clientWidth,
      height = plot.clientHeight;
    if (width < 80 || height < 60) return;
    const { kind, cfg } = data,
      isZ = kind === 'z',
      isRet = kind === 'equity';
    const nums = scale.flat().filter(has),
      entry = cfg.p.entry;
    if (!nums.length) {
      draw.innerHTML = '<p class="empty">No usable observations in this range.</p>';
      layout = null;
      return;
    }
    let max = Math.max(...nums),
      min = Math.min(...nums);
    if (isZ) {
      max = Math.max(entry + 0.65, max);
      min = Math.min(-entry - 0.65, min);
    }
    if (isRet) {
      max = Math.max(0, max);
      min = Math.min(0, min);
    }
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const pad = (max - min) * 0.087;
    min -= pad;
    max += pad;
    const tick = isZ ? stepFor((max - min) / (height < 270 ? 5 : 7)) : stepFor((max - min) / 6.2);
    const decimals = Math.max(
      0,
      Math.min(
        6,
        Math.ceil(-Math.log10(tick)) + ((tick * 10 ** Math.ceil(-Math.log10(tick))) % 1 > 0.001 ? 1 : 0)
      )
    );
    const digits = kind === 'spread' ? Math.max(decimals, 4) : 2;
    const print = (v, n = digits) => fmt(v, n) + (isRet ? '%' : '');
    const axisWidth = Math.max(
      54,
      Math.max(...[max, min, scale[0].at(-1)].map((v) => print(v).length)) * 7.9 + 14
    );
    const w = width - axisWidth,
      h = height - 33,
      top = 8;
    const X = (i) => (i * w) / (points.length - 1),
      Y = (v) => top + ((max - v) / (max - min)) * (h - top);
    layout = { X, Y, w, h, print };
    let svg = `<svg role="img" aria-label="${names[kind]} from ${points[0].date} to ${points.at(-1).date}" viewBox="0 0 ${width} ${height}">
      <defs>
      <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
      <stop stop-color="${blue}" stop-opacity=".16"/><stop offset="1" stop-color="${blue}" stop-opacity=".005"/>
      </linearGradient></defs>`;
    const horizontal = (v, c, dash = '') =>
      `<path d="M0 ${Y(v)}H${w}" stroke="${c}" stroke-width="1.05" fill="none" stroke-dasharray="${dash}"/>`;
    const label = (v, c, txt) =>
      `<text class="axis" x="${w + 10}" y="${Y(v) + 4}" style="fill:${c}">${txt}</text>`;
    if (isZ) {
      svg += `<rect y="${top}" width="${w}" height="${Y(entry) - top}" fill="${red}" opacity=".058"/>
             <rect y="${Y(-entry)}" width="${w}" height="${h - Y(-entry)}" fill="${green}" opacity=".065"/>`;
    }
    const now = scale[0].at(-1),
      pin = has(now) && kind !== 'prices';
    const skip = (v) => pin && Math.abs(Y(v) - Y(now)) < 16;
    for (let k = Math.ceil(min / tick); k <= Math.floor(max / tick); k++) {
      const v = k * tick;
      if (isZ && Math.abs(Y(entry) - Y(Math.abs(v))) < 19) continue;
      svg += horizontal(v, k === 0 ? 'var(--hint)' : 'var(--edge)', k === 0 ? '4 4' : '3 4');
      if (!skip(v)) svg += label(v, 'var(--mute)', print(v, isZ ? Math.max(1, decimals) : decimals));
    }
    const tickCount = Math.min(points.length, Math.max(3, Math.floor(w / (width < 550 ? 74 : 94))));
    const daysApart =
      (Date.parse(points.at(-1).date) - Date.parse(points[0].date)) / (tickCount - 1) / 86400000;
    const smallBreak = daysApart < 35;
    for (let t = 0; t < tickCount; t++) {
      const i = Math.round((t * (points.length - 1)) / (tickCount - 1));
      const d = new Date(points[i].date),
        month = months[d.getUTCMonth()];
      let display = smallBreak
        ? d.getUTCDate() + ' ' + month
        : month + ' ' + String(d.getUTCFullYear()).slice(2);
      if (points.length > 500 && w > 550) display = month + ' ' + d.getUTCFullYear();
      const anchor = t === 0 ? 'start' : t === tickCount - 1 ? 'end' : 'middle';
      if (t > 0 && t < tickCount - 1)
        svg += `<path d="M${X(i)} ${top}V${h}" stroke="var(--edge)" opacity=".68" stroke-dasharray="3 5"/>`;
      svg += `<text class="axis" x="${X(i)}" y="${h + 24}" text-anchor="${anchor}">${display}</text>`;
    }
    if (isZ) {
      for (const sign of [1, -1]) {
        const v = sign * entry,
          c = sign > 0 ? red : green;
        svg += horizontal(v, c, '6 5');
        if (skip(v)) {
          const pos = Y(v) + (v > now ? -11 : 19);
          svg += `<text class="axis" x="${w + 10}" y="${pos}" style="fill:${c}">${(sign > 0 ? '+' : '') + fmt(v, 1)}</text>`;
        } else svg += label(v, c, (sign > 0 ? '+' : '') + fmt(v, 1));
      }
    }
    scale.forEach((values, j) => {
      const d = path(values, X, Y),
        color = j === 0 ? blue : '#f29638';
      if (kind !== 'prices' && values.every(has)) {
        const base = isZ ? Y(0) : h;
        svg += `<path d="${d}L${w} ${base}H0Z" fill="url(#area)" opacity="${isZ ? 0.52 : 0.95}"/>`;
      }
      svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width > 700 ? 2.15 : 1.9}" stroke-linejoin="round" stroke-linecap="round"/>`;
    });
    if (isZ)
      points.forEach((r, i) => {
        if (r.signal && has(r.z) && !hidden.has(r.signal))
          svg += marker(r.signal, X(i), Y(r.z), width < 520 ? 5 : 6.6);
      });
    if (pin) {
      const y = Y(now),
        s = print(now),
        left = w + 3;
      svg += `<circle cx="${w}" cy="${y}" r="4.4" fill="${blue}" stroke="var(--paper)" stroke-width="1.8"/>
        <rect x="${left}" y="${y - 10}" width="${axisWidth - 5}" height="20" rx="4" fill="#2859e9"/>
        <text x="${left + (axisWidth - 5) / 2}" y="${y + 4}" text-anchor="middle" fill="white" font-size="${s.length > 7 ? 10.5 : 12}" font-weight="560">${s}</text>`;
    }
    draw.innerHTML = svg + '</svg>';
  }
  function hideTip() {
    tip.hidden = cursor.hidden = true;
    selected = -1;
  }
  function highlight(i) {
    if (!layout) return;
    const { X, Y, print, w, h } = layout;
    i = Math.max(0, Math.min(points.length - 1, i));
    const r = points[i],
      x = X(i),
      v = scale[0][i],
      y = has(v) ? Y(v) : h / 2;
    selected = i;
    const row = (k, v) => `<div class="row"><span>${k}</span><strong>${v}</strong></div>`;
    tip.innerHTML =
      `<strong>${dateLabel(r.date)}</strong>` +
      (data.kind === 'prices'
        ? row(data.cfg.a, fmt(v)) + row(data.cfg.b, fmt(scale[1][i]))
        : row(names[data.kind], print(v))) +
      (data.kind === 'z' ? row('Hedge ratio', fmt(r.beta, 3)) : '') +
      (r.signal ? row('Signal', r.signal) : '') +
      (r.action ? row('Fill', r.action) : '') +
      row('Position', r.side === 0 ? 'Flat' : r.side === 1 ? 'Long' : 'Short');
    tip.hidden = cursor.hidden = false;
    cursor.style.left = x + 'px';
    cursor.innerHTML = has(v) ? `<b style="transform:translateY(${y - 10}px)"></b>` : '';
    tip.style.left =
      Math.max(
        0,
        Math.min(plot.clientWidth - tip.offsetWidth, x > w * 0.53 ? x - tip.offsetWidth - 13 : x + 13)
      ) + 'px';
    tip.style.top = Math.max(2, Math.min(h - tip.offsetHeight, y - 40)) + 'px';
  }
  function locate(e) {
    if (layout)
      highlight(
        Math.round(((e.clientX - plot.getBoundingClientRect().left) / layout.w) * (points.length - 1))
      );
  }
  plot.addEventListener('pointermove', locate);
  plot.addEventListener('pointerdown', locate);
  plot.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') hideTip();
  });
  plot.addEventListener('blur', hideTip);
  plot.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      highlight(
        e.key === 'Home'
          ? 0
          : e.key === 'End' || selected < 0
            ? points.length - 1
            : selected + (e.key === 'ArrowLeft' ? -1 : 1)
      );
    } else if (e.key === 'Escape') hideTip();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!plot.contains(e.target)) hideTip();
  });
  $('legend').onclick = (e) => {
    const id = e.target.closest('[data-event]')?.dataset.event;
    if (id) {
      hidden.has(id) ? hidden.delete(id) : hidden.add(id);
      legend();
      render();
    }
  };
  new ResizeObserver(render).observe(plot);
  root.Charts = { setData, names, metricSeries, spark };
})(globalThis);
