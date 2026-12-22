"""Pure Python DC bias & Q-point solver for N-channel FETs (Lab 06 - Step 1).

Supports 9 N-channel DC bias cases (EE01-EE09) across JFET, d-MOSFET, and e-MOSFET.
Units are strictly consistent throughout:
- Voltage: V (VDD, VP, VT, VG, VS, VD, VGS, VDS)
- Resistance: kOhm (RD, RS, R1, R2, RG)
- Current: mA (IDSS, ID)
- e-MOSFET transconductance parameter: K in mA/V^2
"""

from __future__ import annotations

import math
from typing import Any

STATUS_VALID_SATURATION = "VALID_SATURATION"
STATUS_CUTOFF = "CUTOFF"
STATUS_WARNING_NON_SATURATION = "WARNING_NON_SATURATION"
STATUS_WARNING_MODEL_LIMIT = "WARNING_MODEL_LIMIT"
STATUS_ERROR = "ERROR"

TOLERANCE = 1e-9

DEVICE_JFET = "JFET"
DEVICE_D_MOSFET = "D_MOSFET"
DEVICE_E_MOSFET = "E_MOSFET"

TOPOLOGY_FIXED_BIAS = "FIXED_BIAS"
TOPOLOGY_SELF_BIAS = "SELF_BIAS"
TOPOLOGY_VOLTAGE_DIVIDER = "VOLTAGE_DIVIDER"
TOPOLOGY_DRAIN_FEEDBACK = "DRAIN_FEEDBACK"

CASE_DEFINITIONS: dict[str, dict[str, Any]] = {
    "EE01": {
        "case_id": "EE01",
        "name": "JFET Fixed Bias",
        "device_type": DEVICE_JFET,
        "topology": TOPOLOGY_FIXED_BIAS,
        "defaults": {"vdd": 15.0, "rd": 2.0, "rs": 0.0, "idss": 8.0, "vp": -4.0, "vg": -2.0},
    },
    "EE02": {
        "case_id": "EE02",
        "name": "JFET Self-Bias",
        "device_type": DEVICE_JFET,
        "topology": TOPOLOGY_SELF_BIAS,
        "defaults": {"vdd": 15.0, "rd": 2.0, "rs": 1.0, "idss": 8.0, "vp": -4.0},
    },
    "EE03": {
        "case_id": "EE03",
        "name": "JFET Voltage Divider",
        "device_type": DEVICE_JFET,
        "topology": TOPOLOGY_VOLTAGE_DIVIDER,
        "defaults": {"vdd": 15.0, "rd": 1.0, "rs": 1.0, "idss": 8.0, "vp": -4.0, "r1": 400.0, "r2": 100.0},
    },
    "EE04": {
        "case_id": "EE04",
        "name": "d-MOSFET Fixed Bias",
        "device_type": DEVICE_D_MOSFET,
        "topology": TOPOLOGY_FIXED_BIAS,
        "defaults": {"vdd": 15.0, "rd": 0.5, "rs": 0.0, "idss": 8.0, "vp": -4.0, "vg": 1.0},
    },
    "EE05": {
        "case_id": "EE05",
        "name": "d-MOSFET Self-Bias",
        "device_type": DEVICE_D_MOSFET,
        "topology": TOPOLOGY_SELF_BIAS,
        "defaults": {"vdd": 15.0, "rd": 2.0, "rs": 1.0, "idss": 8.0, "vp": -4.0},
    },
    "EE06": {
        "case_id": "EE06",
        "name": "d-MOSFET Voltage Divider",
        "device_type": DEVICE_D_MOSFET,
        "topology": TOPOLOGY_VOLTAGE_DIVIDER,
        "defaults": {"vdd": 15.0, "rd": 0.5, "rs": 0.2, "idss": 8.0, "vp": -4.0, "r1": 400.0, "r2": 100.0},
    },
    "EE07": {
        "case_id": "EE07",
        "name": "e-MOSFET Fixed Bias",
        "device_type": DEVICE_E_MOSFET,
        "topology": TOPOLOGY_FIXED_BIAS,
        "defaults": {"vdd": 15.0, "rd": 2.0, "rs": 0.0, "vt": 2.0, "k": 1.0, "vg": 4.0},
    },
    "EE08": {
        "case_id": "EE08",
        "name": "e-MOSFET Voltage Divider",
        "device_type": DEVICE_E_MOSFET,
        "topology": TOPOLOGY_VOLTAGE_DIVIDER,
        "defaults": {"vdd": 15.0, "rd": 2.0, "rs": 0.5, "vt": 2.0, "k": 0.5, "r1": 200.0, "r2": 100.0},
    },
    "EE09": {
        "case_id": "EE09",
        "name": "e-MOSFET Drain Feedback",
        "device_type": DEVICE_E_MOSFET,
        "topology": TOPOLOGY_DRAIN_FEEDBACK,
        "defaults": {"vdd": 12.0, "rd": 2.0, "rs": 0.0, "vt": 2.0, "k": 1.0, "rg": None},
    },
}


