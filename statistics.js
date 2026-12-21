/* Exact two-series specification used for local CSVs and custom date ranges.
   See research/diagnostics.py for the statsmodels reference, and the parity tests. */
(function (root) {
  'use strict';
  const mean = (a) => a.reduce((sum, x) => sum + x, 0) / a.length;
  const center = (a) => {
    const m = mean(a);
    return a.map((x) => x - m);
  };
  const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
  const delta = (a) => a.slice(1).map((v, i) => v - a[i]);
  const slope = (y, x) => dot(y, x) / dot(x, x);
  const residual = (y, x) => {
    const b = slope(y, x);
    return y.map((v, i) => v - b * x[i]);
  };
  const singular = () => {
    throw Error(
      'These prices do not support a stable regression. Try a different pair or a longer period.'
    );
  };

  // Gaussian CDF via a polynomial approximation to erfc.
  function normalCDF(x) {
    const a = Math.abs(x) / Math.SQRT2,
      t = 1 / (1 + 0.5 * a);
    const poly = [
      0.17087277, -0.82215223, 1.48851587, -1.13520398, 0.27886807, -0.18628806, 0.09678418, 0.37409196,
      1.00002368, -1.26551223,
    ];
    const tail = 0.5 * t * Math.exp(-a * a + poly.reduce((v, c) => v * t + c, 0));
    return x < 0 ? tail : 1 - tail;
  }

  // MacKinnon response-surface coefficients for two I(1) series, constant.
  // Tables from statsmodels.tsa.adfvalues (see research/statsmodels-license.txt).
  function pValue(t) {
    if (t > 0.92) return 1;
    if (t < -18.86) return 0;
    return normalCDF(
      t <= -2.62
        ? 2.92 + t * (1.5012 + t * 0.039796)
        : 2.1945 + t * (0.64695 + t * (-0.29198 - 0.042377 * t))
    );
  }

  function engleGranger(y, x) {
    const a = center(y),
      b = center(x);
    const u = residual(a, b);
    if (dot(u, u) <= 100 * Math.sqrt(Number.EPSILON) * dot(a, a)) singular();
    const du = delta(u),
      lag = du.slice(0, -1);
    // ADF(1), no auxiliary intercept. Partial out the lagged change first.
    const level = residual(u.slice(1, -1), lag);
    const change = residual(du.slice(1), lag);
    const e = residual(change, level);
    const se = Math.sqrt(dot(e, e) / (e.length - 2) / dot(level, level));
    const stat = slope(change, level) / se;
    const phi = slope(center(u.slice(1)), center(u.slice(0, -1)));
    const n = y.length - 1;
    return {
      stat,
      p: pValue(stat),
      cv: -3.33613 - 6.1101 / n - 6.823 / (n * n),
      phi,
      half: phi > 0 && phi < 1 ? -Math.LN2 / Math.log(phi) : null,
      beta: slope(a, b),
    };
  }

  // Small 2x2 matrices are stored row-major. Common sample-size factors cancel.
  const cross = ([a, b], [c, d]) => [dot(a, c), dot(a, d), dot(b, c), dot(b, d)];
  const det = ([a, b, c, d]) => a * d - b * c;
  const mul = ([a, b, c, d], [e, f, g, h]) => [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
  function inv(m) {
    const [a, b, c, d] = m,
      denominator = det(m);
    if (!(denominator > 1e-14 * Math.abs(a * d))) singular();
    return [d, -b, -c, a].map((v) => v / denominator);
  }
  function johansen(y, x) {
    const dy = [delta(y), delta(x)];
    const [z1, z2] = dy.map((s) => center(s.slice(0, -1)));
    const z2orth = residual(z2, z1);
    const filter = (s) => residual(residual(center(s), z1), z2orth);
    const diff = dy.map((s) => filter(s.slice(1)));
    const levels = [y, x].map((s) => filter(s.slice(1, -1)));
    const eig = mul(
      mul(inv(cross(levels, levels)), cross(levels, diff)),
      mul(inv(cross(diff, diff)), cross(diff, levels))
    );
    const tr = eig[0] + eig[3];
    const gap = Math.sqrt(Math.max(0, tr * tr - 4 * det(eig)));
    const contribution = (lambda) => -(x.length - 2) * Math.log1p(-Math.max(0, lambda));
    const second = contribution((tr - gap) / 2),
      trace = second + contribution((tr + gap) / 2);
    const critical = 15.4943,
      critical2 = 3.8415;
    return { trace, second, critical, critical2, rank: trace <= critical ? 0 : second > critical2 ? 2 : 1 };
  }

  function diagnose(a, b) {
    const y = a.map(Math.log),
      x = b.map(Math.log);
    const d = { ...engleGranger(y, x), ...johansen(y, x) };
    if (Object.values(d).some((v) => v !== null && !Number.isFinite(v))) singular();
    return d;
  }
  root.Statistics = { diagnose };
})(globalThis);
