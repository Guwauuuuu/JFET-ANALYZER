# Lab 06 — FET Bias & Q-Point Analyzer: Verification & Validation

All numerical results in this document were obtained by direct calls to `fet_solver.solve_case()` in `src/fet_solver.py`. Values are shown to six decimal places unless the solver returns an exact value; minor last-digit differences are due to display rounding only. Units follow the solver contract:

- Voltage: V
- Resistance: kΩ
- Current: mA
- e-MOSFET transconductance parameter: mA/V²

## 1. Coverage Table — EE01 to EE09

All nine supported N-channel circuits are covered, and every default case returns `status = VALID_SATURATION` with `saturated = true`. The saturation voltage is `VDS(sat) = VGSQ - VP` for JFET/d-MOSFET and `VDS(sat) = VGSQ - VT` for e-MOSFET.

| Case | Device / Topology | Key inputs (V, kΩ, mA, mA/V²) | IDQ (mA) | VGSQ (V) | VDSQ (V) | VG (V) | VS (V) | VD (V) | VDS(sat) (V) | Solver status |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| **EE01** | JFET / Fixed Bias | `VDD=15, RD=2, RS=0, IDSS=8, VP=-4, VG=-2` | 2.000000 | -2.000000 | 11.000000 | -2.000000 | 0.000000 | 11.000000 | 2.000000 | `VALID_SATURATION` |
| **EE02** | JFET / Self-Bias | `VDD=15, RD=2, RS=1, IDSS=8, VP=-4` | 2.000000 | -2.000000 | 9.000000 | 0.000000 | 2.000000 | 11.000000 | 2.000000 | `VALID_SATURATION` |
| **EE03** | JFET / Voltage Divider | `VDD=15, RD=1, RS=1, IDSS=8, VP=-4, R1=400, R2=100` | 4.127017 | -1.127017 | 6.745967 | 3.000000 | 4.127017 | 10.872983 | 2.872983 | `VALID_SATURATION` |
| **EE04** | d-MOSFET / Fixed Bias | `VDD=15, RD=0.5, RS=0, IDSS=8, VP=-4, VG=+1` | 12.500000 | 1.000000 | 8.750000 | 1.000000 | 0.000000 | 8.750000 | 5.000000 | `VALID_SATURATION` |
| **EE05** | d-MOSFET / Self-Bias | `VDD=15, RD=2, RS=1, IDSS=8, VP=-4` | 2.000000 | -2.000000 | 9.000000 | 0.000000 | 2.000000 | 11.000000 | 2.000000 | `VALID_SATURATION` |
| **EE06** | d-MOSFET / Voltage Divider | `VDD=15, RD=0.5, RS=0.2, IDSS=8, VP=-4, R1=400, R2=100` | 11.266028 | 0.746794 | 7.113780 | 3.000000 | 2.253206 | 9.366986 | 4.746794 | `VALID_SATURATION` |
| **EE07** | e-MOSFET / Fixed Bias | `VDD=15, RD=2, RS=0, VT=2, K=1, VG=4` | 4.000000 | 4.000000 | 7.000000 | 4.000000 | 0.000000 | 7.000000 | 2.000000 | `VALID_SATURATION` |
| **EE08** | e-MOSFET / Voltage Divider | `VDD=15, RD=2, RS=0.5, VT=2, K=0.5, R1=200, R2=100` | 2.000000 | 4.000000 | 10.000000 | 5.000000 | 1.000000 | 11.000000 | 2.000000 | `VALID_SATURATION` |
| **EE09** | e-MOSFET / Drain Feedback | `VDD=12, RD=2, RS=0, VT=2, K=1, RG=None` | 4.000000 | 4.000000 | 4.000000 | 4.000000 | 0.000000 | 4.000000 | 2.000000 | `VALID_SATURATION` |

**Result:** 9/9 default circuits produce a physical saturation Q-point accepted by the solver.

## 2. Hand-Calculation Comparisons

Three representative circuits were solved independently by hand and compared with the solver outputs.

### 2.1 EE02 — JFET Self-Bias

Given: `VDD = 15 V`, `RD = 2 kΩ`, `RS = 1 kΩ`, `IDSS = 8 mA`, `VP = -4 V`.