def _is_valid_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(float(value))


def _error_result(
    case_id: str,
    case_name: str,
    device_type: str,
    topology: str,
    inputs: dict[str, Any],
    errors: list[str],
) -> dict[str, Any]:
    return {
        "case_id": case_id,
        "case_name": case_name,
        "device_type": device_type,
        "topology": topology,
        "status": STATUS_ERROR,
        "message": "; ".join(errors),
        "warnings": [],
        "errors": errors,
        "inputs": inputs,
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
        "plots": {
            "transfer_curve": {"vgs_v": [], "id_ma": []},
            "bias_line": {"vgs_v": [], "id_ma": []},
            "drain_load_line": {"vds_v": [], "id_ma": []},
            "q_point": {"vgs_v": None, "id_ma": None, "vds_v": None},
        },
    }


def _validate_common_inputs(
    case_def: dict[str, Any],
    raw_inputs: dict[str, Any],
) -> tuple[dict[str, float | None], list[str]]:
    errors: list[str] = []
    cleaned: dict[str, float | None] = {}
    device_type = case_def["device_type"]
    topology = case_def["topology"]

    required_keys = ["vdd", "rd", "rs"]
    if device_type in (DEVICE_JFET, DEVICE_D_MOSFET):
        required_keys.extend(["idss", "vp"])
    else:
        required_keys.extend(["vt", "k"])

    if topology == TOPOLOGY_FIXED_BIAS:
        required_keys.append("vg")
    elif topology == TOPOLOGY_VOLTAGE_DIVIDER:
        required_keys.extend(["r1", "r2"])

    for key in required_keys:
        val = raw_inputs.get(key)
        if not _is_valid_number(val):
            errors.append(f"{key.upper()} must be a finite number")
        else:
            cleaned[key] = float(val)

    if topology == TOPOLOGY_DRAIN_FEEDBACK:
        rg_val = raw_inputs.get("rg")
        if rg_val is None:
            cleaned["rg"] = None
        elif not _is_valid_number(rg_val):
            errors.append("RG must be a finite number or None")
        else:
            cleaned["rg"] = float(rg_val)
            if cleaned["rg"] < 0:
                errors.append("RG must be >= 0 kOhm")

    if errors:
        return cleaned, errors

    if cleaned["vdd"] <= 0:  # type: ignore[operator]
        errors.append("VDD must be > 0 V")
    if cleaned["rd"] < 0:  # type: ignore[operator]
        errors.append("RD must be >= 0 kOhm")
    if cleaned["rs"] < 0:  # type: ignore[operator]
        errors.append("RS must be >= 0 kOhm")

    if device_type in (DEVICE_JFET, DEVICE_D_MOSFET):
        if cleaned["idss"] <= 0:  # type: ignore[operator]
            errors.append("IDSS must be > 0 mA")
        if cleaned["vp"] >= 0:  # type: ignore[operator]
            errors.append("VP must be < 0 V for an N-channel depletion device")
    else:
        if cleaned["k"] <= 0:  # type: ignore[operator]
            errors.append("K must be > 0 mA/V^2")
        if cleaned["vt"] <= 0:  # type: ignore[operator]
            errors.append("VT must be > 0 V for an N-channel e-MOSFET")

    if topology == TOPOLOGY_VOLTAGE_DIVIDER:
        r1 = cleaned["r1"]  # type: ignore[assignment]
        r2 = cleaned["r2"]  # type: ignore[assignment]
        if r1 < 0:  # type: ignore[operator]
            errors.append("R1 must be >= 0 kOhm")
        if r2 < 0:  # type: ignore[operator]
            errors.append("R2 must be >= 0 kOhm")
        if r1 + r2 <= 0:  # type: ignore[operator]
            errors.append("R1 + R2 must be > 0 kOhm")

    return cleaned, errors


def _solve_quadratic_roots(a: float, b: float, c: float) -> tuple[float, list[float]]:
    discriminant = b * b - 4.0 * a * c
    if discriminant < 0.0 and abs(discriminant) <= 1e-12:
        discriminant = 0.0
    if discriminant < 0.0:
        return discriminant, []
    sqrt_d = math.sqrt(discriminant)
    if b == 0.0:
        q = -0.5 * sqrt_d
    else:
        q = -0.5 * (b + math.copysign(sqrt_d, b))
    if q == 0.0:
        roots = [-b / (2.0 * a)]
    else:
        roots = [q / a, c / q]
    return discriminant, sorted(roots)


def _shockley_id(idss: float, vp: float, vgs: float) -> float:
    if vgs <= vp:
        return 0.0
    return idss * (1.0 - vgs / vp) ** 2


def _emosfet_id(k: float, vt: float, vgs: float) -> float:
    if vgs <= vt:
        return 0.0
    return k * (vgs - vt) ** 2


