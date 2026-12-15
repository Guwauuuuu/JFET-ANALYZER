\# N-channel JFET DC Analyzer (Lab 05)



โปรแกรม Python แบบ CLI สำหรับคำนวณและพล็อตกราฟ Transfer Characteristic ($I\_D$–$V\_{GS}$) รวมถึงวิเคราะห์จุดทำงาน Q-point ($I\_{DQ}, V\_{GSQ}, V\_{DSQ}$) ของวงจร N-channel JFET แบบ DC Self-Bias ตามแบบจำลอง Shockley



\## การติดตั้ง (Installation)

ติดตั้งแพ็กเกจ `matplotlib` สำหรับสร้างกราฟ:

\~\~\~bash

python -m pip install matplotlib

\~\~\~



\## วิธีรันโปรแกรม (Usage)



\### 1. คำนวณ Transfer Characteristic และสร้างกราฟ

\~\~\~bash

py -3 src/jfet\_transfer.py --idss 8 --vp -4 --vgs -2

\~\~\~

\- \*\*ตัวอย่าง Output:\*\* แสดง `ID = 2.000 mA` และบันทึกกราฟไว้ที่ `outputs/transfer\_curve.png`



\### 2. วิเคราะห์จุดทำงาน DC Self-Bias

\~\~\~bash

py -3 src/jfet\_self\_bias.py --vdd 15 --rd 2 --rs 1 --idss 8 --vp -4

\~\~\~

\- \*\*ตัวอย่าง Output (กรณีปกติ):\*\* `IDQ = 2.000 mA`, `VGSQ = -2.000 V`, `VDSQ = 9.000 V`, `Status: Valid (Saturation)`

\- \*\*ตัวอย่าง Output (กรณี `VDD = 6 V`):\*\* แสดง `WARNING (Not in Saturation)` เนื่องจากไม่ผ่านเงื่อนไข $V\_{DSQ} \\ge V\_{GSQ} - V\_P$



\## โครงสร้างโปรเจกต์ (Project Structure)

\- `src/jfet\_transfer.py` — คำนวณ Transfer Characteristic และพล็อตกราฟ $I\_D$ vs $V\_{GS}$

\- `src/jfet\_self\_bias.py` — วิเคราะห์หาจุดทำงาน Q-point และตรวจสอบบริเวณการทำงาน Saturation

\- `docs/ideas.md` — บันทึกแนวคิดก่อนใช้ AI และผลการทบทวนโดย AI

\- `docs/design.md` — ข้อกำหนดระบบ (Requirements), I/O Contract และ Data Flow Diagram

\- `docs/validation.md` — ตารางผลการทดสอบ (J1–J6) และวิธีคำนวณอ้างอิงด้วยมือ

\- `outputs/transfer\_curve.png` — กราฟ Transfer Characteristic



