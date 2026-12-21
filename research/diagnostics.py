"""Generate the browser's reference statistics, or diagnose a pair from a CSV."""
import argparse
from itertools import permutations
import json
from pathlib import Path

import numpy as np
import pandas as pd
from statsmodels.api import OLS, add_constant
from statsmodels.tsa.stattools import coint
from statsmodels.tsa.vector_ar.vecm import coint_johansen


ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "dist" if (ROOT / "dist/index.html").is_file() else ROOT
SPLITS = (50, 55, 60, 65, 70, 75, 80, 85)
SYMBOLS = ["HDFCBANK", "ICICIBANK", "AXISBANK", "KOTAKBANK", "SBIN", "BANKBARODA",
           "INFY", "TCS", "HCLTECH", "WIPRO", "SUNPHARMA", "DRREDDY"]


def diagnose(prices):
    """All observations passed here must be part of the formation sample."""
    values = np.asarray(prices, dtype=float)
    if (values.ndim != 2 or values.shape[1] != 2 or len(values) < 30 or
            not np.isfinite(values).all() or (values <= 0).any()):
        raise ValueError("Supply at least 30 aligned rows of two positive prices.")
    legs = np.log(values)
    y, x = legs.T
    if min(np.std(legs, axis=0)) < 1e-10:
        raise ValueError("A constant series cannot be tested.")
    formation = OLS(y, add_constant(x)).fit()
    if formation.rsquared >= 1 - 100 * np.sqrt(np.finfo(float).eps):
        raise ValueError("The two series are nearly perfectly collinear.")
    stat, p, cv = coint(y, x, trend="c", maxlag=1, autolag=None)
    j = coint_johansen(legs, det_order=0, k_ar_diff=1)
    trace = j.trace_stat
    critical = j.trace_stat_crit_vals[:, 1]
    rank = int(trace[0] > critical[0]) * (1 + int(trace[1] > critical[1]))
    residual = formation.resid
    phi = OLS(residual[1:], add_constant(residual[:-1])).fit().params[1]
    half = -np.log(2) / np.log(phi) if 0 < phi < 1 else None
    return dict(stat=stat, p=p, cv=cv[1], trace=trace[0], second=trace[1], rank=rank,
                critical=critical[0], critical2=critical[1], phi=phi, half=half,
                beta=formation.params[1])


def load_snapshot():
    return pd.read_csv(PUBLIC / "prices.csv", index_col=0, parse_dates=[0])


def build(frame):
    if (not frame.index.is_monotonic_increasing or frame.index.has_duplicates
            or frame.index.isna().any() or len(frame) < 320
            or not np.isfinite(frame).all().all() or (frame <= 0).any().any()):
        raise ValueError("Check dates and positive closing prices before building.")
    data = dict(dates=frame.index.strftime("%Y-%m-%d").tolist(),
                series={s: frame[s].tolist() for s in frame})
    checks = {}
    for a, b in permutations(frame.columns, 2):
        pair = frame[[a, b]].to_numpy()
        for split in SPLITS:
            d = diagnose(pair[:len(pair) * split // 100])
            checks[f"{a}/{b}/{split}"] = {k: round(v, 12) if v is not None else None
                                           for k, v in d.items()}
    data["checks"] = checks
    # Classic script so the complete workspace also opens under file://.
    encoded = json.dumps(data, allow_nan=False, separators=(",", ":"))
    (PUBLIC / "market.js").write_text("globalThis.MARKET = " + encoded + ";\n", encoding="utf-8")
    print(f"{len(checks)} reference tests built from {len(frame)} sessions.")


def from_chart_exports(directory):
    """Align daily Yahoo Finance chart JSON exports and store rebased series."""
    columns = {}
    for symbol in SYMBOLS:
        item = json.loads((directory / f"{symbol}.json").read_text())["chart"]["result"][0]
        if item["meta"]["symbol"] != symbol + ".NS":
            raise ValueError(f"Wrong quote file for {symbol}.")
        dates = pd.to_datetime(item["timestamp"], unit="s", utc=True).tz_convert("Asia/Kolkata")
        dates = dates.tz_localize(None).normalize()
        close = pd.Series(item["indicators"]["adjclose"][0]["adjclose"], index=dates)
        columns[symbol] = close[~close.index.duplicated(keep="last")].dropna()
    df = pd.DataFrame(columns).dropna().sort_index()
    index = (100 * df / df.iloc[0]).round(8)
    index.to_csv(PUBLIC / "prices.csv", index_label="Date")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--build", action="store_true", help="Rebuild market.js from prices.csv")
    ap.add_argument("--from-json", type=Path, help="Rebase 12 local chart JSONs, then build")
    ap.add_argument("--csv", type=Path, help="Date and two adjusted close columns")
    ap.add_argument("--pair", nargs=2, default=SYMBOLS[:2])
    ap.add_argument("--train", type=int, choices=range(50, 86), default=70)
    args = ap.parse_args()
    if args.from_json:
        from_chart_exports(args.from_json)
    if args.build or args.from_json:
        build(load_snapshot())
        return
    if args.csv:
        frame = pd.read_csv(args.csv, index_col=0, parse_dates=[0])
        if (not isinstance(frame.index, pd.DatetimeIndex) or frame.index.isna().any()
                or frame.index.has_duplicates or frame.shape[1] != 2):
            ap.error("Expected distinct dates and two price columns.")
        frame = frame.sort_index()
    else:
        frame = load_snapshot()[args.pair]
    cut = len(frame) * args.train // 100
    print(json.dumps(diagnose(frame.iloc[:cut]), indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
