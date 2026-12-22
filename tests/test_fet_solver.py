"""Unit tests for src/fet_solver.py (Lab 06 Step 1)."""

from __future__ import annotations

import math
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = ROOT / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

import fet_solver  # noqa: E402


class TestFetSolverCases(unittest.TestCase):
    def assertClose(self, actual: float | None, expected: float, places: int = 4) -> None:
        self.assertIsNotNone(actual)
        assert actual is not None
        self.assertAlmostEqual(actual, expected, places=places)

    def assertPlotArraysValid(self, result: dict) -> None:
        plots = result["plots"]
        for key, x_key, y_key in (
            ("transfer_curve", "vgs_v", "id_ma"),
            ("bias_line", "vgs_v", "id_ma"),
            ("drain_load_line", "vds_v", "id_ma"),
        ):
            series = plots[key]
            xs = series[x_key]
            ys = series[y_key]
            self.assertGreaterEqual(len(xs), 2, f"{key} should have at least 2 points")
            self.assertEqual(len(xs), len(ys), f"{key} x and y lengths must match")
            self.assertTrue(all(math.isfinite(v) for v in xs), f"{key} x must be finite")
            self.assertTrue(all(math.isfinite(v) for v in ys), f"{key} y must be finite")

    def test_ee01_jfet_fixed_bias_default(self) -> None:
        res = fet_solver.solve_ee01()
        self.assertEqual(res["case_id"], "EE01")
        self.assertEqual(res["status"], fet_solver.STATUS_VALID_SATURATION)
        q = res["q_point"]
        self.assertClose(q["idq_ma"], 2.0)
        self.assertClose(q["vgsq_v"], -2.0)
        self.assertClose(q["vdsq_v"], 11.0)
        self.assertClose(q["vg_v"], -2.0)
        self.assertClose(q["vs_v"], 0.0)
        self.assertClose(q["vd_v"], 11.0)
        self.assertTrue(res["equation_steps"])
        self.assertPlotArraysValid(res)

    def test_ee02_jfet_self_bias_default(self) -> None:
        res = fet_solver.solve_ee02()
        self.assertEqual(res["status"], fet_solver.STATUS_VALID_SATURATION)
        q = res["q_point"]
        self.assertClose(q["idq_ma"], 2.0)
        self.assertClose(q["vgsq_v"], -2.0)
        self.assertClose(q["vdsq_v"], 9.0)
        self.assertClose(q["vg_v"], 0.0)
        self.assertClose(q["vs_v"], 2.0)
        self.assertClose(q["vd_v"], 11.0)
        roots = res["quadratic"]["candidate_roots"]
        self.assertEqual(len(roots), 2)
        self.assertEqual(sum(1 for r in roots if r["accepted"]), 1)
        self.assertPlotArraysValid(res)

    def test_ee03_jfet_voltage_divider_default(self) -> None:
        res = fet_solver.solve_ee03()
        self.assertEqual(res["status"], fet_solver.STATUS_VALID_SATURATION)
        expected_id = 8.0 - math.sqrt(15.0)
        expected_vgs = 3.0 - expected_id
        expected_vds = 15.0 - expected_id * 2.0
        q = res["q_point"]
        self.assertClose(q["idq_ma"], expected_id)
        self.assertClose(q["vgsq_v"], expected_vgs)
        self.assertClose(q["vdsq_v"], expected_vds)
        self.assertClose(q["vg_v"], 3.0)
        self.assertClose(q["vs_v"], expected_id)
        self.assertClose(q["vd_v"], 15.0 - expected_id)
        self.assertEqual(len(res["quadratic"]["candidate_roots"]), 2)
        self.assertPlotArraysValid(res)

    def test_ee04_dmosfet_fixed_bias_enhancement_default(self) -> None:
        res = fet_solver.solve_ee04()
        self.assertEqual(res["status"], fet_solver.STATUS_VALID_SATURATION)
        q = res["q_point"]
        self.assertClose(q["idq_ma"], 12.5)
        self.assertClose(q["vgsq_v"], 1.0)
        self.assertClose(q["vdsq_v"], 8.75)
        self.assertClose(q["vg_v"], 1.0)
        self.assertClose(q["vs_v"], 0.0)
        self.assertClose(q["vd_v"], 8.75)
        self.assertPlotArraysValid(res)

    def test_ee05_dmosfet_self_bias_default(self) -> None:
        res = fet_solver.solve_ee05()
        self.assertEqual(res["status"], fet_solver.STATUS_VALID_SATURATION)
        q = res["q_point"]
        self.assertClose(q["idq_ma"], 2.0)
        self.assertClose(q["vgsq_v"], -2.0)
        self.assertClose(q["vdsq_v"], 9.0)
        self.assertClose(q["vg_v"], 0.0)
        self.assertClose(q["vs_v"], 2.0)
        self.assertClose(q["vd_v"], 11.0)
        self.assertPlotArraysValid(res)

    def test_ee06_dmosfet_voltage_divider_enhancement_default(self) -> None:
        res = fet_solver.solve_ee06()
        self.assertEqual(res["status"], fet_solver.STATUS_VALID_SATURATION)
        expected_id = (2.4 - math.sqrt(3.8)) / 0.04
        expected_vgs = 3.0 - 0.2 * expected_id
        expected_vds = 15.0 - 0.7 * expected_id
        self.assertGreater(expected_vgs, 0.0)
        q = res["q_point"]
        self.assertClose(q["idq_ma"], expected_id)
        self.assertClose(q["vgsq_v"], expected_vgs)
        self.assertClose(q["vdsq_v"], expected_vds)
        self.assertClose(q["vg_v"], 3.0)
        self.assertClose(q["vs_v"], 0.2 * expected_id)
        self.assertClose(q["vd_v"], 15.0 - 0.5 * expected_id)
        self.assertPlotArraysValid(res)

    def test_ee07_emosfet_fixed_bias_default(self) -> None:
        res = fet_solver.solve_ee07()
        self.assertEqual(res["status"], fet_solver.STATUS_VALID_SATURATION)
        q = res["q_point"]
        self.assertClose(q["idq_ma"], 4.0)
        self.assertClose(q["vgsq_v"], 4.0)
        self.assertClose(q["vdsq_v"], 7.0)
        self.assertClose(q["vg_v"], 4.0)
        self.assertClose(q["vs_v"], 0.0)
        self.assertClose(q["vd_v"], 7.0)
        self.assertPlotArraysValid(res)

    def test_ee08_emosfet_voltage_divider_default(self) -> None:
        res = fet_solver.solve_ee08()
        self.assertEqual(res["status"], fet_solver.STATUS_VALID_SATURATION)
        q = res["q_point"]
        self.assertClose(q["idq_ma"], 2.0)
        self.assertClose(q["vgsq_v"], 4.0)
        self.assertClose(q["vdsq_v"], 10.0)
        self.assertClose(q["vg_v"], 5.0)
        self.assertClose(q["vs_v"], 1.0)
        self.assertClose(q["vd_v"], 11.0)
        roots = res["quadratic"]["candidate_roots"]
        self.assertEqual(len(roots), 2)
        self.assertEqual(sum(1 for r in roots if r["accepted"]), 1)
        self.assertPlotArraysValid(res)

    def test_ee09_emosfet_drain_feedback_default(self) -> None:
        res = fet_solver.solve_ee09()
        self.assertEqual(res["status"], fet_solver.STATUS_VALID_SATURATION)
        q = res["q_point"]
        self.assertClose(q["idq_ma"], 4.0)
        self.assertClose(q["vgsq_v"], 4.0)
        self.assertClose(q["vdsq_v"], 4.0)
        self.assertClose(q["vg_v"], 4.0)
        self.assertClose(q["vs_v"], 0.0)
        self.assertClose(q["vd_v"], 4.0)
        roots = res["quadratic"]["candidate_roots"]
        self.assertEqual(len(roots), 2)
        self.assertEqual(sum(1 for r in roots if r["accepted"]), 1)
        self.assertPlotArraysValid(res)