def _linspace(start: float, stop: float, count: int) -> list[float]:
    if count <= 1:
        return [start]
    step = (stop - start) / (count - 1)
    return [start + i * step for i in range(count)]


def _build_plots(
    device_type: str,
    topology: str,
    params: dict[str, float | None],
    vg_thev: float,
    idq: float | None,
    vgsq: float | None,
    vdsq: float | None,
    points: int = 101,
) -> dict[str, Any]:
    vdd = float(params["vdd"])  # type: ignore[arg-type]
    rd = float(params["rd"])  # type: ignore[arg-type]
    rs = float(params["rs"])  # type: ignore[arg-type]

    # 1. Transfer curve (VGS, ID)
    if device_type == DEVICE_JFET:
        vp = float(params["vp"])  # type: ignore[arg-type]
        idss = float(params["idss"])  # type: ignore[arg-type]
        vgs_min = min(vp, vgsq - 0.5) if vgsq is not None else vp
        vgs_max = 0.0
        tc_vgs = _linspace(vgs_min, vgs_max, points)
        tc_id = [_shockley_id(idss, vp, v) for v in tc_vgs]
    elif device_type == DEVICE_D_MOSFET:
        vp = float(params["vp"])  # type: ignore[arg-type]
        idss = float(params["idss"])  # type: ignore[arg-type]
        vgs_min = min(vp, vgsq - 0.5) if vgsq is not None else vp
        vgs_max = max(2.0, abs(vp) * 0.5, vg_thev + 0.5, (vgsq + 1.0) if vgsq is not None else 0.0)
        tc_vgs = _linspace(vgs_min, vgs_max, points)
        tc_id = [_shockley_id(idss, vp, v) for v in tc_vgs]
    else:
        vt = float(params["vt"])  # type: ignore[arg-type]
        k = float(params["k"])  # type: ignore[arg-type]
        vgs_min = min(0.0, vgsq - 0.5) if vgsq is not None else 0.0
        vgs_max = max(vt * 2.0, vg_thev + 0.5, (vgsq + 1.5) if vgsq is not None else vt * 2.0)
        if topology == TOPOLOGY_DRAIN_FEEDBACK:
            vgs_max = max(vgs_max, min(vdd, (vgsq + 2.0) if vgsq is not None else vdd))
        tc_vgs = _linspace(vgs_min, vgs_max, points)
        tc_id = [_emosfet_id(k, vt, v) for v in tc_vgs]

    id_plot_max = max(max(tc_id), (idq * 1.2) if idq is not None else 0.0, 1.0)

    # 2. Bias line (VGS, ID)
    if topology == TOPOLOGY_DRAIN_FEEDBACK:
        r_sum = rd + rs
        if r_sum == 0.0:
            bl_vgs = [vdd, vdd]
            bl_id = [0.0, id_plot_max]
        else:
            id_high = min(id_plot_max, max((vdd - vgs_min) / r_sum, (idq * 1.25) if idq is not None else 1.0))
            id_low = max(0.0, (vdd - vgs_max) / r_sum)
            if id_high <= id_low:
                id_low = 0.0
                id_high = max(id_plot_max, (idq * 1.2) if idq is not None else 1.0)
            bl_id = _linspace(id_low, id_high, 51)
            bl_vgs = [vdd - i * r_sum for i in bl_id]
    elif rs == 0.0:
        bl_vgs = [vg_thev, vg_thev]
        bl_id = [0.0, id_plot_max]
    else:
        id_high = min(id_plot_max, max((vg_thev - vgs_min) / rs, (idq * 1.25) if idq is not None else 1.0))
        if id_high <= 0.0:
            id_high = id_plot_max
        bl_id = _linspace(0.0, id_high, 51)
        bl_vgs = [vg_thev - i * rs for i in bl_id]

    # 3. DC Drain load line (VDS, ID)
    r_total = rd + rs
    if r_total == 0.0:
        dl_vds = [vdd, vdd]
        dl_id = [0.0, id_plot_max]
    else:
        id_short = vdd / r_total
        dl_vds = _linspace(0.0, vdd, 51)
        dl_id = [(vdd - vds) / r_total for vds in dl_vds]
        # Keep reference to intercept ID_sat_max = id_short cleanly
        _ = id_short

    return {
        "transfer_curve": {"vgs_v": tc_vgs, "id_ma": tc_id},
        "bias_line": {"vgs_v": bl_vgs, "id_ma": bl_id},
        "drain_load_line": {"vds_v": dl_vds, "id_ma": dl_id},
        "q_point": {"vgs_v": vgsq, "id_ma": idq, "vds_v": vdsq},
    }


