"""N-channel JFET self-bias DC analysis.

Units: VDD, VGS, VDS, VP in V; IDSS, ID in mA; RD, RS in kOhm.
With these units: VGS (V) = -ID (mA) * RS (kOhm).
"""

from __future__ import annotations

import argparse
import math
import sys
from typing import NamedTuple


class SelfBiasResult(NamedTuple):
    idq_ma: float
    vgsq_v: float
    vdsq_v: float
    vds_sat_v: float
    saturated: bool


def validate_self_bias_parameters(
    vdd_v: float, rd_kohm: float, rs_kohm: float, idss_ma: float, vp_v: float
) -> None:
    """Validate all self-bias inputs; raise ValueError if any is invalid."""
    values = (vdd_v, rd_kohm, rs_kohm, idss_ma, vp_v)
    if not all(math.isfinite(value) for value in values):
        raise ValueError("All parameters must be finite numbers")
    if vdd_v <= 0:
        raise ValueError("VDD must be greater than 0 V")
    if rd_kohm < 0:
        raise ValueError("RD must be greater than or equal to 0 kOhm")
    if rs_kohm <= 0:
        raise ValueError("RS must be greater than 0 kOhm")
    if idss_ma <= 0:
        raise ValueError("IDSS must be greater than 0 mA")
    if vp_v >= 0:
        raise ValueError("VP must be less than 0 V for an N-channel JFET")


def solve_physical_root(idss_ma: float, vp_v: float, rs_kohm: float) -> float:
    """Return the physical IDQ (mA) satisfying VP <= VGS <= 0.

    Substitutes VGS = -ID * RS into ID = IDSS * (1 - VGS / VP)^2 and
    filters the two quadratic roots by the physical VGS range.
    """
    if not all(math.isfinite(value) for value in (idss_ma, vp_v, rs_kohm)):
        raise ValueError("IDSS, VP, and RS must be finite numbers")
    if rs_kohm <= 0:
        raise ValueError("RS must be greater than 0 kOhm")
    if idss_ma <= 0:
        raise ValueError("IDSS must be greater than 0 mA")
    if vp_v >= 0:
        raise ValueError("VP must be less than 0 V for an N-channel JFET")

    k = rs_kohm / (-vp_v)
    a = idss_ma * k * k
    b = -(2.0 * idss_ma * k + 1.0)
    c = idss_ma
    discriminant = b * b - 4.0 * a * c
    if discriminant < 0:
        raise ValueError("Self-bias equation has no real roots")
    sqrt_discriminant = math.sqrt(discriminant)
    q = -0.5 * (b + math.copysign(sqrt_discriminant, b))
    roots = [q / a, c / q] if q != 0 else [-b / (2.0 * a)]

    tolerance = 1e-9
    physical_roots = []
    for root in sorted(roots):
        vgs = -root * rs_kohm
        if -tolerance <= root <= idss_ma + tolerance and vp_v - tolerance <= vgs <= tolerance:
            physical_roots.append(max(0.0, root))

    if len(physical_roots) != 1:
        raise ValueError("Could not find a unique physical root in VP <= VGS <= 0")
    return physical_roots[0]


def analyze_self_bias(
    vdd_v: float, rd_kohm: float, rs_kohm: float, idss_ma: float, vp_v: float
) -> SelfBiasResult:
    """Compute IDQ, VGSQ, VDSQ and check saturation.

    Inputs: VDD (V), RD (kOhm), RS (kOhm), IDSS (mA), VP (V, negative).
    Output: SelfBiasResult with values in mA/V and saturated flag.
    """
    validate_self_bias_parameters(vdd_v, rd_kohm, rs_kohm, idss_ma, vp_v)
    idq_ma = solve_physical_root(idss_ma, vp_v, rs_kohm)
    vgsq_v = -idq_ma * rs_kohm
    vdsq_v = vdd_v - idq_ma * (rd_kohm + rs_kohm)
    vds_sat_v = vgsq_v - vp_v
    return SelfBiasResult(
        idq_ma=idq_ma,
        vgsq_v=vgsq_v,
        vdsq_v=vdsq_v,
        vds_sat_v=vds_sat_v,
        saturated=vdsq_v >= vds_sat_v - 1e-9,
    )


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse CLI arguments for the self-bias analysis."""
    parser = argparse.ArgumentParser(
        description="Analyze an N-channel JFET self-bias Q-point."
    )
    parser.add_argument("--vdd", type=float, required=True, help="VDD in V (> 0)")
    parser.add_argument("--rd", type=float, required=True, help="RD in kOhm (>= 0)")
    parser.add_argument("--rs", type=float, required=True, help="RS in kOhm (> 0)")
    parser.add_argument("--idss", type=float, required=True, help="IDSS in mA (> 0)")
    parser.add_argument("--vp", type=float, required=True, help="VP in V (< 0)")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """Run the CLI and return 0 (valid), 2 (warning), or 1 (input error)."""
    args = parse_args(argv)
    try:
        result = analyze_self_bias(args.vdd, args.rd, args.rs, args.idss, args.vp)
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    print("N-channel JFET Self-Bias Analysis")
    print(
        f"VDD = {args.vdd:g} V, RD = {args.rd:g} kOhm, RS = {args.rs:g} kOhm, "
        f"IDSS = {args.idss:g} mA, VP = {args.vp:g} V"
    )
    print(f"IDQ = {result.idq_ma:.3f} mA")
    print(f"VGSQ = {result.vgsq_v:.3f} V")
    print(f"VDSQ = {result.vdsq_v:.3f} V")
    print(f"VDS(sat) = VGSQ - VP = {result.vds_sat_v:.3f} V")
    if result.saturated:
        print("Status: Valid (Saturation)")
        return 0
    print(
        "WARNING: Saturation-model assumptions fail: "
        f"VDSQ ({result.vdsq_v:.3f} V) < VGSQ - VP ({result.vds_sat_v:.3f} V); "
        "Shockley saturation model is not applicable."
    )
    print("Status: WARNING (Not in Saturation) - Q-point not confirmed")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