1. Self-bias transfer equation:

   $$V_{GS} = -I_D R_S = -I_D(1) = -I_D$$

2. Substitute into the Shockley equation:

   $$I_D = I_{DSS}\left(1 - \frac{V_{GS}}{V_P}\right)^2 = 8\left(1 - \frac{-I_D}{-4}\right)^2 = 8\left(1 - \frac{I_D}{4}\right)^2$$

   $$I_D = 8 - 4I_D + 0.5I_D^2$$

   $$0.5I_D^2 - 5I_D + 8 = 0$$

3. Quadratic solution:

   $$\Delta = (-5)^2 - 4(0.5)(8) = 25 - 16 = 9$$

   $$I_D = \frac{5 \pm \sqrt{9}}{2(0.5)} = 2\text{ mA} \quad \text{or} \quad 8\text{ mA}$$

4. Root selection:

   - `ID = 8 mA` gives `VGS = -8 V < VP = -4 V`: rejected outside the physical range.
   - `ID = 2 mA` gives `VGS = -2 V`, which satisfies `VP <= VGS <= 0`: accepted.

5. DC voltages and saturation check:

   $$V_{DSQ} = V_{DD} - I_{DQ}(R_D + R_S) = 15 - 2(2 + 1) = 9\text{ V}$$

   $$V_{DS(sat)} = V_{GSQ} - V_P = -2 - (-4) = 2\text{ V}$$

   Since `9 V >= 2 V`, the JFET is in saturation. Also `VG = 0 V`, `VS = 2 V`, and `VD = 11 V`.

**Comparison:** hand calculation gives `IDQ = 2.000000 mA`, `VGSQ = -2.000000 V`, `VDSQ = 9.000000 V`; solver returns the same values and `VALID_SATURATION`.

### 2.2 EE04 — d-MOSFET Fixed Bias (`VG = +1 V`)

Given: `VDD = 15 V`, `RD = 0.5 kΩ`, `RS = 0 kΩ`, `IDSS = 8 mA`, `VP = -4 V`, `VG = +1 V`.

1. With `RS = 0`, the source is at DC ground and `VGS = VG = +1 V`.

2. Shockley equation for the d-MOSFET:

   $$I_D = I_{DSS}\left(1 - \frac{V_{GS}}{V_P}\right)^2 = 8\left(1 - \frac{1}{-4}\right)^2 = 8(1.25)^2 = 12.5\text{ mA}$$

3. DC voltages:

   $$V_S = 0\text{ V}, \qquad V_D = V_{DS} = V_{DD} - I_D R_D = 15 - 12.5(0.5) = 8.75\text{ V}$$

4. Saturation check:

   $$V_{DS(sat)} = V_{GSQ} - V_P = 1 - (-4) = 5\text{ V}$$

   Since `8.75 V >= 5 V`, the device is in saturation. A positive `VGS` is allowed for a d-MOSFET because its insulated gate supports enhancement-mode operation (`ID > IDSS`).

**Comparison:** hand calculation gives `IDQ = 12.500000 mA`, `VGSQ = 1.000000 V`, `VDSQ = 8.750000 V`; solver returns the same values and `VALID_SATURATION`.

### 2.3 EE09 — e-MOSFET Drain Feedback

Given: `VDD = 12 V`, `RD = 2 kΩ`, `RS = 0 kΩ`, `VT = 2 V`, `K = 1 mA/V²`, `RG = None`.

1. With zero DC gate current, the drain-feedback resistor holds `VG = VD`, and with `RS = 0`:

   $$V_{GS} = VG = V_D = V_{DS} = V_{DD} - I_D R_D = 12 - 2I_D$$

2. Assume saturation and apply the e-MOSFET square-law equation:

   $$I_D = K(V_{GS} - V_T)^2 = 1(12 - 2I_D - 2)^2 = (10 - 2I_D)^2$$

   $$I_D = 100 - 40I_D + 4I_D^2 \implies 4I_D^2 - 41I_D + 100 = 0$$

3. Quadratic solution:

   $$\Delta = (-41)^2 - 4(4)(100) = 1681 - 1600 = 81$$

   $$I_D = \frac{41 \pm \sqrt{81}}{2(4)} = \frac{41 \pm 9}{8} = 4\text{ mA} \quad \text{or} \quad 6.25\text{ mA}$$