def _solve_validated_case(case_def: dict[str, Any], params: dict[str, float | None]) -> dict[str, Any]:
    case_id = case_def["case_id"]
    case_name = case_def["name"]
    device_type = case_def["device_type"]
    topology = case_def["topology"]

    vdd = float(params["vdd"])  # type: ignore[arg-type]
    rd = float(params["rd"])  # type: ignore[arg-type]
    rs = float(params["rs"])  # type: ignore[arg-type]

    steps: list[str] = []
    warnings: list[str] = []

    # Determine gate Thevenin voltage / bias relation
    if topology == TOPOLOGY_FIXED_BIAS:
        vg_thev = float(params["vg"])  # type: ignore[arg-type]
        steps.append(f"Fixed bias gate supply: VG = {vg_thev:.4g} V.")
        if rs == 0.0:
            steps.append(f"Source grounded (RS = 0 kOhm), so VGS = VG = {vg_thev:.4g} V.")
        else:
            steps.append(f"Bias line: VGS = VG - ID * RS = {vg_thev:.4g} - {rs:.4g} * ID.")
    elif topology == TOPOLOGY_SELF_BIAS:
        vg_thev = 0.0
        steps.append("Self-bias gate via RG (IG ~ 0): VG = 0 V.")
        steps.append(f"Bias line: VGS = -ID * RS = -{rs:.4g} * ID.")
    elif topology == TOPOLOGY_VOLTAGE_DIVIDER:
        r1 = float(params["r1"])  # type: ignore[arg-type]
        r2 = float(params["r2"])  # type: ignore[arg-type]
        vg_thev = vdd * r2 / (r1 + r2)
        steps.append(
            f"Voltage divider gate voltage: VG = VDD * R2 / (R1 + R2) = "
            f"{vdd:.4g} * {r2:.4g} / ({r1:.4g} + {r2:.4g}) = {vg_thev:.4f} V."
        )
        steps.append(f"Bias line: VGS = VG - ID * RS = {vg_thev:.4f} - {rs:.4g} * ID.")
    else:  # TOPOLOGY_DRAIN_FEEDBACK
        vg_thev = vdd
        steps.append(
            "Drain feedback bias (RG connects D to G, IG ~ 0): "
            f"VG = VD = VDD - ID * RD = {vdd:.4g} - {rd:.4g} * ID."
        )
        steps.append(f"Bias line: VGS = VDD - ID * (RD + RS) = {vdd:.4g} - {rd + rs:.4g} * ID.")

    quadratic_info: dict[str, Any] = {
        "applicable": False,
        "a": None,
        "b": None,
        "c": None,
        "discriminant": None,
        "candidate_roots": [],
        "selected_root_id_ma": None,
    }

    # Solve by device type
    if device_type in (DEVICE_JFET, DEVICE_D_MOSFET):
        idss = float(params["idss"])  # type: ignore[arg-type]
        vp = float(params["vp"])  # type: ignore[arg-type]
        steps.append(f"Shockley transfer law: ID = {idss:.4g} * (1 - VGS / ({vp:.4g}))^2 mA.")

        # 1. Check JFET forward-bias gate model limit BEFORE running Shockley
        if device_type == DEVICE_JFET:
            if rs == 0.0 and vg_thev > TOLERANCE:
                msg = (
                    f"JFET gate is forward-biased (VGS = {vg_thev:.4f} V > 0 V); "
                    "Shockley model is invalid for VGS > 0 V."
                )
                warnings.append(msg)
                steps.append(f"Model limit reached: {msg}")
                return {
                    "case_id": case_id,
                    "case_name": case_name,
                    "device_type": device_type,
                    "topology": topology,
                    "status": STATUS_WARNING_MODEL_LIMIT,
                    "message": msg,
                    "warnings": warnings,
                    "errors": [],
                    "inputs": params,
                    "quadratic": quadratic_info,
                    "q_point": {
                        "idq_ma": None,
                        "vgsq_v": None,
                        "vdsq_v": None,
                        "vg_v": vg_thev,
                        "vs_v": None,
                        "vd_v": None,
                        "vds_sat_v": None,
                        "saturated": None,
                    },
                    "equation_steps": steps,
                    "plots": _build_plots(device_type, topology, params, vg_thev, None, None, None),
                }
            if rs > 0.0 and vg_thev > 0.0 and (vg_thev / rs) > idss + TOLERANCE:
                msg = (
                    f"Bias line gives ID(VGS=0) = VG/RS = {vg_thev / rs:.4f} mA > IDSS ({idss:.4g} mA), "
                    "forcing VGS > 0 V (forward-biased JFET gate); Shockley model does not apply."
                )
                warnings.append(msg)
                steps.append(f"Model limit reached: {msg}")
                return {
                    "case_id": case_id,
                    "case_name": case_name,
                    "device_type": device_type,
                    "topology": topology,
                    "status": STATUS_WARNING_MODEL_LIMIT,
                    "message": msg,
                    "warnings": warnings,
                    "errors": [],
                    "inputs": params,
                    "quadratic": quadratic_info,
                    "q_point": {
                        "idq_ma": None,
                        "vgsq_v": None,
                        "vdsq_v": None,
                        "vg_v": vg_thev,
                        "vs_v": None,
                        "vd_v": None,
                        "vds_sat_v": None,
                        "saturated": None,
                    },
                    "equation_steps": steps,
                    "plots": _build_plots(device_type, topology, params, vg_thev, None, None, None),
                }

        # 2. Cutoff check
        if vg_thev <= vp + TOLERANCE:
            idq = 0.0
            vgsq = vg_thev
            vs = 0.0
            vd = vdd
            vdsq = vdd
            vds_sat = vgsq - vp
            steps.append(
                f"Cutoff check: VG = {vg_thev:.4f} V <= VP = {vp:.4g} V, so IDQ = 0.0000 mA."
            )
            steps.append(
                f"Node voltages in cutoff: VG = {vg_thev:.4f} V, VS = 0.0000 V, "
                f"VD = VDD = {vd:.4f} V, VDSQ = {vdsq:.4f} V."
            )
            return {
                "case_id": case_id,
                "case_name": case_name,
                "device_type": device_type,
                "topology": topology,
                "status": STATUS_CUTOFF,
                "message": f"Device is in cutoff (VGSQ = {vgsq:.4f} V <= VP = {vp:.4g} V).",
                "warnings": warnings,
                "errors": [],
                "inputs": params,
                "quadratic": quadratic_info,
                "q_point": {
                    "idq_ma": idq,
                    "vgsq_v": vgsq,
                    "vdsq_v": vdsq,
                    "vg_v": vg_thev,
                    "vs_v": vs,
                    "vd_v": vd,
                    "vds_sat_v": vds_sat,
                    "saturated": False,
                },
                "equation_steps": steps,
                "plots": _build_plots(device_type, topology, params, vg_thev, idq, vgsq, vdsq),
            }

        # 3. Direct evaluation (RS == 0) vs Quadratic (RS > 0)
        if rs == 0.0:
            vgsq = vg_thev
            idq = idss * (1.0 - vgsq / vp) ** 2
            steps.append(
                f"Direct substitution (RS = 0): IDQ = {idss:.4g} * (1 - ({vgsq:.4f}) / ({vp:.4g}))^2 = {idq:.4f} mA."
            )
            quadratic_info["candidate_roots"] = [
                {
                    "id_ma": idq,
                    "vgs_v": vgsq,
                    "accepted": True,
                    "reason": "Direct solution (RS = 0 kOhm); VGS within valid range.",
                }
            ]
            quadratic_info["selected_root_id_ma"] = idq
        else:
            alpha = 1.0 - vg_thev / vp
            beta = rs / (-vp)
            a = idss * beta * beta
            b = -(2.0 * idss * alpha * beta + 1.0)
            c = idss * alpha * alpha
            discriminant, roots = _solve_quadratic_roots(a, b, c)

            steps.append(
                f"Substitute VGS = {vg_thev:.4f} - {rs:.4g}*ID into Shockley equation: "
                f"({a:.6g})*ID^2 + ({b:.6g})*ID + ({c:.6g}) = 0 (discriminant = {discriminant:.6g})."
            )

            candidates: list[dict[str, Any]] = []
            accepted_roots: list[tuple[float, float]] = []
            for r in roots:
                vgs_r = vg_thev - r * rs
                in_id_range = r >= -TOLERANCE
                above_vp = vgs_r >= vp - TOLERANCE
                below_zero_if_jfet = True if device_type == DEVICE_D_MOSFET else (vgs_r <= TOLERANCE)
                if in_id_range and above_vp and below_zero_if_jfet:
                    reason = (
                        f"Accepted: ID = {r:.4f} mA >= 0 and VGS = {vgs_r:.4f} V satisfies "
                        + ("VP <= VGS <= 0." if device_type == DEVICE_JFET else "VGS >= VP.")
                    )
                    candidates.append({"id_ma": max(0.0, r), "vgs_v": vgs_r, "accepted": True, "reason": reason})
                    accepted_roots.append((max(0.0, r), vgs_r))
                else:
                    if not in_id_range:
                        why = f"ID = {r:.4f} mA < 0"
                    elif not above_vp:
                        why = f"VGS = {vgs_r:.4f} V < VP ({vp:.4g} V)"
                    else:
                        why = f"VGS = {vgs_r:.4f} V > 0 V (forward-biased JFET gate)"
                    candidates.append(
                        {"id_ma": r, "vgs_v": vgs_r, "accepted": False, "reason": f"Rejected spurious root: {why}."}
                    )

            quadratic_info = {
                "applicable": True,
                "a": a,
                "b": b,
                "c": c,
                "discriminant": discriminant,
                "candidate_roots": candidates,
                "selected_root_id_ma": accepted_roots[0][0] if len(accepted_roots) == 1 else None,
            }

            if len(accepted_roots) != 1:
                msg = "Could not isolate a unique physical root in the valid conduction range."
                return _error_result(case_id, case_name, device_type, topology, params, [msg])

            idq, vgsq = accepted_roots[0]
            for cand in candidates:
                steps.append(f"Root ID = {cand['id_ma']:.4f} mA (VGS = {cand['vgs_v']:.4f} V): {cand['reason']}")

        vs = idq * rs
        vd = vdd - idq * rd
        vdsq = vdd - idq * (rd + rs)
        vds_sat = vgsq - vp
        saturated = vdsq >= vds_sat - TOLERANCE

        steps.append(
            f"Node voltages: VG = {vg_thev:.4f} V, VS = IDQ*RS = {vs:.4f} V, "
            f"VD = VDD - IDQ*RD = {vd:.4f} V, VDSQ = VDD - IDQ*(RD+RS) = {vdsq:.4f} V."
        )
        steps.append(
            f"Saturation check: VDSQ ({vdsq:.4f} V) {'>=' if saturated else '<'} "
            f"VGSQ - VP ({vgsq:.4f} - ({vp:.4g}) = {vds_sat:.4f} V)."
        )

    else:
        # e-MOSFET: ID = K * (VGS - VT)^2
        vt = float(params["vt"])  # type: ignore[arg-type]
        k = float(params["k"])  # type: ignore[arg-type]
        steps.append(f"e-MOSFET square-law: ID = {k:.4g} * (VGS - {vt:.4g})^2 mA (for VGS > VT).")

        r_bias = (rd + rs) if topology == TOPOLOGY_DRAIN_FEEDBACK else rs
        v_open = vdd if topology == TOPOLOGY_DRAIN_FEEDBACK else vg_thev

        # 1. Cutoff check
        if v_open <= vt + TOLERANCE:
            idq = 0.0
            vgsq = v_open
            vs = 0.0
            vd = vdd
            vg = vdd if topology == TOPOLOGY_DRAIN_FEEDBACK else vg_thev
            vdsq = vdd
            vds_sat = max(0.0, vgsq - vt)
            steps.append(f"Cutoff check: VGS(ID=0) = {v_open:.4f} V <= VT = {vt:.4g} V, so IDQ = 0.0000 mA.")
            steps.append(
                f"Node voltages in cutoff: VG = {vg:.4f} V, VS = 0.0000 V, VD = {vd:.4f} V, VDSQ = {vdsq:.4f} V."
            )
            return {
                "case_id": case_id,
                "case_name": case_name,
                "device_type": device_type,
                "topology": topology,
                "status": STATUS_CUTOFF,
                "message": f"e-MOSFET is in cutoff (VGSQ = {vgsq:.4f} V <= VT = {vt:.4g} V).",
                "warnings": warnings,
                "errors": [],
                "inputs": params,
                "quadratic": quadratic_info,
                "q_point": {
                    "idq_ma": idq,
                    "vgsq_v": vgsq,
                    "vdsq_v": vdsq,
                    "vg_v": vg,
                    "vs_v": vs,
                    "vd_v": vd,
                    "vds_sat_v": vds_sat,
                    "saturated": False,
                },
                "equation_steps": steps,
                "plots": _build_plots(device_type, topology, params, vg_thev, idq, vgsq, vdsq),
            }

        # 2. Direct (r_bias == 0) vs Quadratic (r_bias > 0)
        if r_bias == 0.0:
            vgsq = v_open
            idq = k * (vgsq - vt) ** 2
            steps.append(
                f"Direct substitution (R_bias = 0): IDQ = {k:.4g} * ({vgsq:.4f} - {vt:.4g})^2 = {idq:.4f} mA."
            )
            quadratic_info["candidate_roots"] = [
                {
                    "id_ma": idq,
                    "vgs_v": vgsq,
                    "accepted": True,
                    "reason": "Direct solution (zero feedback resistance); VGS > VT.",
                }
            ]
            quadratic_info["selected_root_id_ma"] = idq
        else:
            v_ov0 = v_open - vt
            a = k * r_bias * r_bias
            b = -(2.0 * k * v_ov0 * r_bias + 1.0)
            c = k * v_ov0 * v_ov0
            discriminant, roots = _solve_quadratic_roots(a, b, c)

            steps.append(
                f"Substitute VGS = {v_open:.4f} - {r_bias:.4g}*ID into square-law: "
                f"({a:.6g})*ID^2 + ({b:.6g})*ID + ({c:.6g}) = 0 (discriminant = {discriminant:.6g})."
            )

            candidates = []
            accepted_roots = []
            for r in roots:
                vgs_r = v_open - r * r_bias
                if r >= -TOLERANCE and vgs_r >= vt - TOLERANCE:
                    reason = f"Accepted: ID = {r:.4f} mA >= 0 and VGS = {vgs_r:.4f} V > VT ({vt:.4g} V)."
                    candidates.append({"id_ma": max(0.0, r), "vgs_v": vgs_r, "accepted": True, "reason": reason})
                    accepted_roots.append((max(0.0, r), vgs_r))
                else:
                    why = f"ID = {r:.4f} mA < 0" if r < -TOLERANCE else f"VGS = {vgs_r:.4f} V < VT ({vt:.4g} V)"
                    candidates.append(
                        {"id_ma": r, "vgs_v": vgs_r, "accepted": False, "reason": f"Rejected spurious root: {why}."}
                    )

            quadratic_info = {
                "applicable": True,
                "a": a,
                "b": b,
                "c": c,
                "discriminant": discriminant,
                "candidate_roots": candidates,
                "selected_root_id_ma": accepted_roots[0][0] if len(accepted_roots) == 1 else None,
            }

            if len(accepted_roots) != 1:
                msg = "Could not isolate a unique physical root with VGS > VT."
                return _error_result(case_id, case_name, device_type, topology, params, [msg])

            idq, vgsq = accepted_roots[0]
            for cand in candidates:
                steps.append(f"Root ID = {cand['id_ma']:.4f} mA (VGS = {cand['vgs_v']:.4f} V): {cand['reason']}")

        vs = idq * rs
        vd = vdd - idq * rd
        vg = vd if topology == TOPOLOGY_DRAIN_FEEDBACK else vg_thev
        vdsq = vdd - idq * (rd + rs)
        vds_sat = vgsq - vt
        saturated = vdsq >= vds_sat - TOLERANCE

        steps.append(
            f"Node voltages: VG = {vg:.4f} V, VS = IDQ*RS = {vs:.4f} V, "
            f"VD = VDD - IDQ*RD = {vd:.4f} V, VDSQ = VDD - IDQ*(RD+RS) = {vdsq:.4f} V."
        )
        steps.append(
            f"Saturation check: VDSQ ({vdsq:.4f} V) {'>=' if saturated else '<'} "
            f"VGSQ - VT ({vgsq:.4f} - {vt:.4g} = {vds_sat:.4f} V)."
        )

    vg_final = vd if topology == TOPOLOGY_DRAIN_FEEDBACK else vg_thev
    if saturated:
        status = STATUS_VALID_SATURATION
        message = "Valid Q-point in saturation region."
    else:
        status = STATUS_WARNING_NON_SATURATION
        message = (
            f"Non-saturation warning: VDSQ ({vdsq:.4f} V) < VDS(sat) ({vds_sat:.4f} V); "
            "device is not in saturation (ohmic/triode region), so saturation square-law Q-point is unconfirmed."
        )
        warnings.append(message)

    return {
        "case_id": case_id,
        "case_name": case_name,
        "device_type": device_type,
        "topology": topology,
        "status": status,
        "message": message,
        "warnings": warnings,
        "errors": [],
        "inputs": params,
        "quadratic": quadratic_info,
        "q_point": {
            "idq_ma": idq,
            "vgsq_v": vgsq,
            "vdsq_v": vdsq,
            "vg_v": vg_final,
            "vs_v": vs,
            "vd_v": vd,
            "vds_sat_v": vds_sat,
            "saturated": saturated,
        },
        "equation_steps": steps,
        "plots": _build_plots(device_type, topology, params, vg_thev, idq, vgsq, vdsq),
    }


