# Puatc Ground

> **ระบบสารสนเทศศูนย์กลางปฏิทินกิจกรรม ประชาสัมพันธ์ข่าวสาร และลงชื่อตัวแทนทำกิจกรรมออนไลน์สำหรับนักเรียนนักศึกษา วิทยาลัยเทคนิคปัว**

![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-5.107-FF4154?logo=reactquery&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%7C_Auth_%7C_Storage_%7C_Realtime-3ECF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)

**Puatc Ground** ออกแบบและพัฒนาขึ้นเพื่อยกระดับการจัดการกิจกรรมของวิทยาลัยเทคนิคปัว จากเดิมที่ประกาศหน้าเสาธงและรวบรวมรายชื่อด้วยกระดาษ ให้กลายเป็นระบบออนไลน์ที่โปร่งใส รวดเร็ว ตรวจสอบโควตารายแผนกได้ทันที และรองรับการใช้งานพร้อมกันของนักศึกษา **1,500–2,500+ คน**

- **Production URL:** [https://puatcground.vercel.app/](https://puatcground.vercel.app/)
- **ภาษาและเขตเวลา:** ภาษาไทยทั้งหมด, แสดงวันที่แบบ **พุทธศักราช (พ.ศ.)**, เขตเวลา **`Asia/Bangkok` (UTC+7)**
- **ความปลอดภัย:** บังคับสิทธิ์ระดับฐานข้อมูลด้วย **PostgreSQL RLS, Trigger และ `SECURITY DEFINER` RPCs** (ไม่พึ่งพาการซ่อน UI เพียงอย่างเดียว)

---

## สารบัญ

1. [ฟีเจอร์หลักของระบบ](#1-ฟีเจอร์หลักของระบบ)
2. [เทคโนโลยีที่ใช้ (Tech Stack)](#2-เทคโนโลยีที่ใช้-tech-stack)
3. [บทบาท สิทธิ์การใช้งาน และระบบอนุมัติกิจกรรม](#3-บทบาท-สิทธิ์การใช้งาน-และระบบอนุมัติกิจกรรม)
4. [แผนผังหน้าเว็บ (Routes)](#4-แผนผังหน้าเว็บ-routes)
5. [โครงสร้างโปรเจกต์](#5-โครงสร้างโปรเจกต์)
6. [สถาปัตยกรรมฐานข้อมูล Storage และ Edge Functions](#6-สถาปัตยกรรมฐานข้อมูล-storage-และ-edge-functions)
7. [คู่มือการติดตั้งและตั้งค่าระบบ (Setup Guide)](#7-คู่มือการติดตั้งและตั้งค่าระบบ-setup-guide)
8. [การ Deploy ขึ้น Production (Vercel)](#8-การ-deploy-ขึ้น-production-vercel)
9. [ความปลอดภัยและประสิทธิภาพสำหรับผู้ใช้จำนวนมาก](#9-ความปลอดภัยและประสิทธิภาพสำหรับผู้ใช้จำนวนมาก)
10. [คำสั่งที่ใช้บ่อยและการแก้ปัญหาเบื้องต้น](#10-คำสั่งที่ใช้บ่อยและการแก้ปัญหาเบื้องต้น)
11. [คณะผู้พัฒนา](#11-คณะผู้พัฒนา)

---

## 1. ฟีเจอร์หลักของระบบ

### สำหรับนักเรียน/นักศึกษา (`student`)
- **หน้าแรกและแดชบอร์ดส่วนตัว:** แสดงกิจกรรมที่กำลังเปิดรับสมัคร กิจกรรมประจำสัปดาห์ และรายการกิจกรรมที่ตนเองลงชื่อไว้แล้ว
- **ปฏิทินกิจกรรมรายเดือน:** แสดงกิจกรรมแยกสีตามสถานะ (`เปิดรับสมัคร`, `ยังไม่เปิด`, `เต็มแล้ว`, `ปิดรับสมัคร`) กรองตามระดับชั้น **ปวช. / ปวส.** และรวมการ์ดอัตโนมัติสำหรับกิจกรรมแบบทำรวม
- **ระบบลงชื่อตัวแทน (รายบุคคล & รายทีม):**
  - **รายบุคคล (`individual`):** ลงชื่อได้ 1 ครั้งต่อระดับกิจกรรม ลงแล้วเป็นตัวแทนทันทีโดยไม่ต้องรออนุมัติซ้ำ
  - **รายทีม (`booth`):** หัวหน้าทีมสามารถค้นหาเพื่อนที่สมัครสมาชิกแล้วผ่าน `TeamMemberPicker` เพื่อเพิ่มเข้าทีมพร้อมกันในธุรกรรมเดียว (`register_team`) พร้อมแก้ไขสมาชิกหรือยกเลิกทั้งทีมได้
  - บังคับตรวจระดับชั้น (ปวช./ปวส.), ช่วงเวลาเปิด-ปิดรับสมัคร, โควตาสูงสุดต่อแผนก และช่องฟอร์มบังคับที่ฝั่งฐานข้อมูล
- **แก้ไข/ยกเลิกด้วยตนเอง:** แก้คำตอบฟอร์ม เพิ่ม/ลดสมาชิกในทีม หรือยกเลิกการลงชื่อได้ตลอดเวลาก่อนปิดรับสมัคร
- **รายชื่อตัวแทน (`/roster`):** ตรวจสอบรายชื่อผู้สมัคร แยกตามปีการศึกษา ระดับชั้น แผนกวิชา ค้นหาชื่อ/รหัสนักศึกษา และดูแถบสรุปโควตารายแผนก (พร้อมตัวเลือกแสดงแผนกที่ยังส่งตัวแทนไม่ครบ)
- **โปรไฟล์และประวัติการเข้าร่วม (`/profile`):** แก้ไขข้อมูลส่วนตัว อัปโหลดรูปโปรไฟล์ เปลี่ยนรหัสผ่าน และดูไทม์ไลน์ประวัติการลงชื่อทั้งหมด
- **กู้รหัสผ่านด้วยตนเอง (`/forgot-password`):** ขอรหัส **OTP 6 หลัก** ส่งไปยังอีเมลติดต่อที่ลงทะเบียนไว้ เพื่อตั้งรหัสผ่านใหม่ได้เองโดยไม่ต้องรอแอดมิน
- **ส่งคำติชม/แจ้งปัญหา:** ส่งข้อเสนอแนะถึงผู้ดูแลระบบได้โดยตรงจากหน้าเว็บ

### สำหรับผู้จัดกิจกรรม (`organizer`)
- **สร้างและจัดการกิจกรรมของตนเอง:**
  - กรอกข้อมูลทั่วไป (ชื่อกิจกรรม, รายละเอียด, สถานที่จัด, เบอร์ติดต่อ, หมวดหมู่, ปีการศึกษา, ประเภทการลงชื่อ)
  - ตั้งค่าระดับที่เข้าร่วม (**ปวช. / ปวส.** เลือก 1 ระดับ, ทำรวมวันเดียวกัน, หรือทำแยกคนละวัน/เวลา/โควตาขั้นต่ำ-สูงสุดต่อแผนก)
  - **อัปโหลดและครอปโปสเตอร์กิจกรรม:** รองรับการซูม เลื่อน และปรับสัดส่วน `3:1` (แบนเนอร์), `12:5` (การ์ดกว้าง), `16:9` (ไวด์สกรีน) ด้วย `ImageCropperModal`
  - **Form Builder 8 ประเภทช่องกรอก:** ข้อความสั้น (`text`), ข้อความยาว (`textarea`), ตัวเลข (`number`), ตัวเลือกเดียว (`select`), หลายตัวเลือก (`multiselect`), ช่องติ๊กถูก (`checkbox`), วันที่ (`date`) และอัปโหลดรูปภาพ (`image`) พร้อมกำหนดช่องบังคับและระบุระดับชั้นเฉพาะได้ (ลบแบบ Soft Delete เพื่อไม่ให้คำตอบเก่าหาย)
- **คัดลอกกิจกรรมข้ามปี (`copy_event`):** คัดลอกกิจกรรม ระดับที่เข้าร่วม (เลื่อนวันอัตโนมัติ +1 ปี) และช่องฟอร์มทั้งหมดไปยังปีการศึกษาใหม่ได้ในคลิกเดียว
- **รายงานและส่งออก CSV (`/reports`):** ดูสถิติการลงชื่อรายแผนกและส่งออกรายชื่อพร้อมคำตอบฟอร์มเป็นไฟล์ **CSV (UTF-8 with BOM)** สำหรับกิจกรรมที่ตัวเองสร้างหรือได้รับมอบหมาย

### สำหรับผู้ดูแลระบบ (`admin`)
- **อนุมัติกิจกรรม:** ตรวจสอบและกดอนุมัติกิจกรรมที่ผู้จัดส่งเข้ามา พร้อมระบบส่งอีเมลแจ้งเตือนผู้จัดและนักศึกษาทุกคนอัตโนมัติ
- **แจ้งเตือนแบบ Realtime:** แสดงตัวเลข Badge บนแถบเมนูสำหรับกิจกรรมรออนุมัติและคำติชมที่ยังไม่อ่าน อัปเดตทันทีผ่าน Supabase Realtime
- **จัดการผู้ใช้ (`/admin/users`):** ค้นหา/กรองตามแผนก ระดับชั้น บทบาท (รองรับ Server-side Pagination), เปลี่ยนบทบาท (`student` / `organizer` / `admin`), มอบหมายระดับกิจกรรมที่ผู้จัดดูแล, รีเซ็ตรหัสผ่านพร้อมส่งอีเมลแจ้ง และลบบัญชีผู้ใช้
- **จัดการหมวดกิจกรรมและแผนกวิชา (`/admin/settings`):** เพิ่ม แก้ไขชื่อ และลบหมวดหมู่หรือแผนกวิชา
- **จัดการคำติชม (`/admin/feedbacks`):** อ่านและทำเครื่องหมายอ่านแล้ว/ยังไม่อ่านสำหรับข้อเสนอแนะจากผู้ใช้

### ระบบแจ้งเตือนอัตโนมัติทางอีเมล (Brevo API)
ส่งอีเมล HTML ภาษาไทยพร้อมตราวิทยาลัยเทคนิคปัว ผ่าน Edge Function `send-email` ในเหตุการณ์ต่อไปนี้:
- ยืนยันการลงชื่อสำเร็จ (`registered`) รวมถึงแจ้งสมาชิกที่ถูกหัวหน้าทีมเพิ่มเข้าทีม (`notify_team_members_added`)
- แจ้งผู้ดูแลระบบเมื่อมีผู้จัดขออนุมัติกิจกรรมใหม่ หรือมีผู้ใช้ส่งคำติชมใหม่ (`pg_net` Trigger)
- แจ้งผู้จัดกิจกรรมและนักศึกษาทุกคนเมื่อกิจกรรมได้รับอนุมัติ/เปิดรับสมัคร (`event_open` / `event_approved` / `new_event_notify`)
- แจ้งเตือนกิจกรรมใกล้ปิดรับสมัคร (`closing_soon`), กำลังจะเริ่ม/เริ่มดำเนินการ (`event_starting`), และสิ้นสุดลงแล้ว (`event_ended`) ผ่าน `pg_cron` และ `cron-event-notify`
- ส่งรหัส OTP 6 หลักสำหรับลืมรหัสผ่าน หรือรหัสผ่านใหม่ที่ผู้ดูแลรีเซ็ตให้ (`password_reset`)

---

## 2. เทคโนโลยีที่ใช้ (Tech Stack)

| ชั้นงาน | เทคโนโลยี / เวอร์ชัน | บทบาทหน้าที่ |
|---|---|---|
| **UI Framework** | React `19.3.1`, React DOM `19.3.1` | สร้างส่วนติดต่อผู้ใช้แบบ SPA |
| **Build Tool** | Vite `7.3.7`, `@vitejs/plugin-react` `5.2.0` | Dev server, bundling, manual vendor chunks |
| **Styling** | Tailwind CSS `4.3.5` (`@tailwindcss/vite`) | ระบบดีไซน์ธีม Cobalt/Indigo, ฟอนต์ `Anuphan`, Aurora background |
| **Routing** | React Router DOM `7.18.5` | Route-level code splitting (`React.lazy`) และป้องกันสิทธิ์ตามบทบาท |
| **Server State** | TanStack React Query `5.107.1` | Caching, background refetch, retry เมื่อเน็ตสะดุด, invalidation |
| **Icons** | Lucide React `1.70.0` | ชุดไอคอน SVG น้ำหนักเบา |
| **Backend / DB** | Supabase (`@supabase/supabase-js` `2.119.0`) | PostgreSQL, Auth, Storage, RLS, Triggers, RPCs, Realtime, Edge Functions (Deno) |
| **Email Service** | Brevo Transactional Email API v3 | ส่งอีเมลแจ้งเตือนและรหัส OTP ผ่าน Edge Function `send-email` |
| **Hosting** | Vercel | โฮสต์ SPA พร้อม Security Headers, CSP และ Asset Caching |

---

## 3. บทบาท สิทธิ์การใช้งาน และระบบอนุมัติกิจกรรม

### ตารางเปรียบเทียบสิทธิ์ตามบทบาท

| ความสามารถ | นักเรียน (`student`) | ผู้จัดกิจกรรม (`organizer`) | ผู้ดูแลระบบ (`admin`) |
|---|:---:|:---:|:---:|
| ดูหน้าเกี่ยวกับเรา (`/about`) | ได้ (ไม่ต้องล็อกอินก็ได้) | ได้ | ได้ |
| ดูปฏิทินกิจกรรมที่อนุมัติแล้ว และรายชื่อตัวแทน | ได้ | ได้ | ได้ |
| ลงชื่อกิจกรรม (รายบุคคล/รายทีม) และแก้/ยกเลิกก่อนปิดรับสมัคร | ได้ | ได้ | ได้ (ข้ามเงื่อนไขเวลา/ระดับได้) |
| แก้ไขโปรไฟล์ส่วนตัว / เปลี่ยนรหัสผ่าน / ส่งคำติชม | ได้ | ได้ | ได้ |
| สร้างกิจกรรมใหม่และ Form Builder | — | ได้ (สถานะ `รออนุมัติ`) | ได้ (`อนุมัติแล้ว` ทันที) |
| แก้ไข/ลบกิจกรรม | — | เฉพาะของตัวเองตอน `รออนุมัติ` (หลังอนุมัติแก้ได้เฉพาะโปสเตอร์) | ได้ทุกกิจกรรมตลอดเวลา |
| อนุมัติกิจกรรม | — | — | ได้ |
| คัดลอกกิจกรรมข้ามปี | — | เฉพาะกิจกรรมที่ตัวเองสร้าง (สำเนาเป็น `รออนุมัติ`) | ได้ทุกกิจกรรม |
| ดูหน้ารายงาน (`/reports`) และส่งออก CSV | — | เฉพาะกิจกรรมที่สร้างหรือได้รับมอบหมาย | ได้ทุกกิจกรรม |
| จัดการผู้ใช้ / เปลี่ยนบทบาท / รีเซ็ตรหัสผ่าน / ลบบัญชี | — | — | ได้ |
| จัดการหมวดกิจกรรม แผนกวิชา และคำติชม | — | — | ได้ |

### ขั้นตอนระบบอนุมัติกิจกรรม

```mermaid
flowchart LR
    A["ผู้จัดกิจกรรมสร้างกิจกรรม"] --> B["สถานะ: รออนุมัติ (pending)"]
    B --> C["แจ้งเตือน Admin ทางอีเมล + Badge"]
    B -. "แก้ไขข้อมูล / ระดับ / ฟอร์ม / ลบได้" .-> B
    C --> D{"Admin ตรวจสอบและกดอนุมัติ"}
    E["Admin สร้างกิจกรรม"] --> F["สถานะ: อนุมัติแล้ว (approved)"]
    D --> F
    F --> G["ส่งอีเมลแจ้งผู้จัด + นักศึกษา"]
    F --> H["นักเรียนเห็นในปฏิทินและลงชื่อได้ทันที"]
    F -. "ล็อกโครงสร้างหลักสำหรับผู้จัด" .-> I["ผู้จัดดูรายงาน / ส่งออก CSV / แก้โปสเตอร์ได้"]
```

> **หมายเหตุ:** การลงชื่อของนักเรียน **ไม่มีขั้นตอนอนุมัติ** — เมื่อกิจกรรมอยู่ในสถานะ `approved` และอยู่ในช่วงเปิดรับสมัคร ลงชื่อแล้วเป็นตัวแทนทันที

---

## 4. แผนผังหน้าเว็บ (Routes)

กำหนดไว้ใน [`src/App.jsx`](src/App.jsx):

| Path | คอมโพเนนต์ | สิทธิ์การเข้าถึง | คำอธิบาย |
|---|---|---|---|
| `/login` | `LoginPage` | สาธารณะ | เข้าสู่ระบบด้วยรหัสนักศึกษา + รหัสผ่าน |
| `/register` | `RegisterPage` | สาธารณะ | สมัครสมาชิกใหม่ (เลือกแผนก ระดับชั้น ห้อง และกรอกข้อมูลติดต่อ) |
| `/forgot-password` | `ForgotPasswordPage` | สาธารณะ | กู้รหัสผ่านด้วยรหัส OTP 6 หลักทางอีเมล |
| `/about` | `AboutPage` | สาธารณะ & ล็อกอินแล้ว | ข้อมูลระบบ วิสัยทัศน์ เวลาทำการ และช่องทางติดต่อผู้พัฒนา |
| `/` | `HomePage` | ผู้ใช้ที่ล็อกอิน | หน้าแรก: กิจกรรมเปิดรับสมัคร, กิจกรรมสัปดาห์นี้, กิจกรรมของฉัน |
| `/events` | `EventsPage` | ผู้ใช้ที่ล็อกอิน | ปฏิทินกิจกรรมรายเดือนและรายการกิจกรรมที่เปิดรับสมัคร |
| `/events/:eventId` | `EventDetailPage` | ผู้ใช้ที่ล็อกอิน | รายละเอียดกิจกรรม โปสเตอร์ ฟอร์มลงชื่อ (รายบุคคล/รายทีม) และโควตาแผนก |
| `/roster` | `RosterPage` | ผู้ใช้ที่ล็อกอิน | รายชื่อตัวแทนทั้งหมด กรองตามปี/ระดับ/แผนก และส่งออก CSV (เฉพาะ Admin/Organizer) |
| `/profile` | `ProfilePage` | ผู้ใช้ที่ล็อกอิน | โปรไฟล์ส่วนตัว เปลี่ยนรหัสผ่าน และประวัติการลงชื่อทั้งหมด |
| `/reports` | `ReportsPage` | `admin`, `organizer` | สรุปยอดรายแผนก/ระดับชั้น และส่งออก CSV |
| `/admin/events` | `AdminEventsPage` | `admin`, `organizer` | รายการจัดการกิจกรรม กดอนุมัติ คัดลอกข้ามปี และลบกิจกรรม |
| `/admin/events/new` | `EventEditorPage` | `admin`, `organizer` | สร้างกิจกรรมใหม่ |
| `/admin/events/:id/edit` | `EventEditorPage` | `admin`, `organizer` | แก้ไขกิจกรรม 4 แท็บ: ข้อมูลทั่วไป, ระดับที่เข้าร่วม, โปสเตอร์, ฟอร์มลงชื่อ |
| `/admin/settings` | `SettingsPage` | `admin` | จัดการหมวดกิจกรรมและรายชื่อแผนกวิชา |
| `/admin/users` | `UsersPage` | `admin` | จัดการผู้ใช้ เปลี่ยนบทบาท มอบหมายผู้จัด รีเซ็ตรหัสผ่าน ลบบัญชี |
| `/admin/feedbacks` | `FeedbacksPage` | `admin` | กล่องข้อความคำติชมและข้อเสนอแนะจากผู้ใช้ |

---

## 5. โครงสร้างโปรเจกต์

```text
website/
├── public/                              # ไฟล์ Static, รูปภาพ, SEO (robots.txt, sitemap.xml, security.txt)
│   ├── .well-known/security.txt
│   ├── college-aerial.jpg               # ภาพ OG/Social preview
│   ├── home-hero-bg.jpg                 # ภาพพื้นหลังหน้าหลัก
│   ├── logo.png                         # ตราวิทยาลัยเทคนิคปัว
│   ├── robots.txt
│   └── sitemap.xml
├── src/
│   ├── api/                             # ชั้นเชื่อมต่อ Supabase ทั้งหมด (UI ห้ามเรียก supabase ตรง)
│   │   ├── auth.js                      # signIn/signUp (มี 429 retry+jitter), signOut, OTP reset
│   │   ├── email.js                     # เรียก Edge Function send-email และ RPC แจ้งเตือนทีม/อนุมัติ
│   │   ├── events.js                    # CRUD กิจกรรม, ระดับกิจกรรม, ช่องฟอร์ม, ผู้จัด, copy_event
│   │   ├── feedbacks.js                 # ส่ง/อ่าน/ทำเครื่องหมายอ่านคำติชม
│   │   ├── profiles.js                  # โปรไฟล์, listUsers (server pagination), reset/delete user
│   │   ├── registrations.js             # ลงชื่อเดี่ยว/ทีม, search_members, แก้คำตอบ, ยกเลิก, counts
│   │   ├── roster.js                    # ดึง registration_roster แบบแบ่งหน้าทีละ 1,000 แถว
│   │   ├── storage.js                   # อัปโหลด avatars, form-uploads, event-posters (ตรวจ MIME/กัน SVG)
│   │   └── taxonomy.js                  # CRUD แผนกวิชา (departments) และหมวดกิจกรรม (event_categories)
│   ├── components/
│   │   ├── auth/                        # AuthLayout, AuthPanel
│   │   ├── layout/                      # AppLayout (Navbar, Admin badges, Realtime), Footer
│   │   ├── ui/                          # Button, ConfirmDialog, Field, ImageCropperModal, Modal, Pagination, States, Toast
│   │   ├── AnswersSummary.jsx           # แสดงสรุปคำตอบฟอร์ม
│   │   ├── Avatar.jsx                   # รูปโปรไฟล์พร้อม fallback
│   │   ├── Badges.jsx                   # ป้ายสถานะ (ApprovalBadge, LevelBadge, StatusBadge)
│   │   ├── Crest.jsx                    # ตราวิทยาลัย
│   │   ├── DeptSummaryBar.jsx           # แถบสรุปโควตาการลงชื่อรายแผนก
│   │   ├── DynamicForm.jsx              # เรนเดอร์ฟอร์มลงชื่อจาก Form Builder ทั้ง 8 ชนิด
│   │   ├── EventCard.jsx                # การ์ดกิจกรรมและแถบเลื่อนบนมือถือ
│   │   ├── NetworkStatusBanner.jsx      # แถบแจ้งเตือนสถานะออนไลน์/ออฟไลน์และรีเฟรชอัตโนมัติ
│   │   └── TeamMemberPicker.jsx         # ตัวค้นหาและเลือกเพื่อนร่วมทีม
│   ├── content/
│   │   └── about.js                     # เนื้อหาหน้า "เกี่ยวกับเรา" และข้อมูลติดต่อผู้พัฒนา
│   ├── context/
│   │   ├── AuthContext.jsx              # จัดการ session, โปรไฟล์, ล้างแคชเมื่อสลับบัญชี, silent sync
│   │   └── AuthTransitionContext.jsx    # แอนิเมชันเปลี่ยนผ่านหน้า Auth
│   ├── hooks/
│   │   ├── useQueries.js                # รวม React Query hooks ทั้งระบบ
│   │   └── useRealtimeSync.js           # เชื่อม Supabase Realtime สำหรับ Admin/Organizer (debounce 350ms)
│   ├── lib/
│   │   ├── answers.js                   # กรองช่องฟอร์มตามระดับชั้น ตรวจคำตอบ และจัดรูปแบบข้อความ
│   │   ├── constants.js                 # LEVELS, FIELD_TYPES, REGISTRATION_TYPES, ROLE_LABELS, limits
│   │   ├── csv.js                       # ส่งออก CSV UTF-8 BOM + ป้องกัน CSV Formula Injection
│   │   ├── errors.js                    # แปลข้อความ Error จาก Supabase/PostgreSQL เป็นภาษาไทย
│   │   ├── eventStatus.js               # คำนวณสถานะเปิด/ยังไม่เปิด/เต็ม/ปิดรับสมัคร
│   │   ├── format.js                    # วันที่ พ.ศ., เวลา Asia/Bangkok, ปฏิทินเดือน, ชื่อเต็ม
│   │   ├── rosterCsv.js                 # จัดรูปคอลัมน์รายชื่อตัวแทน + คำตอบฟอร์มสำหรับส่งออก CSV
│   │   ├── safeBrowser.js               # Safe wrapper สำหรับ localStorage และ crypto.randomUUID
│   │   ├── sanitize.js                  # กรอง HTML brackets และตรวจสอบ URL ปลอดภัย
│   │   └── supabase.js                  # Supabase client พร้อม resilientFetch (timeout + GET retry)
│   ├── pages/
│   │   ├── admin/                       # AdminEventsPage, EventEditorPage, FormBuilder, FeedbacksPage, SettingsPage, UsersPage
│   │   ├── auth/                        # LoginPage, RegisterPage, ForgotPasswordPage
│   │   ├── events/                      # EventsPage, EventDetailPage
│   │   ├── profile/                     # ProfilePage
│   │   ├── reports/                     # ReportsPage
│   │   ├── roster/                      # RosterPage
│   │   ├── AboutPage.jsx
│   │   └── HomePage.jsx
│   ├── App.jsx                          # Router, Guards (RequireAuth, RequireRole), ErrorBoundary
│   ├── index.css                        # Tailwind v4 theme, custom scrollbar, animations
│   └── main.jsx                         # Entry point + QueryClient config
├── supabase/
│   ├── config.toml                      # ค่าตั้งค่า Supabase CLI / Functions
│   ├── schema.sql                       # ฐานข้อมูลหลักทั้งหมด (ตาราง, Trigger, RPC, View, RLS, Storage, 10 แผนก)
│   ├── reset.sql                        # สคริปต์ล้างโครงสร้างที่ schema.sql สร้างไว้
│   ├── migration-organizer-approval.sql # อัปเดตฐานข้อมูลเวอร์ชันเก่าเพิ่มระบบอนุมัติ (schema.sql ล่าสุดมีแล้ว)
│   ├── migration-team-registration.sql  # ระบบลงชื่อแบบทีมและค้นหาสมาชิก
│   ├── migration-forgot-password.sql    # ระบบลืมรหัสผ่าน OTP 6 หลักทางอีเมล
│   ├── migration-admin-notifications.sql# แจ้งเตือน Admin ทางอีเมลเมื่อมีกิจกรรมรออนุมัติ/คำติชมใหม่
│   ├── migration-event-time-notifications.sql # pg_cron แจ้งเตือนเวลาเริ่ม/จบกิจกรรม + log กันส่งซ้ำ
│   ├── migration-realtime.sql           # เปิด supabase_realtime publication บนตารางหลัก
│   ├── migration-scale-indexes.sql      # GIN Trgm และ composite/partial indexes สำหรับ 1,500–2,500+ คน
│   ├── migration-security-hardening.sql # ล็อกสิทธิ์ cron, RPC แจ้งเพื่อนร่วมทีม, rate limit OTP รายวัน
│   ├── migration-db-cleanup-cron.sql    # pg_cron ล้าง log เก่าอัตโนมัติทุกสัปดาห์
│   └── functions/                       # Supabase Edge Functions (Deno)
│       ├── send-email/index.ts          # ส่งอีเมลผ่าน Brevo API (8 templates)
│       ├── notify-event-approved/index.ts # แจ้งเตือนผู้จัดและนักศึกษาแบบ batch เมื่อกิจกรรมอนุมัติ
│       ├── cron-event-notify/index.ts   # ส่งอีเมลใกล้ปิดรับสมัคร/เริ่มกิจกรรม/จบกิจกรรม
│       └── delete-user/index.ts         # ลบผู้ใช้ผ่าน Admin Auth API (ตรวจสิทธิ์ Admin)
├── .env.example                         # ตัวอย่างตัวแปรสภาพแวดล้อม
├── index.html                           # HTML หลัก + SEO Meta + Open Graph + JSON-LD + ฟอนต์ Anuphan
├── package.json
├── start.bat                            # สคริปต์ดับเบิลคลิกเปิด dev server + เบราว์เซอร์บน Windows
├── vercel.json                          # Security Headers, CSP, Asset Cache, SPA Rewrites
└── vite.config.js                       # Vite + Tailwind v4 + manualChunks
```

---

## 6. สถาปัตยกรรมฐานข้อมูล Storage และ Edge Functions

### 6.1 ตารางข้อมูลหลัก (PostgreSQL)

| ตาราง | หน้าที่ | หมายเหตุสำคัญ |
|---|---|---|
| `departments` | รายชื่อแผนกวิชา | อ่านได้โดยไม่ต้องล็อกอิน (ใช้หน้าสมัครสมาชิก); มีข้อมูลจริง 10 แผนกใน `schema.sql` |
| `profiles` | โปรไฟล์ผู้ใช้ 1:1 กับ `auth.users` | สร้างอัตโนมัติผ่าน Trigger `on_auth_user_created`; กันแก้ `role`/`student_code` ด้วย Trigger |
| `event_categories` | หมวดหมู่กิจกรรม | จัดการโดย Admin |
| `events` | ข้อมูลกิจกรรมหลัก | เก็บ `approval_status`, `created_by`, `registration_type` (`individual`/`booth`), `location`, `contact_phone`, `poster_url` |
| `event_levels` | ระดับที่เข้าร่วมของกิจกรรม (`ปวช.`/`ปวส.`) | รองรับทำรวม/ทำแยก, เก็บ `event_date`, `event_start_time`, `event_end_time`, `reg_open_at`, `reg_close_at`, `min_per_dept`, `max_per_dept` |
| `event_form_fields` | ช่องฟอร์มของกิจกรรมจาก Form Builder | เก็บ `field_type`, `options` (JSONB), `applies_to_level`, `is_active` (soft delete) |
| `registrations` | รายการลงชื่อตัวแทน | เก็บ `answers` (JSONB ผูกด้วย field `id`), `team_id`, `registered_by`, `cancelled_at`; ใช้ `pg_advisory_xact_lock` กันเกินโควตาตอนกดพร้อมกัน |
| `event_organizers` | จับคู่ผู้จัดกิจกรรมกับระดับกิจกรรมที่ดูแล | ใช้กำหนดสิทธิ์ดูหน้ารายงานและส่งออก CSV |
| `feedbacks` | คำติชม/ข้อเสนอแนะถึงผู้ดูแลระบบ | มี Trigger แจ้งเตือน Admin ทางอีเมลเมื่อมีข้อความใหม่ |
| `password_reset_otps` | รหัส OTP กู้รหัสผ่าน | เก็บเฉพาะค่า **SHA-256 Hash** ปิด RLS ไม่ให้ Client อ่าน/เขียนตรง |
| `event_notification_logs` | บันทึกการส่งอีเมลแจ้งเตือน | กันส่งซ้ำแบบ atomic (`started`, `ended`, `team_added`) |

### 6.2 Views และ RPC Functions สำคัญ

- **Views (เปิดให้เฉพาะ `authenticated`):**
  - `registration_roster` — รายชื่อตัวแทนที่ยังไม่ยกเลิก พร้อมข้อมูลแผนกและทีม (ไม่เปิดเผยอีเมล/เบอร์โทรส่วนตัว)
  - `dept_registration_counts` — สรุปยอดผู้ลงชื่อทุกแผนก × ทุกระดับกิจกรรม พร้อมแฟล็ก `is_below_min` และ `is_full`
- **RPC Functions (`SECURITY DEFINER`):**
  - **การลงชื่อและทีม:** `register_team`, `update_team_registration`, `cancel_registration`, `cancel_team_registration`, `update_registration_answers`, `search_members`, `notify_team_members_added`
  - **การจัดการกิจกรรม:** `copy_event`
  - **บัญชีและรหัสผ่าน:** `request_password_reset_otp`, `reset_password_with_otp`, `admin_reset_password`, `admin_delete_user`
  - **งานเบื้องหลัง (`pg_cron` เท่านั้น):** `dispatch_event_time_notifications`, `cleanup_old_system_logs`

### 6.3 Storage Buckets

| Bucket | การใช้งาน | ข้อจำกัดฝั่งแอป |
|---|---|---|
| `avatars` | รูปโปรไฟล์ผู้ใช้ (`<user_id>/avatar_<ts>.<ext>`) | ไม่เกิน **2 MB** |
| `form-uploads` | รูปภาพที่อัปโหลดในฟอร์มลงชื่อ (`<user_id>/<uuid>.<ext>`) | ไม่เกิน **5 MB** |
| `event-posters` | โปสเตอร์กิจกรรม (`<event_id>/poster_<ts>.<ext>`) | อัปโหลดและครอปโดย Admin / Organizer |

> ทุก Bucket อนุญาตเฉพาะไฟล์ภาพแบบ Raster (`JPG`, `PNG`, `WEBP`, `GIF`, `AVIF`) และ**บล็อกไฟล์ `SVG` (กัน XSS) และ `HEIC/HEIF`** อัตโนมัติใน [`src/api/storage.js`](src/api/storage.js)

### 6.4 Supabase Edge Functions

| Function | หน้าที่ | Secrets / Env ที่ต้องใช้ |
|---|---|---|
| `send-email` | ส่งอีเมลผ่าน Brevo API v3 (รองรับ 8 templates: `registered`, `closing_soon`, `event_ended`, `event_open`, `password_reset`, `event_starting`, `event_approved`, `new_event_notify`) | `BREVO_API_KEY`, `FROM_EMAIL` |
| `notify-event-approved` | ส่งแจ้งเตือนให้ผู้จัดและนักศึกษาทุกคนแบบแบ่งชุด (batch 10, แบ่งหน้าทีละ 1,000 แถว) | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| `cron-event-notify` | ตรวจสอบกิจกรรมใกล้ปิดรับสมัคร (08:00 น. เวลาไทย), กำลังจะเริ่ม (10–25 นาทีล่วงหน้า), และเพิ่งจบ | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` |
| `delete-user` | ลบบัญชีจาก `auth.users` ด้วย Admin Auth API (ตรวจสิทธิ์ Admin และกันลบตัวเอง) | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |

---

## 7. คู่มือการติดตั้งและตั้งค่าระบบ (Setup Guide)

### ความต้องการของระบบ
- **Node.js 24 ขึ้นไป** (แนะนำใช้งานบน Windows / macOS / Linux)
- บัญชี **Supabase** (ใช้งานแพ็กเกจ Free ได้)
- บัญชี **Brevo** (สำหรับส่งอีเมลแจ้งเตือนและ OTP — ไม่บังคับหากทดสอบเฉพาะหน้าเว็บ)
- **Supabase CLI** (กรณีต้องการ Deploy Edge Functions)

### ขั้นที่ 1: ตั้งค่า Supabase และฐานข้อมูล

1. สร้างโปรเจกต์ใหม่ที่ [Supabase Dashboard](https://supabase.com/dashboard) และจด **Project URL** กับ **Publishable (anon) Key** จาก **Project Settings → API**
2. **ปิดการยืนยันอีเมล (Confirm email):**
   - ไปที่ **Authentication → Sign In / Providers → Email** แล้วปิด **"Confirm email"**
   - เนื่องจากระบบแปลงรหัสนักศึกษาเป็นอีเมลสังเคราะห์ `<รหัสนักศึกษา>@puatc.local` เพื่อใช้ล็อกอิน (อีเมลจริงเก็บในคอลัมน์ `profiles.email` สำหรับแจ้งเตือนและ OTP)
3. **เปิด Extensions ที่จำเป็น:** ไปที่ **Database → Extensions** หรือให้สคริปต์ migration เปิดให้ ได้แก่ `pgcrypto`, `pg_net`, `pg_cron`, `pg_trgm`
4. **รันสคริปต์ฐานข้อมูลใน SQL Editor ตามลำดับ:**
   1. [`supabase/schema.sql`](supabase/schema.sql) — สร้างตารางหลัก, Trigger, RPC, View, RLS, Storage (`avatars`, `form-uploads`) และรายชื่อแผนกวิชาจริง 10 แผนก
   2. เพิ่มคอลัมน์เสริมและ Bucket สำหรับฟีเจอร์โปสเตอร์/สถานที่/เวลาจัดกิจกรรม (หากตั้งฐานข้อมูลใหม่เอี่ยมจาก `schema.sql`):
      ```sql
      alter table public.events
        add column if not exists location text not null default '',
        add column if not exists contact_phone text not null default '',
        add column if not exists poster_url text not null default '';

      alter table public.event_levels
        add column if not exists event_start_time time,
        add column if not exists event_end_time time;

      insert into storage.buckets (id, name, public)
      values ('event-posters', 'event-posters', true)
      on conflict (id) do nothing;
      ```
      *(ตั้ง Storage Policy ของ bucket `event-posters` ให้ `public` อ่านได้ และ `admin`/`organizer` อัปโหลด/แก้ไข/ลบได้)*
   3. รันไฟล์ Migration เพิ่มเติมตามลำดับ (ไฟล์ทั้งหมดออกแบบให้รันซ้ำได้อย่างปลอดภัย):
      1. [`supabase/migration-team-registration.sql`](supabase/migration-team-registration.sql) — ระบบลงชื่อแบบทีม
      2. [`supabase/migration-forgot-password.sql`](supabase/migration-forgot-password.sql) — ระบบลืมรหัสผ่าน OTP
      3. [`supabase/migration-admin-notifications.sql`](supabase/migration-admin-notifications.sql) — แจ้งเตือน Admin ทางอีเมล
      4. [`supabase/migration-event-time-notifications.sql`](supabase/migration-event-time-notifications.sql) — Cron แจ้งเตือนเริ่ม/จบกิจกรรมทุก 5 นาที
      5. [`supabase/migration-realtime.sql`](supabase/migration-realtime.sql) — เปิด Supabase Realtime
      6. [`supabase/migration-scale-indexes.sql`](supabase/migration-scale-indexes.sql) — ดัชนีรองรับผู้ใช้จำนวนมาก
      7. [`supabase/migration-security-hardening.sql`](supabase/migration-security-hardening.sql) — ล็อกสิทธิ์ RPC, แจ้งทีมฝั่งเซิร์ฟเวอร์, Rate limit OTP รายวัน
      8. [`supabase/migration-db-cleanup-cron.sql`](supabase/migration-db-cleanup-cron.sql) — Cron ล้าง log เก่าทุกวันอาทิตย์ 10:00 น. (เวลาไทย)

   > **สำคัญเมื่อติดตั้งบน Supabase โปรเจกต์ใหม่:** ในไฟล์ `migration-forgot-password.sql`, `migration-admin-notifications.sql`, `migration-event-time-notifications.sql` และ `migration-security-hardening.sql` มี URL ของ Edge Function (`https://<project-ref>.supabase.co/functions/v1/send-email`) ฝังอยู่ในคำสั่ง `net.http_post` ให้เปลี่ยน `<project-ref>` เป็นโปรเจกต์ของคุณก่อนกด Run

   > **หมายเหตุ:** ไฟล์ [`supabase/migration-organizer-approval.sql`](supabase/migration-organizer-approval.sql) ใช้เฉพาะฐานข้อมูลเวอร์ชันแรกที่รันก่อนมีระบบอนุมัติเท่านั้น (หากรัน `schema.sql` ล่าสุดแล้ว ไม่ต้องรันซ้ำ) และสำหรับฟังก์ชันแอดมิน `admin_reset_password` / `admin_delete_user` ที่เรียกจากหน้า `UsersPage` ต้องสร้าง RPC เพิ่มเติมใน SQL Editor (หรือเชื่อมกับ Edge Function `delete-user`) ตามสิทธิ์ของโปรเจกต์

### ขั้นที่ 2: Deploy Supabase Edge Functions (สำหรับระบบอีเมล)

```bash
# ล็อกอินและผูกโปรเจกต์ Supabase
npx supabase login
npx supabase link --project-ref <project-ref>

# ตั้งค่า Secrets สำหรับ Brevo และ Cron
npx supabase secrets set BREVO_API_KEY=<your-brevo-api-key>
npx supabase secrets set FROM_EMAIL=<verified-sender-email>
npx supabase secrets set CRON_SECRET=<random-secret-string>

# Deploy Edge Functions
npx supabase functions deploy send-email --no-verify-jwt
npx supabase functions deploy notify-event-approved
npx supabase functions deploy cron-event-notify --no-verify-jwt
npx supabase functions deploy delete-user
```

### ขั้นที่ 3: ตั้งค่าโปรเจกต์ฝั่ง Frontend

```bash
# 1. ติดตั้ง dependencies
npm install
```

คัดลอกไฟล์ `.env.example` เป็น `.env` แล้วใส่ค่าจาก Supabase Dashboard → **Project Settings → API**:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-anon-key>
```

> **คำเตือนความปลอดภัย:** ใช้เฉพาะ **Publishable (`anon`) Key** เท่านั้น **ห้ามใส่ `service_role` key ในไฟล์ `.env` หรือฝั่ง Frontend เด็ดขาด**

จากนั้นเริ่มเซิร์ฟเวอร์พัฒนา:

```bash
npm run dev
```

หรือบน Windows สามารถดับเบิลคลิกไฟล์ [`start.bat`](start.bat) เพื่อรัน `npm run dev` และเปิด `http://localhost:5173` อัตโนมัติ

> **สำคัญ:** Vite อ่านไฟล์ `.env` เฉพาะตอนเริ่มต้น หากแก้ไข `.env` ต้องหยุดและรัน `npm run dev` ใหม่ทุกครั้ง

### ขั้นที่ 4: ตั้งผู้ดูแลระบบ (Admin) คนแรก

ผู้ใช้ที่สมัครผ่านหน้าเว็บจะได้รับบทบาท `student` เสมอ ให้สมัครบัญชีผ่านหน้า `/register` ก่อน 1 บัญชี จากนั้นเปิด **Supabase SQL Editor** แล้วรัน:

```sql
update public.profiles
set role = 'admin'
where student_code = 'รหัสนักศึกษาของคุณ';
```

*(การรันใน SQL Editor โดยตรงไม่มี `auth.uid()` จึงผ่าน Trigger `protect_profile_fields` ได้ ส่วนการแก้ไขผ่านเว็บจะถูกบล็อกหากไม่ใช่ Admin)*

จากนั้นรีเฟรชหน้าเว็บหรือเข้าสู่ระบบใหม่ จะเห็นเมนู **จัดการ** ของผู้ดูแลระบบ

### ขั้นที่ 5: ลำดับการใช้งานครั้งแรก

1. เข้าสู่ระบบด้วยบัญชี **Admin**
2. ไปที่ **จัดการ → หมวดและแผนก** เพื่อสร้างหมวดกิจกรรม (แผนกวิชาจริง 10 แผนกของวิทยาลัยถูกเพิ่มไว้แล้วจาก `schema.sql`)
3. ไปที่ **จัดการ → ผู้ใช้** เพื่อกำหนดบทบาท **ผู้จัดกิจกรรม (`organizer`)** และมอบหมายระดับกิจกรรมที่รับผิดชอบ (ถ้ามี)
4. ไปที่ **จัดการ → จัดการกิจกรรม → สร้างกิจกรรม** ตั้งข้อมูลทั่วไป, ระดับที่เข้าร่วม, โปสเตอร์ และช่องฟอร์มใน Form Builder
5. ให้นักศึกษาสมัครสมาชิกที่ `/register` และเริ่มลงชื่อเข้าร่วมกิจกรรมได้ทันที
6. ตรวจสอบรายชื่อที่ **รายชื่อตัวแทน** และส่งออกไฟล์ Excel/CSV ที่ **รายงาน**

### การล้างข้อมูลเพื่อเริ่มใหม่ทั้งหมด

หากต้องการรีเซ็ตตารางและ Storage ที่ `schema.sql` สร้างไว้ ให้รัน [`supabase/reset.sql`](supabase/reset.sql) ใน SQL Editor ก่อน แล้วค่อยรัน `schema.sql` ใหม่
*(หมายเหตุ: `reset.sql` จะไม่ลบผู้ใช้ใน `auth.users` หากต้องการลบให้ไปลบเองที่ Dashboard → Authentication → Users)*

---

## 8. การ Deploy ขึ้น Production (Vercel)

โปรเจกต์ตั้งค่าพร้อมขึ้น Vercel ผ่านไฟล์ [`vercel.json`](vercel.json) ซึ่งประกอบด้วย:
- **SPA Rewrites:** เปลี่ยนเส้นทางทุก URL (ยกเว้น `/api/`, `/assets/` และไฟล์ที่มีนามสกุล) ไปยัง `/index.html`
- **Immutable Cache:** แคชไฟล์ใน `/assets/*` นาน 1 ปี (`max-age=31536000, immutable`)
- **Security Headers:** `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` และ `Content-Security-Policy (CSP)`

### ขั้นตอนการ Deploy
1. เชื่อมต่อ Repository เข้ากับโปรเจกต์บน Vercel (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`)
2. เพิ่ม Environment Variables บน Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
3. **เช็กจุดที่ผูกกับโดเมน/โปรเจกต์เดิม (กรณีสร้างระบบใหม่ให้องค์กรอื่น):**
   - อัปเดต `connect-src` ใน [`vercel.json`](vercel.json) ให้ตรงกับ `VITE_SUPABASE_URL` ของคุณ (ทั้ง `https://` และ `wss://`)
   - อัปเดต `canonical`, `og:url`, `og:image`, `twitter:image` และ JSON-LD ใน [`index.html`](index.html) รวมทั้ง `COLLEGE_LOGO_URL` ใน [`supabase/functions/send-email/index.ts`](supabase/functions/send-email/index.ts)
   - ปรับแต่งข้อความหน้า "เกี่ยวกับเรา" และรายชื่อผู้พัฒนาได้ที่ [`src/content/about.js`](src/content/about.js)

---

## 9. ความปลอดภัยและประสิทธิภาพสำหรับผู้ใช้จำนวนมาก

ระบบได้รับการปรับแต่งเป็นพิเศษสำหรับการใช้งานจริงในสถานศึกษาที่มีนักศึกษาเข้าใช้งานพร้อมกันหลักพันคนบน Wi-Fi เครือข่ายเดียวกัน:

### ความปลอดภัย (Security)
- **Database-first Authorization:** ใช้ RLS บนทุกตาราง + Trigger ป้องกันการแก้ `role`, `student_code`, `approval_status`, `created_by` และบังคับการแก้ไข/ยกเลิกการลงชื่อผ่าน `SECURITY DEFINER` RPC เท่านั้น
- **Concurrency & Quota Safety:** ใช้ `pg_advisory_xact_lock` แยกตาม `(event_level_id, department_id)` ป้องกันการกดลงชื่อพร้อมกันจนทะลุโควตาแผนก
- **OTP Security:** เก็บรหัส OTP เป็น **SHA-256 Hash**, หมดอายุใน 15 นาที, ผิดได้สูงสุด 5 ครั้ง, หน่วงเวลา 60 วินาที/ครั้ง และจำกัดสูงสุด 5 ครั้ง/วันต่อบัญชี
- **XSS & Upload Protection:** กรองอักขระ `< >` (`sanitize.js`), ทำ `escapeHtml` ฝั่งส่งอีเมล, และบล็อกการอัปโหลดไฟล์ `SVG`
- **CSV Formula Injection Protection:** ไฟล์ส่งออก CSV ใส่ UTF-8 BOM เปิดใน Excel ภาษาไทยไม่เพี้ยน, บังคับคอลัมน์รหัสนักศึกษา/ชั้นปี/ห้องเป็นข้อความ (`excelText` กัน Excel แปลง `2/1` เป็นวันที่หรือตัดเลข `0` นำหน้า), และป้องกันสูตรอันตราย (`=`, `+`, `-`, `@`)
- **Session Hygiene:** จัดการ Session ผ่าน Supabase Auth และล้างแคช React Query ทันทีเมื่อออกจากระบบหรือเปลี่ยนบัญชี

### ประสิทธิภาพและความเสถียร (Scale & Resilience)
- **รองรับนักศึกษา 1,500–2,500+ คนพร้อมกัน:**
  - จำกัดการเปิด WebSocket Realtime เฉพาะ `admin` และ `organizer` พร้อม Debounce 350ms ไม่ให้เกินโควตา connection
  - สร้างดัชนี PostgreSQL (`pg_trgm` GIN indexes + composite/partial indexes) ใน `migration-scale-indexes.sql`
  - แบ่งหน้าฝั่งเซิร์ฟเวอร์ในหน้าจัดการผู้ใช้ และดึงข้อมูลแบบแบ่งชุดทีละ 1,000 แถวใน Roster / Counts / Email broadcast เพื่อไม่ให้ติดขีดจำกัดแถวของ PostgREST
- **ทนทานต่อเครือข่ายวิทยาลัย (Wi-Fi ↔ 4G/5G):**
  - `resilientFetch` ใน [`src/lib/supabase.js`](src/lib/supabase.js) มี Timeout (25s ทั่วไป / 60s อัปโหลด) และลองใหม่อัตโนมัติสำหรับ `GET`/`HEAD` เมื่อเกิด 502/503/504 หรือเน็ตสะดุด
  - `withAuthRetry` ใน [`src/api/auth.js`](src/api/auth.js) ลองใหม่อัตโนมัติพร้อมสุ่มระยะหน่วง (jitter) เมื่อนักศึกษากดล็อกอิน/สมัครพร้อมกันจาก IP วิทยาลัยจนติด 429
  - [`NetworkStatusBanner.jsx`](src/components/NetworkStatusBanner.jsx) แจ้งเตือนเมื่อออฟไลน์และรีเฟรชข้อมูล/ต่ออายุ token อัตโนมัติเมื่อกลับมาออนไลน์
- **Bundle & DB Maintenance:**
  - Route-level Code Splitting (`React.lazy`) + แยก Vendor Chunks (`react-vendor`, `supabase-vendor`, `query-vendor`, `icons-vendor`)
  - `pg_cron` ล้าง `cron.job_run_details`, `password_reset_otps` และ `net._http_response` ที่เก่ากว่า 7 วันทุกสัปดาห์ เพื่อป้องกันฐานข้อมูลเต็มโควตา 500 MB

---

## 10. คำสั่งที่ใช้บ่อยและการแก้ปัญหาเบื้องต้น

### NPM Scripts

| คำสั่ง | คำอธิบาย |
|---|---|
| `npm run dev` | เปิดเซิร์ฟเวอร์พัฒนา Vite (ค่าเริ่มต้น `http://localhost:5173`) |
| `npm run build` | สร้างไฟล์ Production ไว้ในโฟลเดอร์ `dist/` |
| `npm run preview` | ทดสอบดูผลลัพธ์จากไฟล์ Production build ในเครื่อง |

### การแก้ปัญหาเบื้องต้น (Troubleshooting)

- **PowerShell บน Windows บล็อกการรัน `npm` (Execution Policy Error):**
  ใช้ Command Prompt (`cmd`) แทน หรือเปิดสิทธิ์เฉพาะผู้ใช้ปัจจุบันใน PowerShell ด้วย:
  ```powershell
  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
  ```
- **หน้าเว็บขึ้นข้อความ "ยังไม่ได้ตั้งค่าการเชื่อมต่อ":**
  ตรวจสอบว่ามีไฟล์ `.env` อยู่ที่โฟลเดอร์ราก ใส่ `VITE_SUPABASE_URL` และ `VITE_SUPABASE_PUBLISHABLE_KEY` ครบถ้วน แล้วหยุดรันและเปิด `npm run dev` ใหม่
- **สมัครสมาชิกแล้วล็อกอินไม่ได้ / แจ้งให้ยืนยันอีเมล:**
  ตรวจสอบว่าปิด **Confirm email** แล้วที่ Supabase Dashboard → Authentication → Sign In / Providers → Email
- **อีเมลแจ้งเตือนหรือ OTP ไม่ถูกส่ง:**
  ตรวจสอบว่าได้ Deploy Edge Function `send-email` ด้วย `--no-verify-jwt`, ตั้งค่า Secrets `BREVO_API_KEY` กับ `FROM_EMAIL` ที่ยืนยันกับ Brevo แล้ว และ URL ใน SQL migrations ตรงกับ Supabase Project Ref ของคุณ
- **Git แจ้ง `detected dubious ownership` หลังย้ายหรือเปลี่ยนชื่อโฟลเดอร์บน Windows:**
  รันคำสั่งเพิ่มโฟลเดอร์ปลอดภัยใน Git:
  ```bash
  git config --global --add safe.directory D:/PUATCG/puatcground/website
  ```

---

## 11. คณะผู้พัฒนา

พัฒนาสำหรับ **วิทยาลัยเทคนิคปัว**

- **นายวัฒนศักดิ์ ไชยศิลป์**
- **นายกีรติ วงค์คม**

รายละเอียดเพิ่มเติมและช่องทางติดต่อสามารถดูได้ในหน้า `/about` หรือแก้ไขได้ที่ [`src/content/about.js`](src/content/about.js)
