"""N-channel JFET transfer-characteristic calculator and plotter.

Units: IDSS and ID in mA; VP and VGS in V.
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt


def validate_parameters(idss_ma: float, vp_v: float) -> None:
    """Validate model parameters (IDSS > 0 mA and VP < 0 V)."""
    if not (math.isfinite(idss_ma) and math.isfinite(vp_v)):
        raise ValueError("IDSS and VP must be finite numbers")
    if idss_ma <= 0:
        raise ValueError("IDSS must be greater than 0 mA")
    if vp_v >= 0:
        raise ValueError("VP must be less than 0 V for an N-channel JFET")


def transfer_current(idss_ma: float, vp_v: float, vgs_v: float) -> float:
    """Return ID (mA) for one VGS (V).

    Inputs: IDSS (mA, > 0), VP (V, < 0), VGS (V, <= 0).
    Output: ID in mA. VGS <= VP is cutoff, returning 0.0 mA.
    Raises ValueError for invalid parameters.
    """
    validate_parameters(idss_ma, vp_v)
    if not math.isfinite(vgs_v):
        raise ValueError("VGS must be a finite number")
    if vgs_v > 0:
        raise ValueError("VGS must be <= 0 V for an N-channel JFET")
    if vgs_v <= vp_v:
        return 0.0
    return idss_ma * (1.0 - vgs_v / vp_v) ** 2


def generate_transfer_data(
    idss_ma: float, vp_v: float, points: int = 101
) -> tuple[list[float], list[float]]:
    """Return (VGS values in V, ID values in mA) from VP to 0 V inclusive."""
    validate_parameters(idss_ma, vp_v)
    if points < 2:
        raise ValueError("points must be at least 2")
    vgs_values = [vp_v + (0.0 - vp_v) * i / (points - 1) for i in range(points)]
    id_values = [transfer_current(idss_ma, vp_v, vgs) for vgs in vgs_values]
    return vgs_values, id_values


def plot_transfer_curve(
    vgs_values: list[float],
    id_values: list[float],
    idss_ma: float,
    vp_v: float,
    output_path: str | Path = "outputs/transfer_curve.png",
) -> Path:
    """Plot ID (mA) vs VGS (V), save as PNG, and return the output path."""
    if not vgs_values or len(vgs_values) != len(id_values):
        raise ValueError("vgs_values and id_values must be non-empty and equal length")
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fig, ax = plt.subplots(figsize=(7, 4.5))
    ax.plot(vgs_values, id_values, color="tab:blue", linewidth=2)
    ax.set_xlabel("VGS (V)")
    ax.set_ylabel("ID (mA)")
    ax.set_title(
        f"N-Channel JFET Transfer Characteristic (IDSS={idss_ma:g} mA, VP={vp_v:g} V)"
    )
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    plt.close(fig)
    return path


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse CLI arguments for the transfer-characteristic script."""
    parser = argparse.ArgumentParser(
        description="Plot the N-channel JFET transfer characteristic."
    )
    parser.add_argument("--idss", type=float, required=True, help="IDSS in mA (> 0)")
    parser.add_argument("--vp", type=float, required=True, help="VP in V (< 0)")
    parser.add_argument("--vgs", type=float, help="Optional VGS in V to evaluate (<= 0)")
    parser.add_argument("--points", type=int, default=101, help="Curve points (default: 101)")
    parser.add_argument(
        "--output",
        default="outputs/transfer_curve.png",
        help="Output PNG path",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """Run the CLI: validate inputs, generate data, plot, and print the result."""
    args = parse_args(argv)
    try:
        validate_parameters(args.idss, args.vp)
        vgs_values, id_values = generate_transfer_data(args.idss, args.vp, args.points)
        id_point = (
            transfer_current(args.idss, args.vp, args.vgs)
            if args.vgs is not None
            else None
        )
        path = plot_transfer_curve(
            vgs_values, id_values, args.idss, args.vp, args.output
        )
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    print(f"IDSS = {args.idss:g} mA, VP = {args.vp:g} V")
    if args.vgs is not None:
        print(f"VGS = {args.vgs:g} V -> ID = {id_point:.3f} mA")
    print(f"Saved plot: {path.as_posix()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