def solve_case(case_id: str, params: dict[str, Any] | None = None, **kwargs: Any) -> dict[str, Any]:
    """Solve any of the 9 supported DC bias cases (EE01-EE09).

    Parameters not specified fall back to that case's standard defaults.
    Keys are matched case-insensitively (e.g., 'vdd' or 'VDD').
    """
    normalized_id = str(case_id).strip().upper()
    if normalized_id not in CASE_DEFINITIONS:
        return _error_result(
            normalized_id,
            "Unknown Case",
            "UNKNOWN",
            "UNKNOWN",
            {},
            [f"Unsupported case_id '{case_id}'. Expected one of {', '.join(sorted(CASE_DEFINITIONS))}."],
        )

    case_def = CASE_DEFINITIONS[normalized_id]
    merged: dict[str, Any] = dict(case_def["defaults"])
    if params:
        for key, value in params.items():
            merged[str(key).strip().lower()] = value
    for key, value in kwargs.items():
        merged[str(key).strip().lower()] = value

    cleaned, errors = _validate_common_inputs(case_def, merged)
    if errors:
        return _error_result(
            case_def["case_id"],
            case_def["name"],
            case_def["device_type"],
            case_def["topology"],
            merged,
            errors,
        )

    return _solve_validated_case(case_def, cleaned)


