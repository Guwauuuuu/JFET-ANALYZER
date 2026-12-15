# Engineering Verification & Validation (`docs/validation.md`)

## 1. ตารางผลการทดสอบ (Test Cases: J1–J6)

| Case | Input Parameters | Expected Result (คำนวณมือ) | Observed Result (ผลจากโปรแกรม) | Status |
| :--- | :--- | :--- | :--- | :---: |
| **J1** | `IDSS = 8 mA`, `VP = -4 V`, `VGS = 0 V` | `ID = 8.000 mA` (เท่ากับ IDSS) | `ID = 8.000 mA`, สร้างกราฟสำเร็จ | **PASS** |
| **J2** | `IDSS = 8 mA`, `VP = -4 V`, `VGS = -4 V` (หรือ `-5 V`) | `ID = 0.000 mA` (Cutoff Region) | `ID = 0.000 mA` | **PASS** |
| **J3** | `IDSS = 8 mA`, `VP = -4 V`, `VGS = -2 V` | `ID = 2.000 mA` | `ID = 2.000 mA` | **PASS** |
| **J4** | `VDD = 15 V`, `RD = 2 kΩ`, `RS = 1 kΩ`, `IDSS = 8 mA`, `VP = -4 V` | `IDQ = 2.000 mA`, `VGSQ = -2.000 V`, `VDSQ = 9.000 V`, สถานะ `Valid (Saturation)` | `IDQ = 2.000 mA`, `VGSQ = -2.000 V`, `VDSQ = 9.000 V`, Status: `Valid` | **PASS** |
| **J5** | `VDD = 6 V`, `RD = 2 kΩ`, `RS = 1 kΩ`, `IDSS = 8 mA`, `VP = -4 V` | `IDQ = 2.000 mA`, `VGSQ = -2.000 V`, `VDSQ = 0.000 V` (< `VGSQ - VP = 2.0 V`) ต้องแสดง `WARNING` | `VDSQ = 0.000 V`, แสดง `WARNING (Not in Saturation)` (Exit code 2) | **PASS** |
| **J6** | `IDSS = 8 mA`, `VP = +4 V` (หรือ `VGS = +1 V`) | แจ้ง `Error` และปฏิเสธการคำนวณ | แสดง `Error: VP must be less than 0 V...` และหยุดทำงาน (Exit code 1) | **PASS** |

---

## 2. การคำนวณอ้างอิงด้วยมือ (Manual Reference Calculations)

### กรณีที่ 1: Transfer Characteristic (Case J3)
กำหนดให้ $I_{DSS} = 8\text{ mA}$, $V_P = -4\text{ V}$, และ $V_{GS} = -2\text{ V}$ (อยู่ในช่วง $V_P \le V_{GS} \le 0$)
$$I_D = I_{DSS} \left(1 - \frac{V_{GS}}{V_P}\right)^2$$
$$I_D = 8 \left(1 - \frac{-2}{-4}\right)^2 = 8 (1 - 0.5)^2 = 8 (0.25) = 2.000\text{ mA}$$
**สรุป:** ตรงกับผลลัพธ์จากโปรแกรม (`2.000 mA`)

### กรณีที่ 2: DC Self-Bias Q-Point และการเลือก Physical Root (Case J4)
กำหนดให้ $V_{DD} = 15\text{ V}$, $R_D = 2\text{ k}\Omega$, $R_S = 1\text{ k}\Omega$, $I_{DSS} = 8\text{ mA}$, $V_P = -4\text{ V}$

1. **หาสมการจุดตัดระหว่าง Self-Bias Load Line และ Shockley Equation:**
   จาก $V_{GS} = -I_D R_S = -I_D (1\text{ k}\Omega) = -I_D$ แทนลงในสมการ Shockley:
   $$I_D = 8 \left(1 - \frac{-I_D}{-4}\right)^2 = 8 \left(1 - \frac{I_D}{4}\right)^2$$
   $$I_D = 8 \left(1 - \frac{I_D}{2} + \frac{I_D^2}{16}\right) = 8 - 4I_D + 0.5I_D^2$$
   จัดรูปสมการกำลังสอง:
   $$0.5I_D^2 - 5I_D + 8 = 0 \implies I_D^2 - 10I_D + 16 = 0$$
   $$(I_D - 2)(I_D - 8) = 0 \implies I_D = 2\text{ mA} \text{ หรือ } I_D = 8\text{ mA}$$

2. **การคัดกรอง Physical Root ($V_P \le V_{GS} \le 0$):**
   * **รากที่ 1 ($I_D = 8\text{ mA}$):** จะได้ $V_{GS} = -(8\text{ mA})(1\text{ k}\Omega) = -8\text{ V}$ ซึ่งน้อยกว่า $V_P = -4\text{ V}$ (อยู่นอกช่วงการทำงานจริง จึงตัดทิ้ง)
   * **รากที่ 2 ($I_D = 2\text{ mA}$):** จะได้ $V_{GS} = -(2\text{ mA})(1\text{ k}\Omega) = -2\text{ V}$ ซึ่งอยู่ในช่วง $-4\text{ V} \le -2\text{ V} \le 0\text{ V}$ จึงเลือกเป็นคำตอบทางฟิสิกส์ (**$I_{DQ} = 2.000\text{ mA}$, $V_{GSQ} = -2.000\text{ V}$**)

3. **คำนวณ $V_{DSQ}$ และตรวจสอบเงื่อนไข Saturation:**
   $$V_{DSQ} = V_{DD} - I_{DQ}(R_D + R_S) = 15 - 2(2 + 1) = 9.000\text{ V}$$
   ตรวจสอบเกณฑ์ Saturation ($V_{DSQ} \ge V_{GSQ} - V_P$):
   $$V_{GSQ} - V_P = -2 - (-4) = 2.000\text{ V}$$
   เนื่องจาก $V_{DSQ} (9.000\text{ V}) \ge 2.000\text{ V}$ วงจรจึงทำงานในบริเวณ **Saturation (Valid)** ตรงตามผลลัพธ์ของโปรแกรม