4. Root selection:

   - `ID = 6.25 mA` gives `VGS = 12 - 2(6.25) = -0.5 V <= VT = 2 V`: rejected as cutoff, not enhancement.
   - `ID = 4 mA` gives `VGS = 12 - 2(4) = 4 V > VT = 2 V`: accepted.

5. Saturation check:

   $$V_{GSQ} = V_{DSQ} = 4\text{ V}, \qquad V_{DS(sat)} = V_{GSQ} - V_T = 4 - 2 = 2\text{ V}$$

   Since `4 V >= 2 V`, the e-MOSFET is in saturation.

**Comparison:** hand calculation gives `IDQ = 4.000000 mA`, `VGSQ = 4.000000 V`, `VDSQ = 4.000000 V`; solver returns the same values and `VALID_SATURATION`.

### 2.4 Hand-Calculation vs Solver Summary

| Case | IDQ hand (mA) | IDQ solver (mA) | VGSQ hand (V) | VGSQ solver (V) | VDSQ hand (V) | VDSQ solver (V) | VDS(sat) hand/solver (V) | Agreement |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| EE02 | 2.000000 | 2.000000 | -2.000000 | -2.000000 | 9.000000 | 9.000000 | 2.000000 | **PASS** |
| EE04 | 12.500000 | 12.500000 | 1.000000 | 1.000000 | 8.750000 | 8.750000 | 5.000000 | **PASS** |
| EE09 | 4.000000 | 4.000000 | 4.000000 | 4.000000 | 4.000000 | 4.000000 | 2.000000 | **PASS** |

## 3. Sensitivity Study — EE02 with RS = 1 kΩ → 2 kΩ

All other EE02 inputs are held at their defaults: `VDD = 15 V`, `RD = 2 kΩ`, `IDSS = 8 mA`, `VP = -4 V`.

For `RS = 2 kΩ`, the self-bias equation becomes `VGS = -2ID`. Substitution into Shockley gives:

$$I_D = 8\left(1 - \frac{-2I_D}{-4}\right)^2 = 8\left(1 - \frac{I_D}{2}\right)^2 = 8 - 8I_D + 2I_D^2$$

$$2I_D^2 - 9I_D + 8 = 0$$

$$\Delta = (-9)^2 - 4(2)(8) = 81 - 64 = 17$$

$$I_D = \frac{9 \pm \sqrt{17}}{4} \implies 1.219224\text{ mA} \quad \text{or} \quad 3.280776\text{ mA}$$

The root `ID = 3.280776 mA` gives `VGS = -6.561553 V < VP = -4 V` and is rejected. The accepted root gives `VGS = -2.438447 V`.

| Quantity | RS = 1 kΩ | RS = 2 kΩ | Observed change |
| :--- | ---: | ---: | :--- |
| Quadratic coefficients (`a, b, c`) | `0.5, -5, 8` | `2, -9, 8` | Steeper self-bias line |
| Discriminant | 9.000000 | 17.000000 | — |
| IDQ (mA) | 2.000000 | 1.219224 | ↓ 0.780776 mA (−39.04%) |
| VGSQ (V) | -2.000000 | -2.438447 | ↓ 0.438447 V (more negative) |
| VDSQ (V) | 9.000000 | 10.123106 | ↑ 1.123106 V |
| VS (V) | 2.000000 | 2.438447 | ↑ 0.438447 V |
| VD (V) | 11.000000 | 12.561553 | ↑ 1.561553 V |
| VDS(sat) (V) | 2.000000 | 1.561553 | ↓ 0.438447 V |
| Solver status | `VALID_SATURATION` | `VALID_SATURATION` | Still in saturation |

**Why `IDQ` drops and `VGSQ` becomes more negative:** `RS` provides DC negative feedback (source degeneration). The self-bias line is `VGS = -ID RS`; increasing `RS` from 1 kΩ to 2 kΩ rotates this line to a steeper negative slope. For any given current, the larger resistor produces a larger source voltage `VS = ID RS`, making `VGS = VG - VS = -ID RS` more negative. That more negative gate-to-source voltage reduces the Shockley current. The new equilibrium therefore lies at a lower current (`2.000000 → 1.219224 mA`) and a slightly more negative `VGSQ` (`-2.000000 → -2.438447 V`), because the doubled resistance more than offsets the reduction in current. The lower current also reduces the drop across `RD + RS`, raising `VDSQ` from `9.000000 V` to `10.123106 V`. The circuit remains in saturation (`VDSQ = 10.123106 V >= VDS(sat) = 1.561553 V`).