def solve_ee01(
    vdd: float = 15.0,
    rd: float = 2.0,
    rs: float = 0.0,
    idss: float = 8.0,
    vp: float = -4.0,
    vg: float = -2.0,
) -> dict[str, Any]:
    """EE01: N-channel JFET Fixed Bias."""
    return solve_case("EE01", vdd=vdd, rd=rd, rs=rs, idss=idss, vp=vp, vg=vg)


def solve_ee02(
    vdd: float = 15.0,
    rd: float = 2.0,
    rs: float = 1.0,
    idss: float = 8.0,
    vp: float = -4.0,
) -> dict[str, Any]:
    """EE02: N-channel JFET Self-Bias."""
    return solve_case("EE02", vdd=vdd, rd=rd, rs=rs, idss=idss, vp=vp)


def solve_ee03(
    vdd: float = 15.0,
    rd: float = 1.0,
    rs: float = 1.0,
    idss: float = 8.0,
    vp: float = -4.0,
    r1: float = 400.0,
    r2: float = 100.0,
) -> dict[str, Any]:
    """EE03: N-channel JFET Voltage Divider Bias."""
    return solve_case("EE03", vdd=vdd, rd=rd, rs=rs, idss=idss, vp=vp, r1=r1, r2=r2)


def solve_ee04(
    vdd: float = 15.0,
    rd: float = 0.5,
    rs: float = 0.0,
    idss: float = 8.0,
    vp: float = -4.0,
    vg: float = 1.0,
) -> dict[str, Any]:
    """EE04: N-channel d-MOSFET Fixed Bias."""
    return solve_case("EE04", vdd=vdd, rd=rd, rs=rs, idss=idss, vp=vp, vg=vg)


