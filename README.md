# N-channel JFET DC Analyzer (Lab 05)

โปรแกรม Python แบบ CLI สำหรับคำนวณและพล็อตกราฟ Transfer Characteristic ($I_D$–$V_{GS}$) รวมถึงวิเคราะห์จุดทำงาน Q-point ($I_{DQ}, V_{GSQ}, V_{DSQ}$) ของวงจร N-channel JFET แบบ DC Self-Bias ตามแบบจำลอง Shockley

## การติดตั้ง (Installation)
ติดตั้งแพ็กเกจ `matplotlib` สำหรับสร้างกราฟ:
~~~bash
python -m pip install matplotlib
~~~

## วิธีรันโปรแกรม (Usage)

### 1. คำนวณ Transfer Characteristic และสร้างกราฟ
~~~bash
py -3 src/jfet_transfer.py --idss 8 --vp -4 --vgs -2
~~~
- **ตัวอย่าง Output:** แสดง `ID = 2.000 mA` และบันทึกกราฟไว้ที่ `outputs/transfer_curve.png`

### 2. วิเคราะห์จุดทำงาน DC Self-Bias
~~~bash
py -3 src/jfet_self_bias.py --vdd 15 --rd 2 --rs 1 --idss 8 --vp -4
~~~
- **ตัวอย่าง Output (กรณีปกติ):** `IDQ = 2.000 mA`, `VGSQ = -2.000 V`, `VDSQ = 9.000 V`, `Status: Valid (Saturation)`
- **ตัวอย่าง Output (กรณี `VDD = 6 V`):** แสดง `WARNING (Not in Saturation)` เนื่องจากไม่ผ่านเงื่อนไข $V_{DSQ} \ge V_{GSQ} - V_P$

## โครงสร้างโปรเจกต์ (Project Structure)
- `src/jfet_transfer.py` — คำนวณ Transfer Characteristic และพล็อตกราฟ $I_D$ vs $V_{GS}$
- `src/jfet_self_bias.py` — วิเคราะห์หาจุดทำงาน Q-point และตรวจสอบบริเวณการทำงาน Saturation
- `docs/ideas.md` — บันทึกแนวคิดก่อนใช้ AI และผลการทบทวนโดย AI
- `docs/design.md` — ข้อกำหนดระบบ (Requirements), I/O Contract และ Data Flow Diagram
- `docs/validation.md` — ตารางผลการทดสอบ (J1–J6) และวิธีคำนวณอ้างอิงด้วยมือ
- `outputs/transfer_curve.png` — กราฟ Transfer Characteristic



---

## Lab 06 — FET Bias & Q-Point Analyzer (Web UI)

เว็บแอปพลิเคชัน Flask สำหรับวิเคราะห์ DC bias และ Q-point ของ N-channel FET ครบทั้ง 9 วงจร (EE01–EE09) ครอบคลุม JFET, d-MOSFET และ e-MOSFET พร้อมกราฟ Transfer Characteristic, Bias Line, Drain Load Line และการตรวจสอบสถานะ Saturation, Cutoff และ Model Limit

### การติดตั้ง (Installation)
ติดตั้ง Flask สำหรับรันเว็บแอปพลิเคชัน:
~~~bash
py -3 -m pip install flask
~~~

### วิธีรันเว็บแอป (Run Web UI)
~~~bash
py -3 app.py
~~~
จากนั้นเปิดเบราว์เซอร์ที่ `http://127.0.0.1:5000`

### Bias Topologies ที่รองรับ (Supported Bias Topologies)
- **Fixed Bias** — JFET (EE01), d-MOSFET (EE04), e-MOSFET (EE07)
- **Self-Bias** — JFET (EE02), d-MOSFET (EE05)
- **Voltage Divider** — JFET (EE03), d-MOSFET (EE06), e-MOSFET (EE08)
- **Drain Feedback** — e-MOSFET (EE09)

> หมายเหตุ: e-MOSFET Self-Bias ไม่อยู่ใน EE01–EE09 และไม่รองรับใน Web UI นี้

รายละเอียดการตรวจสอบความถูกต้องของ solver และการคำนวณอ้างอิงดูได้ที่ `docs/lab6_validation.md`