## 4. Model-Limit and Cutoff Tests

### 4.1 EE02 JFET Self-Bias with `VDD = 6 V` — Non-Saturation Warning

Inputs: `VDD = 6 V`, `RD = 2 kΩ`, `RS = 1 kΩ`, `IDSS = 8 mA`, `VP = -4 V`.

The self-bias intersection is unchanged by `VDD` (it still yields `IDQ = 2.000000 mA`, `VGSQ = -2.000000 V`), but the reduced supply leaves no drain-to-source voltage:

| Quantity | Solver value |
| :--- | ---: |
| IDQ | 2.000000 mA |
| VGSQ | -2.000000 V |
| VDSQ | 0.000000 V |
| VG | 0.000000 V |
| VS | 2.000000 V |
| VD | 2.000000 V |
| VDS(sat) | 2.000000 V |
| Status | `WARNING_NON_SATURATION` |
| `saturated` | `false` |

Solver message:

> Non-saturation warning: VDSQ (0.0000 V) < VDS(sat) (2.0000 V); device is not in saturation (ohmic/triode region), so saturation square-law Q-point is unconfirmed.

**Interpretation:** `VDSQ = 0 V` is below `VDS(sat) = 2 V`, so the JFET is not in the constant-current saturation region. The square-law Q-point is reported as a warning result for reference, but it is not confirmed; the actual operating point requires a non-saturation/ohmic-region model.

### 4.2 EE07 e-MOSFET Fixed Bias with `VG = 1 V` — Cutoff

Inputs: `VDD = 15 V`, `RD = 2 kΩ`, `RS = 0 kΩ`, `VT = 2 V`, `K = 1 mA/V²`, `VG = 1 V`.

| Quantity | Solver value |
| :--- | ---: |
| IDQ | 0.000000 mA |
| VGSQ | 1.000000 V |
| VDSQ | 15.000000 V |
| VG | 1.000000 V |
| VS | 0.000000 V |
| VD | 15.000000 V |
| VDS(sat) | 0.000000 V |
| Status | `CUTOFF` |
| `saturated` | `false` |

Solver message:

> e-MOSFET is in cutoff (VGSQ = 1.0000 V <= VT = 2 V).

**Interpretation:** Since `VGSQ = 1 V` is below the threshold voltage `VT = 2 V`, no inversion channel is formed, so `IDQ = 0`. With zero current through `RD`, the drain sits at `VDD = 15 V` and the source at `0 V`. This is cutoff, not saturation.

### 4.3 Additional Model-Limit Check — EE01 JFET Fixed Bias with `VG = +1 V`

Inputs: `VDD = 15 V`, `RD = 2 kΩ`, `RS = 0 kΩ`, `IDSS = 8 mA`, `VP = -4 V`, `VG = +1 V`.

- Status: `WARNING_MODEL_LIMIT`
- `saturated`: `null`
- Q-point outputs (`IDQ`, `VGSQ`, `VDSQ`, `VS`, `VD`, `VDS(sat)`): `null` (`VG = 1.000000 V` is still reported)
- Solver message:

> JFET gate is forward-biased (VGS = 1.0000 V > 0 V); Shockley model is invalid for VGS > 0 V.

**Interpretation:** An N-channel JFET gate-source junction must not be forward-biased. The Shockley square-law model used here is defined for `VP <= VGS <= 0`; the solver therefore rejects a positive `VGS` with `WARNING_MODEL_LIMIT` rather than returning an invalid Q-point. (A d-MOSFET has an insulated gate and may operate with `VGS > 0`, as shown by EE04.)

## 5. Engineering Reflection Answers — Lab 06

> Note: the Lab 06 handout's original reflection-question list is not stored in this repository. The five prompts below are documented explicitly so each answer can be checked against the intended Lab 06 learning outcomes.

### Q1. Why may a quadratic bias equation have two mathematical roots, and how should the physical Q-point be selected?

