"""Independently compare the browser's signals to OLS and the archived data."""
import json
from pathlib import Path
import subprocess
import sys
import unittest

import numpy as np
import pandas as pd
from statsmodels.api import OLS, add_constant

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "research"))
import diagnostics as reference  # noqa: E402


class ResearchChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.frame = reference.load_snapshot()
        script = (reference.PUBLIC / "market.js").read_text(encoding="utf-8")
        cls.bundle = json.loads(script.partition(" = ")[2].strip().removesuffix(";"))

    def test_inputs_reproduce_bundled_prices(self):
        self.assertEqual(list(self.frame.index.strftime("%Y-%m-%d")), self.bundle["dates"])
        self.assertTrue(self.frame.index.is_unique)
        self.assertTrue(self.frame.index.is_monotonic_increasing)
        for ticker in reference.SYMBOLS:
            np.testing.assert_allclose(self.frame[ticker], self.bundle["series"][ticker], rtol=1e-12)

    def test_reference_fixtures(self):
        for a, b in [("HDFCBANK", "ICICIBANK"), ("WIPRO", "INFY"), ("INFY", "WIPRO")]:
            for train in (50, 70, 85):
                cut = len(self.frame) * train // 100
                fitted = reference.diagnose(self.frame[[a, b]].iloc[:cut])
                expected = self.bundle["checks"][f"{a}/{b}/{train}"]
                for k, v in fitted.items():
                    if v is None:
                        self.assertIsNone(expected[k])
                    else:
                        self.assertAlmostEqual(v, expected[k], places=8)

    def test_rolling_signals_against_statsmodels_ols(self):
        out = subprocess.run(
            ["node", "-e", """
                require('./market.js'); require('./engine.js');
                const r=Pairs.signals(MARKET.dates, MARKET.series.HDFCBANK,
                                      MARKET.series.ICICIBANK, Pairs.defaults);
                console.log(JSON.stringify(r));
            """],
            cwd=reference.PUBLIC, check=True, capture_output=True, text=True
        )
        observations = json.loads(out.stdout)
        logs = np.log(self.frame[["HDFCBANK", "ICICIBANK"]].to_numpy())
        for t in range(120, len(logs), 13):
            y, x = logs[t - 120:t].T
            fitted = OLS(y, add_constant(x)).fit()
            spread = logs[t, 0] - fitted.predict([[1.0, logs[t, 1]]])[0]
            history = fitted.resid[-30:]
            z = (spread - history.mean()) / history.std(ddof=1)
            self.assertAlmostEqual(observations[t]["beta"], fitted.params[1], places=9)
            self.assertAlmostEqual(observations[t]["spread"], spread, places=9)
            self.assertAlmostEqual(observations[t]["z"], z, places=8)

    def test_reject_identical_and_constant_series(self):
        with self.assertRaises(ValueError):
            reference.diagnose(self.frame[["TCS", "TCS"]])
        with self.assertRaises(ValueError):
            reference.diagnose(pd.DataFrame({"a": np.ones(100), "b": np.arange(1, 101)}))


if __name__ == "__main__":
    unittest.main()