def solve_ee05(
    vdd: float = 15.0,
    rd: float = 2.0,
    rs: float = 1.0,
    idss: float = 8.0,
    vp: float = -4.0,
) -> dict[str, Any]:
    """EE05: N-channel d-MOSFET Self-Bias."""
    return solve_case("EE05", vdd=vdd, rd=rd, rs=rs, idss=idss, vp=vp)


def solve_ee06(
    vdd: float = 15.0,
    rd: float = 0.5,
    rs: float = 0.2,
    idss: float = 8.0,
    vp: float = -4.0,
    r1: float = 400.0,
    r2: float = 100.0,
) -> dict[str, Any]:
    """EE06: N-channel d-MOSFET Voltage Divider Bias."""
    return solve_case("EE06", vdd=vdd, rd=rd, rs=rs, idss=idss, vp=vp, r1=r1, r2=r2)


def solve_ee07(
    vdd: float = 15.0,
    rd: float = 2.0,
    rs: float = 0.0,
    vt: float = 2.0,
    k: float = 1.0,
    vg: float = 4.0,
) -> dict[str, Any]:
    """EE07: N-channel e-MOSFET Fixed Bias."""
    return solve_case("EE07", vdd=vdd, rd=rd, rs=rs, vt=vt, k=k, vg=vg)