class TestFetSolverEdgeCases(unittest.TestCase):
    def test_low_vdd_non_saturation_warning(self) -> None:
        res = fet_solver.solve_case("EE02", vdd=6.0)
        self.assertEqual(res["status"], fet_solver.STATUS_WARNING_NON_SATURATION)
        self.assertAlmostEqual(res["q_point"]["idq_ma"], 2.0, places=4)
        self.assertAlmostEqual(res["q_point"]["vdsq_v"], 0.0, places=4)
        self.assertFalse(res["q_point"]["saturated"])

    def test_emosfet_cutoff(self) -> None:
        res = fet_solver.solve_case("EE07", vg=1.5)
        self.assertEqual(res["status"], fet_solver.STATUS_CUTOFF)
        self.assertEqual(res["q_point"]["idq_ma"], 0.0)
        self.assertEqual(res["q_point"]["vgsq_v"], 1.5)
        self.assertEqual(res["q_point"]["vdsq_v"], 15.0)

    def test_jfet_cutoff(self) -> None:
        res = fet_solver.solve_case("EE01", vg=-5.0)
        self.assertEqual(res["status"], fet_solver.STATUS_CUTOFF)
        self.assertEqual(res["q_point"]["idq_ma"], 0.0)
        self.assertEqual(res["q_point"]["vgsq_v"], -5.0)

    def test_jfet_forward_biased_gate_rejected(self) -> None:
        res = fet_solver.solve_case("EE01", vg=1.0)
        self.assertEqual(res["status"], fet_solver.STATUS_WARNING_MODEL_LIMIT)
        self.assertIsNone(res["q_point"]["idq_ma"])

    def test_jfet_voltage_divider_forward_biased_gate_rejected(self) -> None:
        # VG = 15 * 400 / 500 = 12 V; VG / RS = 12 mA > IDSS (8 mA) => VGS > 0
        res = fet_solver.solve_case("EE03", r1=100.0, r2=400.0, rs=1.0)
        self.assertEqual(res["status"], fet_solver.STATUS_WARNING_MODEL_LIMIT)
        self.assertIsNone(res["q_point"]["idq_ma"])

    def test_invalid_inputs_return_error(self) -> None:
        bad_calls = [
            ("EE01", {"vdd": float("nan")}),
            ("EE01", {"rd": -1.0}),
            ("EE02", {"rs": -0.1}),
            ("EE02", {"vdd": 0.0}),
            ("EE02", {"idss": 0.0}),
            ("EE02", {"vp": 4.0}),
            ("EE02", {"vp": 0.0}),
            ("EE03", {"r1": -10.0}),
            ("EE03", {"r1": 0.0, "r2": 0.0}),
            ("EE07", {"k": 0.0}),
            ("EE07", {"vt": 0.0}),
            ("EE07", {"vg": True}),
            ("EE99", {}),
        ]
        for case_id, params in bad_calls:
            with self.subTest(case_id=case_id, params=params):
                res = fet_solver.solve_case(case_id, **params)
                self.assertEqual(res["status"], fet_solver.STATUS_ERROR)
                self.assertTrue(res["errors"])


if __name__ == "__main__":
    unittest.main()
