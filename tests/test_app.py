"""Flask API tests for Lab 06 Web UI."""

from __future__ import annotations

import math
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import app as web_app  # noqa: E402


class TestFetApp(unittest.TestCase):
    def setUp(self) -> None:
        web_app.app.config.update(TESTING=True)
        self.client = web_app.app.test_client()

    def test_index_serves_ui(self) -> None:
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        html = response.get_data(as_text=True)
        self.assertIn("FET Bias", html)
        self.assertIn("static/app.js", html)
        self.assertIn("static/style.css", html)
        self.assertIn("schematic", html.lower())

    def test_cases_endpoint_returns_nine_cases(self) -> None:
        response = self.client.get("/api/cases")
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(len(data["cases"]), 9)
        ids = [case["case_id"] for case in data["cases"]]
        self.assertEqual(ids, [f"EE0{i}" for i in range(1, 10)])
        ee01 = data["cases"][0]
        self.assertEqual(ee01["device_type"], "JFET")
        self.assertEqual(ee01["topology"], "FIXED_BIAS")
        self.assertEqual(ee01["defaults"]["vdd"], 15.0)
        self.assertEqual(ee01["defaults"]["vp"], -4.0)

    def test_analyze_ee02_default_real_solution(self) -> None:
        response = self.client.post("/api/analyze", json={"case_id": "EE02"})
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data["status"], "VALID_SATURATION")
        q = data["q_point"]
        self.assertAlmostEqual(q["idq_ma"], 2.0, places=4)
        self.assertAlmostEqual(q["vgsq_v"], -2.0, places=4)
        self.assertAlmostEqual(q["vdsq_v"], 9.0, places=4)
        self.assertAlmostEqual(q["vg_v"], 0.0, places=4)
        self.assertAlmostEqual(q["vs_v"], 2.0, places=4)
        self.assertAlmostEqual(q["vd_v"], 11.0, places=4)
        self.assertTrue(data["equation_steps"])
        plots = data["plots"]
        self.assertGreaterEqual(len(plots["transfer_curve"]["vgs_v"]), 2)
        self.assertGreaterEqual(len(plots["bias_line"]["vgs_v"]), 2)
        self.assertGreaterEqual(len(plots["drain_load_line"]["vds_v"]), 2)
        self.assertEqual(plots["q_point"]["id_ma"], q["idq_ma"])
        self.assertIn("no-store", response.headers.get("Cache-Control", ""))

    def test_analyze_parameter_override_low_vdd_warning(self) -> None:
        response = self.client.post(
            "/api/analyze",
            json={"case_id": "EE02", "params": {"vdd": 6.0}},
        )
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data["status"], "WARNING_NON_SATURATION")
        self.assertAlmostEqual(data["q_point"]["vdsq_v"], 0.0, places=4)
        self.assertFalse(data["q_point"]["saturated"])

    def test_analyze_device_topology_mapping_to_ee08(self) -> None:
        response = self.client.post(
            "/api/analyze",
            json={
                "device_type": "E_MOSFET",
                "topology": "VOLTAGE_DIVIDER",
                "params": {"vdd": 15, "rd": 2, "rs": 0.5, "vt": 2, "k": 0.5, "r1": 200, "r2": 100},
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data["case_id"], "EE08")
        self.assertEqual(data["device_type"], "E_MOSFET")
        self.assertEqual(data["status"], "VALID_SATURATION")
        self.assertAlmostEqual(data["q_point"]["idq_ma"], 2.0, places=4)

    def test_emosfet_self_bias_is_rejected_as_not_supported(self) -> None:
        response = self.client.post(
            "/api/analyze",
            json={"device_type": "E_MOSFET", "topology": "SELF_BIAS"},
        )
        self.assertEqual(response.status_code, 400)
        data = response.get_json()
        self.assertEqual(data["status"], "ERROR")
        self.assertIn("not typical", data["message"].lower())
        self.assertIn("not supported", data["message"].lower())

    def test_unsupported_device_topology_combo(self) -> None:
        response = self.client.post(
            "/api/analyze",
            json={"device_type": "JFET", "topology": "DRAIN_FEEDBACK"},
        )
        self.assertEqual(response.status_code, 400)
        data = response.get_json()
        self.assertEqual(data["status"], "ERROR")

    def test_jfet_forward_biased_gate_returns_model_limit_warning(self) -> None:
        response = self.client.post(
            "/api/analyze",
            json={"case_id": "EE01", "params": {"vg": 1.0}},
        )
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data["status"], "WARNING_MODEL_LIMIT")
        self.assertIsNone(data["q_point"]["idq_ma"])
        self.assertIn("forward", data["message"].lower())

    def test_invalid_input_returns_400_error_payload(self) -> None:
        response = self.client.post(
            "/api/analyze",
            json={"case_id": "EE01", "params": {"vdd": -5, "vp": 4}},
        )
        self.assertEqual(response.status_code, 400)
        data = response.get_json()
        self.assertEqual(data["status"], "ERROR")
        self.assertTrue(data["errors"])
        self.assertIsNone(data["q_point"]["idq_ma"])

    def test_nan_input_returns_400_error_payload(self) -> None:
        # Build raw JSON containing NaN to verify strict finiteness rejection.
        response = self.client.post(
            "/api/analyze",
            data='{"case_id":"EE01","params":{"vdd":NaN}}',
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        data = response.get_json()
        self.assertEqual(data["status"], "ERROR")

    def test_unknown_case_and_non_object_payload(self) -> None:
        response = self.client.post("/api/analyze", json={"case_id": "EE99"})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["status"], "ERROR")

        response = self.client.post("/api/analyze", json=[1, 2, 3])
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["status"], "ERROR")


if __name__ == "__main__":
    unittest.main()
