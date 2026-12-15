
# Software Design Document: N-channel JFET DC Analyzer

## 1. Problem Statement
นักศึกษาวิศวกรรมไฟฟ้าต้องการเครื่องมือช่วยคำนวณและตรวจสอบความถูกต้องของกราฟ Transfer Characteristic (ID–VGS) และจุดทำงาน Q-point ในวงจร N-channel JFET แบบ DC Self-Bias เพื่อลดความผิดพลาดจากการคำนวณมือ เช่น การสับสนเครื่องหมายของ VP และการเลือกรากสมการกำลังสองที่อยู่นอกช่วงการทำงานจริง

## 2. Requirements

### Functional Requirements (FR)
- **FR-01 (Input Validation):** ระบบต้องรับค่าพารามิเตอร์ IDSS, VP, VGS, VDD, RD, RS และตรวจสอบความถูกต้องของค่า (เช่น IDSS > 0, VP < 0, RD >= 0, RS > 0, VDD > 0) หากค่าผิดเงื่อนไขต้องแจ้ง Error และหยุดการคำนวณทันที
- **FR-02 (Transfer Characteristic):** ระบบต้องคำนวณกระแส ID จากสมการ Shockley ในช่วง VP <= VGS <= 0 (และให้ ID = 0 เมื่อ VGS <= VP) พร้อมพล็อตกราฟ ID (mA) เทียบกับ VGS (V) บันทึกเป็นไฟล์ PNG
- **FR-03 (Self-Bias Q-Point Solver):** ระบบต้องคำนวณหาจุดทำงาน (IDQ, VGSQ, VDSQ) ของวงจร Self-Bias โดยคัดกรองเฉพาะ Physical Root ที่อยู่ในช่วง VP <= VGSQ <= 0 และตรวจสอบเงื่อนไข Saturation (VDSQ >= VGSQ - VP) พร้อมแสดงคำเตือน (Warning) หากไม่ผ่านเงื่อนไข

### Non-functional Requirements (NFR)
- **NFR-01 (Unit Consistency):** ข้อมูลนำเข้า ผลลัพธ์ในตาราง และแกนของกราฟทั้งหมดต้องระบุหน่วยให้ชัดเจนและสอดคล้องกันทั้งระบบ (ใช้ mA, kΩ, V)
- **NFR-02 (Reliability & Clarity):** โปรแกรมต้องไม่แสดงผลลัพธ์ที่เป็นเท็จ (False Success) หากพารามิเตอร์อยู่นอกขอบเขตแบบจำลอง Shockley (เช่น VGS > 0 หรือ VDS ต่ำกว่าจุดอิ่มตัว) ต้องแสดงข้อความเตือนอย่างชัดเจน

## 3. Input / Output Contract
ใช้ระบบหน่วย **mA, kΩ, V** สอดคล้องกันทั้งระบบ:
- **Inputs:**
  - `IDSS` (mA): กระแสอิ่มตัวเมื่อ VGS = 0 V (ต้องมีค่า > 0)
  - `VP` (V): แรงดัน Pinch-off ของ N-channel JFET (ต้องมีค่า < 0)
  - `VDD` (V): แรงดันแหล่งจ่ายไฟตรง (ต้องมีค่า > 0)
  - `RD` (kΩ): ความต้านทานขา Drain (ต้องมีค่า >= 0)
  - `RS` (kΩ): ความต้านทานขา Source (ต้องมีค่า > 0)
- **Outputs:**
  - กราฟ Transfer Curve (`outputs/transfer_curve.png`) แสดงแกน X เป็น `VGS (V)` และแกน Y เป็น `ID (mA)`
  - ค่าจุดทำงาน `IDQ (mA)`, `VGSQ (V)`, `VDSQ (V)`
  - สถานะการทำงาน: `Valid (Saturation)` หรือ `WARNING: Model not applicable` พร้อมเหตุผล

## 4. Acceptance Criteria
- **AC-01 (Zero Gate-Source Voltage):** เมื่อป้อน IDSS = 8 mA, VP = -4 V และ VGS = 0 V โปรแกรมต้องคำนวณได้ ID = 8.0 mA
- **AC-02 (Cutoff Region):** เมื่อป้อน VGS <= VP (เช่น VGS = -4 V หรือ -5 V) โปรแกรมต้องให้ค่า ID = 0 mA (Cutoff)
- **AC-03 (Valid Self-Bias Q-Point):** เมื่อป้อน VDD = 15 V, RD = 2 kΩ, RS = 1 kΩ, IDSS = 8 mA, VP = -4 V โปรแกรมต้องหา Physical Root ได้ถูกต้องและแสดงสถานะ Valid
- **AC-04 (Low VDD / Non-Saturation Warning):** เมื่อเปลี่ยน VDD = 6 V (จากเงื่อนไข AC-03) ซึ่งทำให้ VDS < VGS - VP โปรแกรมต้องแสดงข้อความ WARNING แทนการยืนยันว่าเป็น Q-point ที่ถูกต้อง
- **AC-05 (Invalid Parameter Rejection):** หากป้อน VP >= 0 หรือ VGS > 0 โปรแกรมต้องแจ้ง Error/Warning ว่าอยู่นอกขอบเขตและไม่แสดงผลลัพธ์การคำนวณ

## 5. Out-of-Scope
- Web UI (Flask), Desktop GUI (Tkinter), การจำลองด้วย ngspice, การปัดค่าตัวต้านทาน E-series, P-channel JFET, MOSFET และ AC Small-Signal Analysis

## 6. Architecture & Data Flow
```mermaid
flowchart LR
    A[User Inputs<br/>CLI Parameters] --> B[Validate Module<br/>Check Units & Ranges]
    B -->|Invalid| E[Error Message<br/>Stop Execution]
    B -->|Valid| C[Transfer Model<br/>ID vs VGS Curve]
    B -->|Valid| D[Self-Bias Solver<br/>Physical Root & Saturation Check]
    C --> F[Results & Plot<br/>CLI Table + PNG Graph]
    D --> F
```
- **Validate Module:** ตรวจสอบค่าพารามิเตอร์เบื้องต้น (เช่น VP < 0, IDSS > 0)
- **Transfer Model:** คำนวณชุดข้อมูล ID ตามสมการ Shockley ในช่วง VP ถึง 0 V และสร้างกราฟ PNG
- **Self-Bias Solver:** แก้สมการจุดตัดระหว่าง Transfer Curve กับ Load Line (VGS = -ID * RS) เลือกรากที่อยู่ในช่วง VP <= VGS <= 0 และตรวจเงื่อนไข VDS >= VGS - VP
- **Results & Plot:** แสดงค่าตัวเลขพร้อมหน่วย สถานะ/คำเตือน และบันทึกไฟล์ภาพกราฟ

---
**Approval:** Design reviewed and approved by me — โครงสร้างแบ่งโมดูลชัดเจนตามหน้าที่ ใช้หน่วย mA, kΩ, V สอดคล้องกันทั้งระบบ และมีเงื่อนไขตรวจสอบ Physical Root กับ Saturation ครบถ้วนพร้อมสำหรับเริ่มเขียนโค้ด
