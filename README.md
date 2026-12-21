# Pairwise

A pairs trading research workspace for Indian equities. Compare two stocks, test for a stationary spread, and replay a long/short strategy on previously unseen dates. The complete website runs in the browser. A Python research module generates the reference statistics with statsmodels.

**Open `index.html`** in a recent browser. The default run uses HDFC Bank and ICICI Bank. No API keys, account, build process or Python server are needed to explore the data.

## A first experiment

Two bank stocks may move together on most days and still drift apart over a year. Cointegration asks whether a weighted difference between their log prices returns to a stable level. The backtest asks a separate question. Can a trading rule capture those moves after waiting for a fill and paying costs?

1. Read **Cointegration tests** before judging returns. In the bundled HDFC Bank / ICICI Bank run, the training p-value is 0.1073 and the trace test gives rank zero. Neither supports a single cointegrating relation at the 5% level.
2. On **Spread z-score**, pick **All** to see the entire test path. Hover or use the left and right arrow keys. Triangles mark entry signals and hollow circles mark exit signals. The trade log records the next session's execution. The final liquidation is a scheduled fill.
3. Change **Trading cost** from 5 to 10 bps. Before pressing **Run backtest**, predict which results should change. Fees affect equity and risk metrics. The underlying prices, regression, signal dates and tests stay the same.
4. Use **Save run** to keep the settings on this browser. Select either stock name to change it. The swap button reverses the regression, which can change the residual and the Engle–Granger result.
5. Switch between the **In-sample** and **Out-of-sample** views. The cards, chart and trade log follow that choice. Time buttons zoom the chart. The calendar changes the actual dataset and refits the tests.
6. Compare the three consecutive blocks in **Out-of-sample stability**. A result driven by one short period is less persuasive than one that holds up across different intervals.

### Reference run

The included series span 20 December 2021 through 18 December 2026. The first 865 sessions are used for formation. The 371-session test starts on 20 June 2025. These are historical simulation results for the shipped snapshot.

| Measure | Default result |
| --- | ---: |
| Engle–Granger statistic | −3.012 |
| Johansen trace, rank zero | 9.836 |
| Training residual half-life | 32.6 sessions |
| Test trades closed | 17 |
| Test win rate | 58.8% |
| Test net return | +0.40% |
| Annualized test Sharpe | 0.07 |
| Test maximum drawdown | −5.04% |

The weak evidence for cointegration makes the half-life estimate particularly uncertain. A positive simulated return alone cannot validate the relationship.

## Run locally and publish on GitHub

Extract the archive. Upload **the contents of the extracted directory** to a repository, with `index.html` at its root. Preserve the `fonts`, `marks`, `research` and `tests` folders. A suitable repository name is `pairs-trading-cointegration`.