A bias equation is the intersection of a device transfer curve and a linear bias line; a quadratic can have two algebraic roots. Only a root inside the device's valid operating region is physical. For JFET/d-MOSFET require `ID >= 0` and `VGS >= VP`; for a JFET also require `VGS <= 0` so the gate junction is not forward-biased. For an e-MOSFET require `ID >= 0` and `VGS > VT` for conduction (otherwise the device is in cutoff). For example, EE02 rejects `(ID = 8 mA, VGS = -8 V)` because `VGS < VP = -4 V`, and EE09 rejects `(ID = 6.25 mA, VGS = -0.5 V)` because `VGS <= VT = 2 V`. The remaining root must then pass the saturation check.

### Q2. How do the JFET/d-MOSFET Shockley model and the e-MOSFET square-law model differ?

JFET and d-MOSFET use `ID = IDSS(1 - VGS/VP)^2`, where `IDSS` is the drain current at `VGS = 0` and `VP < 0`. A JFET is limited to `VP <= VGS <= 0` to keep its gate-source junction reverse- or zero-biased, whereas an insulated-gate d-MOSFET can operate in both depletion (`VGS < 0`) and enhancement (`VGS > 0`) regions while staying above `VP`. An N-channel e-MOSFET is normally off: `ID = K(VGS - VT)^2` only for `VGS > VT`, and `ID = 0` for `VGS <= VT`, with `VT > 0` and `K` in mA/V². This explains why EE04 (`d-MOSFET, VGS = +1 V`) gives `ID = 12.5 mA > IDSS`, while EE07 with `VGS = 1 V <= VT = 2 V` is cutoff.

### Q3. How does `RS` affect the JFET self-bias Q-point, and why is source resistance useful?

`RS` provides DC negative feedback because `VGS = -ID RS`. If `ID` tends to increase, the drop across `RS` increases, making `VGS` more negative and opposing the current increase. In the EE02 sensitivity test, increasing `RS` from `1 kΩ` to `2 kΩ` steepens the self-bias line and moves the intersection to a lower `IDQ` (`2.000000 → 1.219224 mA`) and a more negative `VGSQ` (`-2.000000 → -2.438447 V`). `VDSQ` rises (`9.000000 → 10.123106 V`) because less voltage is dropped across the drain-source path. This negative feedback makes the Q-point less sensitive to `IDSS`, `VP`, and temperature variations, although it reduces available drain current and can reduce gain/headroom in an amplifier.

### Q4. Why must saturation be checked after solving for the Q-point?

The Shockley and e-MOSFET square-law equations used by the solver assume saturation (the constant-current region). Once the mathematical Q-point is found, the solver must verify `VDSQ >= VDS(sat)`, where `VDS(sat) = VGSQ - VP` for JFET/d-MOSFET and `VDS(sat) = VGSQ - VT` for e-MOSFET. If `VDSQ < VDS(sat)`, the device is in the ohmic/triode region (or non-saturation for a JFET), so the saturation assumption is inconsistent. In the EE02 test with `VDD = 6 V`, the saturation equations still produce `IDQ = 2 mA`, `VGSQ = -2 V`, but `VDSQ = 0 V < VDS(sat) = 2 V`; the solver correctly returns `WARNING_NON_SATURATION` instead of claiming a confirmed Q-point.

### Q5. What are the model's limitations, and how should the analyzer be used in engineering practice?

The solver is an ideal first-order DC model: it assumes matched square-law parameters (`IDSS`, `VP`, `VT`, `K`), constant temperature, zero DC gate current, ideal resistors, and no channel-length modulation, gate leakage, breakdown, noise, or parasitic effects. It also supports only the nine N-channel combinations EE01–EE09; for example, e-MOSFET self-bias is excluded because it is not a typical/covered topology. Model limits are reported explicitly: a positive `VGS` on a JFET returns `WARNING_MODEL_LIMIT`, an e-MOSFET with `VGS <= VT` returns `CUTOFF` with `ID = 0`, and a Q-point outside saturation returns `WARNING_NON_SATURATION`. Engineering use should therefore treat the results as preliminary design estimates, followed by tolerance/sensitivity analysis (including `IDSS`, `VP`, `VT`, `K`, and resistor variation), SPICE simulation, and bench measurement before committing a hardware design.
