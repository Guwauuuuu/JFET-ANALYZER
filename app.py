"""Flask Web UI for the Lab 06 FET Bias & Q-Point Analyzer.

Serves the single-page UI at "/" and exposes:
- GET  /api/cases   -> metadata/defaults for EE01-EE09
- POST /api/analyze -> runs src/fet_solver.py for the selected device/bias/case
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
SRC_DIR = BASE_DIR / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

import fet_solver  # noqa: E402

app = Flask(__name__)
app.json.sort_keys = False

DEVICE_LABELS = {
    "JFET": "N-channel JFET",
    "D_MOSFET": "N-channel d-MOSFET (depletion)",
    "E_MOSFET": "N-channel e-MOSFET (enhancement)",
}

TOPOLOGY_LABELS = {
    "FIXED_BIAS": "Fixed Bias",
    "SELF_BIAS": "Self-Bias",
    "VOLTAGE_DIVIDER": "Voltage Divider",
    "DRAIN_FEEDBACK": "Drain Feedback",
}

DEVICE_TOPOLOGY_TO_CASE = {
    ("JFET", "FIXED_BIAS"): "EE01",
    ("JFET", "SELF_BIAS"): "EE02",
    ("JFET", "VOLTAGE_DIVIDER"): "EE03",
    ("D_MOSFET", "FIXED_BIAS"): "EE04",
    ("D_MOSFET", "SELF_BIAS"): "EE05",
    ("D_MOSFET", "VOLTAGE_DIVIDER"): "EE06",
    ("E_MOSFET", "FIXED_BIAS"): "EE07",
    ("E_MOSFET", "VOLTAGE_DIVIDER"): "EE08",
    ("E_MOSFET", "DRAIN_FEEDBACK"): "EE09",
}


def _normalize_token(value: Any) -> str:
    return str(value).strip().upper().replace("-", "_").replace(" ", "_")


def _empty_plots() -> dict[str, Any]:
    return {
        "transfer_curve": {"vgs_v": [], "id_ma": []},
        "bias_line": {"vgs_v": [], "id_ma": []},
        "drain_load_line": {"vds_v": [], "id_ma": []},
        "q_point": {"vgs_v": None, "id_ma": None, "vds_v": None},
    }


def _error_payload(
    message: str,
    *,
    case_id: str = "",
    case_name: str = "Unsupported Request",
    device_type: str = "",
    topology: str = "",
    inputs: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Return a solver-compatible ERROR payload for API-level failures."""
    return {
        "case_id": case_id,
        "case_name": case_name,
        "device_type": device_type,
        "topology": topology,
        "status": fet_solver.STATUS_ERROR,
        "message": message,
        "warnings": [],
        "errors": [message],
        "inputs": inputs or {},
        "quadratic": {
            "applicable": False,
            "a": None,
            "b": None,
            "c": None,
            "discriminant": None,
            "candidate_roots": [],
            "selected_root_id_ma": None,
        },
        "q_point": {
            "idq_ma": None,
            "vgsq_v": None,
            "vdsq_v": None,
            "vg_v": None,
            "vs_v": None,
            "vd_v": None,
            "vds_sat_v": None,
            "saturated": None,
        },
        "equation_steps": [],
        "plots": _empty_plots(),
    }


def _extract_params(payload: dict[str, Any]) -> dict[str, Any]:
    if "params" in payload:
        params = payload["params"]
        if params is None:
            return {}
        if not isinstance(params, dict):
            raise ValueError("'params' must be a JSON object of input parameters")
        return dict(params)
    excluded = {"case_id", "device_type", "topology"}
    return {key: value for key, value in payload.items() if key not in excluded}


def _case_catalog() -> list[dict[str, Any]]:
    catalog: list[dict[str, Any]] = []
    for case_id in sorted(fet_solver.CASE_DEFINITIONS):
        case = fet_solver.CASE_DEFINITIONS[case_id]
        catalog.append(
            {
                "case_id": case["case_id"],
                "name": case["name"],
                "device_type": case["device_type"],
                "device_label": DEVICE_LABELS[case["device_type"]],
                "topology": case["topology"],
                "topology_label": TOPOLOGY_LABELS[case["topology"]],
                "defaults": dict(case["defaults"]),
            }
        )
    return catalog


@app.after_request
def _disable_api_caching(response: Any) -> Any:
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response


@app.get("/")
def index() -> str:
    return render_template("index.html")


@app.get("/api/cases")
def api_cases() -> Any:
    return jsonify(
        {
            "cases": _case_catalog(),
            "device_labels": DEVICE_LABELS,
            "topology_labels": TOPOLOGY_LABELS,
            "mapping": [
                {
                    "device_type": device,
                    "topology": topology,
                    "case_id": case_id,
                }
                for (device, topology), case_id in DEVICE_TOPOLOGY_TO_CASE.items()
            ],
        }
    )


@app.post("/api/analyze")
def api_analyze() -> Any:
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return (
            jsonify(
                _error_payload(
                    "Request body must be a JSON object containing 'case_id' or 'device_type' + 'topology'."
                )
            ),
            400,
        )

    try:
        raw_params = _extract_params(payload)
    except ValueError as exc:
        return jsonify(_error_payload(str(exc))), 400

    requested_case = payload.get("case_id")
    if requested_case is not None and str(requested_case).strip() != "":
        normalized_case = str(requested_case).strip().upper()
        result = fet_solver.solve_case(normalized_case, raw_params)
        status_code = 400 if result["status"] == fet_solver.STATUS_ERROR else 200
        return jsonify(result), status_code

    device_raw = payload.get("device_type")
    topology_raw = payload.get("topology")
    if device_raw is None or topology_raw is None:
        return (
            jsonify(
                _error_payload(
                    "Provide 'case_id' (EE01-EE09) or both 'device_type' and 'topology'."
                )
            ),
            400,
        )

    device = _normalize_token(device_raw)
    topology = _normalize_token(topology_raw)

    if device == "E_MOSFET" and topology == "SELF_BIAS":
        return (
            jsonify(
                _error_payload(
                    "e-MOSFET Self-Bias is not typical and is not supported in EE01-EE09 "
                    "(an enhancement MOSFET needs VGS > VT > 0, which self-bias cannot provide). "
                    "Choose Fixed Bias, Voltage Divider, or Drain Feedback.",
                    device_type=device,
                    topology=topology,
                    inputs=raw_params,
                )
            ),
            400,
        )

    case_id = DEVICE_TOPOLOGY_TO_CASE.get((device, topology))
    if case_id is None:
        supported = ", ".join(
            f"{dev} + {top.replace('_', ' ').title()}"
            for (dev, top) in DEVICE_TOPOLOGY_TO_CASE
        )
        return (
            jsonify(
                _error_payload(
                    f"Bias combination {device} + {topology} is not part of EE01-EE09. "
                    f"Supported combinations: {supported}.",
                    device_type=device,
                    topology=topology,
                    inputs=raw_params,
                )
            ),
            400,
        )

    result = fet_solver.solve_case(case_id, raw_params)
    status_code = 400 if result["status"] == fet_solver.STATUS_ERROR else 200
    return jsonify(result), status_code


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