For local development, an HTTP origin gives browser storage a consistent scope. In a terminal opened in the extracted folder, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost on port 8000](http://127.0.0.1:8000/). Opening the HTML file directly also supports backtesting. Browser policies may restrict persistent storage on local files.

For GitHub Pages, go to **Settings → Pages → Build and deployment**. Choose **Deploy from a branch**, choose `main` and `/(root)`, then save. See [GitHub's publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Check your repository visibility and data permissions before public distribution. Keep private CSVs and account details out of publicly served folders.

## Bring your own prices

Use **Import CSV** to download a working example or load your own file. The file needs one date column and two named price columns, with 200–15,000 aligned daily observations under 2 MB. Example format

```csv
Date,STOCK_A,STOCK_B
2025-01-02,100,100
2025-01-03,101.15,100.75
2025-01-06,100.82,100.61
```

Use positive adjusted closes in the same currency and distinct YYYY-MM-DD dates. The parser sorts rows and rejects malformed data. It never forward-fills a missing session. The default 120-session hedge window falls to 90 for imports with fewer than 215 rows.

Imported prices stay in the current browser tab unless you save the run. Saved runs use local storage, including the price series for imported files. Clearing site data removes them. Exports include a daily ledger, round-trip trades, pair prices and a JSON summary. CSV return columns use decimals, so 0.01 represents 1%.

## How a run is calculated

### 1. Formation tests

Apply natural logs to both adjusted prices. On the training slice only, regress log A on a constant and log B. Test the residual for a unit root with one lagged difference and a MacKinnon cointegration p-value. The null is no cointegration. The Johansen trace test uses a constant, one lagged difference and sequential 5% critical values. With two series the intended relation has rank one. The app presents both tests as diagnostics and still simulates weak pairs for comparison.

Both tests assume the component log levels are integrated of order one. Verify the individual series separately. Testing many pairs raises the risk of false discoveries.

### 2. Rolling fit and signal

At session t, fit the intercept and slope on the previous H observations. Evaluate the same fitted residual on the current observation and the previous Z observations.

```text
spread(t) = log(A_t) − alpha_t − beta_t × log(B_t)
z(t)      = (spread(t) − mean(prior residuals)) / sample_std(prior residuals)
```

The current observation is excluded from all three fitted quantities. Holding today's coefficient fixed across that trailing window prevents comparing residuals created under different slopes. Zero residual volatility makes the signal unavailable.

The half-life is a separate training statistic. Fit an AR(1) with an intercept to the fixed formation residual. For 0 < φ < 1, half-life = −ln(2) / ln(φ). Other coefficients display as undefined.

### 3. Trading rules and execution

| Parameter | Default | Meaning |
| --- | ---: | --- |
| Hedge window | 120 | Prior sessions for the rolling OLS fit |
| Z-score window | 30 | Prior residuals used to measure a deviation |
| Entry | ±2.0 | Buy the spread below the negative threshold or short it above the positive threshold |
| Exit | ±0.5 | Close a long at z ≥ −0.5 or a short at z ≤ +0.5 |
| Adverse stop | ±3.5 | Exit an adverse move, skip new entries at or beyond this level |
| Cost | 5 bps | One-way cost per unit of traded notional |
| Training share | 70% | First portion of the selected dates |

A long spread buys A and shorts B. A short spread reverses those positions. Signals at close t fill at close t+1. A new position earns its first full return from close t+1 to close t+2. The engine starts each sample flat, permits one position at a time and liquidates at each sample's last close. Rolling estimates in the test period use information available before that session. No trade crosses the train/test split.

Equal value targets +50% and −50% of capital at each rebalance. Rolling beta assigns absolute weights 1/(1+β) and β/(1+β) and requires positive β. This targets a fitted spread and can introduce net market exposure. Neither rule guarantees zero sensitivity to market factors.

### 4. Accounting and validation

Existing positions first earn close-to-close returns. The engine measures absolute changes from drifted leg weights to the next target and charges the cost on both legs. It applies the new weights to net capital for the next interval. This is a proportional cost approximation. Net daily returns compound from one unit of capital. Drawdown is measured against the running high including initial capital.

Sharpe uses all sessions including flat days, a zero cash rate and 252 sessions per year. No volatility means undefined Sharpe. A terminal forced exit counts as a closed trade. Three contiguous blocks divide the held-out path without reinitializing the portfolio. Each block rebases its own equity and counts exits inside that interval.

## Reproduce the statistics

Python generates the reference for all 132 ordered pairs at eight train/test splits. For custom periods or CSV data, the browser calculates the same two-series specification locally. The browser also recalculates rolling fits, fees and trades on every run.

The test suite was exercised with Python 3.12 and Node.js 24. Use a recent Node version with the built-in test runner. No npm install is needed.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 research/diagnostics.py --pair HDFCBANK ICICIBANK --train 70
python3 -m unittest discover -s tests -v
node --test tests/engine.test.cjs
```

Run `python3 research/diagnostics.py --csv path/to/pair.csv --train 70` to test a local CSV with statsmodels. Run `python3 research/diagnostics.py --build` to regenerate the browser bundle from `prices.csv`. The tests compare every cached diagnostic with the local implementation and independently compare rolling estimates against Python OLS.

| File | Responsibility |
| --- | --- |
| `index.html`, `style.css` | Accessible workspace, responsive layout and themes |
| `app.js` | Inputs, application state, local storage and downloads |
| `charts.js` | SVG plots, chart ranges and interactive markers |
| `engine.js` | Rolling fits, decisions, fills, accounting and sample split |
| `statistics.js` | Local two-variable Engle–Granger and Johansen calculations |
| `research/diagnostics.py` | Python reference and data preparation |
| `prices.csv`, `market.js` | Rebased input series and generated browser bundle |
| `tests/` | Statistical comparisons, timing, accounting and input validation |
| `.github/workflows/tests.yml` | Automated checks for pushes and pull requests |

## Data and limits

The bundled indices use daily adjusted closes from [Yahoo Finance](https://finance.yahoo.com/) for the NSE symbols listed in `research/diagnostics.py`. Source field `chart.result[0].indicators.adjclose[0].adjclose` is aligned on Indian trading dates, rebased to 100 at the first common observation and rounded to eight decimals. A constant price rescaling leaves log differences and regression residuals with intercept unchanged. The snapshot does not refresh automatically. To rebuild from updated chart exports for the same universe, put one file named `TICKER.json` per symbol in a local directory outside this repository, then run `python3 research/diagnostics.py --from-json /path/to/exports`. This replaces both generated data files. Review date coverage and update reference results before release.

Fixed stock selection may introduce survivorship bias. The simulator omits borrowing availability, financing, margins, taxes, market impact and slippage beyond the configured cost. Shorting constraints can make trades infeasible. Retuning after observing results erodes the independence of the test sample. This project supports historical research only and sends no broker orders.

### References and attributions

- [statsmodels Engle–Granger](https://www.statsmodels.org/stable/generated/statsmodels.tsa.stattools.coint.html) and [Johansen](https://www.statsmodels.org/stable/generated/statsmodels.tsa.vector_ar.vecm.coint_johansen.html). The code uses the MacKinnon response-surface coefficients and trace critical values from statsmodels. See `research/statsmodels-license.txt`.
- [Inter](https://rsms.me/inter/) is bundled locally under the SIL Open Font License in `fonts/OFL.txt`.
- Issuer marks are used for identification. Image files come from [Groww stock assets](https://assets-netstorage.groww.in/stock-assets/logos2/HDFCBANK.webp) and belong to their respective owners. Market data and third-party marks remain subject to their providers' terms.