def solve_ee08(
    vdd: float = 15.0,
    rd: float = 2.0,
    rs: float = 0.5,
    vt: float = 2.0,
    k: float = 0.5,
    r1: float = 200.0,
    r2: float = 100.0,
) -> dict[str, Any]:
    """EE08: N-channel e-MOSFET Voltage Divider Bias."""
    return solve_case("EE08", vdd=vdd, rd=rd, rs=rs, vt=vt, k=k, r1=r1, r2=r2)


def solve_ee09(
    vdd: float = 12.0,
    rd: float = 2.0,
    rs: float = 0.0,
    vt: float = 2.0,
    k: float = 1.0,
    rg: float | None = None,
) -> dict[str, Any]:
    """EE09: N-channel e-MOSFET Drain Feedback Bias."""
    return solve_case("EE09", vdd=vdd, rd=rd, rs=rs, vt=vt, k=k, rg=rg)


def _format_val(value: float | None, suffix: str = "") -> str:
    if value is None:
        return "N/A"
    return f"{value:.3f}{suffix}"


def _print_summary_row(label: str, result: dict[str, Any]) -> None:
    q = result["q_point"]
    print(
        f"{label:<32} | "
        f"IDQ={_format_val(q['idq_ma'], ' mA'):>10} | "
        f"VGSQ={_format_val(q['vgsq_v'], ' V'):>9} | "
        f"VDSQ={_format_val(q['vdsq_v'], ' V'):>9} | "
        f"VG={_format_val(q['vg_v'], ' V'):>9} | "
        f"VS={_format_val(q['vs_v'], ' V'):>9} | "
        f"VD={_format_val(q['vd_v'], ' V'):>9} | "
        f"{result['status']}"
    )


if __name__ == "__main__":
    print("=== Lab 06 FET Solver Verification (EE01-EE09 + Edge Cases) ===")
    for cid in sorted(CASE_DEFINITIONS):
        res = solve_case(cid)
        _print_summary_row(f"{cid} ({res['case_name']})", res)

    low_vdd_res = solve_case("EE02", vdd=6.0)
    _print_summary_row("TEST Low-VDD Sat Warning", low_vdd_res)

    emos_cutoff_res = solve_case("EE07", vg=1.5)
    _print_summary_row("TEST e-MOSFET Cutoff", emos_cutoff_res)
