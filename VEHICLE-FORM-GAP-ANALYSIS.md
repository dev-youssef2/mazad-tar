# Gap Analysis — شاشة إضافة السيارة vs منصة قمة (Functional Reference)

**Date:** 2026-07-25  
**Reference:** منصة قمة — مرجع وظيفي (اكتمال الحقول والهيكل، وليس pixel clone)  
**Current baseline (قبل التنفيذ):** Mazad Tar `VehicleWizard` — 5 خطوات  
**Target (بعد التنفيذ):** 6 Tabs + حقول production للسوق السعودي  

---

## 1. الحقول الموجودة بالفعل (قبل الترقية)

| Field (EN) | AR | Type then | Tab then |
|------------|-----|-----------|----------|
| Make / Brand | الماركة | Text → يجب Select | Basic |
| Model | الموديل | Text | Basic |
| Year | السنة | Number → Select | Basic |
| Trim | الفئة | Text | Basic |
| Color (exterior only) | اللون | Text | Basic |
| VIN | رقم الهيكل | Text | Basic |
| Plate Number | رقم اللوحة | Text (اختياري) | Basic |
| Mileage (KM only) | الممشى | Number | Basic |
| City | المدينة | Text → Select | Basic |
| Transmission | ناقل الحركة | Select | Specs |
| Fuel Type | الوقود | Select | Specs |
| Engine (free text) | المحرك | Text | Specs |
| Drive Type / Drivetrain | الدفع | Select | Specs |
| Vehicle Condition (overall) | الحالة العامة | Select | Specs |
| Description AR | الوصف عربي | Textarea | Description |
| Description EN | الوصف إنجليزي | Textarea | Description |
| Photos + cover + reorder | الصور | File multi | Photos |
| Documents (registration, inspection, ownership, other) | المستندات | File | Documents |

**ملاحظة:** الحقول القديمة (`color`, `engine`, `mileage_km`, `drive_type`) **تُبقى** للتوافق الخلفي ويتم مزامنتها من الحقول الجديدة.

---

## 2. الحقول الناقصة (مقابل المرجع / مزادات سعودية production)

| Field | Type required | Tab target | Priority |
|-------|---------------|------------|----------|
| Body Type | Select | Basic | P0 |
| Exterior Color | Select | Basic | P0 (بدل نص حر) |
| Interior Color | Select | Basic | P0 |
| Odometer Unit (KM / Miles) | Radio | Basic | P0 |
| Odometer Value (مع الوحدة) | Number | Basic | P0 |
| Engine Size + Unit (L / cc) | Number + Select | Technical | P0 |
| Engine Power (HP) | Number | Technical | P0 |
| Number of Cylinders | Select | Technical | P0 |
| Doors | Select | Technical | P1 |
| Seats | Select | Technical | P1 |
| Regional Specs (GCC / US / EU / JP / …) | Select | Condition | P0 |
| Keys Count | Number | Condition | P0 |
| Owners Count | Number | Condition | P0 |
| Service History | Select | Condition | P0 |
| Accident History | Select | Condition | P0 |
| Paint Status | Select | Condition | P0 |
| Chassis Status | Select | Condition | P0 |
| Engine Status | Select | Condition | P0 |
| Gearbox Status | Select | Condition | P0 |
| Warranty (yes/no) | Radio | Condition | P0 |
| Warranty Details | Text (إن نعم) | Condition | P1 |
| Registration Expiry | Date | Condition | P0 |
| Options & Features | Multi checkbox | Features | P0 |
| Origin / Import status | Select | Basic | P1 |

---

## 3. نوع كل حقل (التصميم النهائي)

| Field | Type | Notes |
|-------|------|--------|
| make | Select | كتالوج ماركات السوق السعودي |
| model | Text | نص حر (كتالوج لاحقًا) |
| year | Select | قائمة سنوات |
| trim | Text | |
| body_type | Select | sedan/suv/pickup… |
| exterior_color | Select | |
| interior_color | Select | |
| vin | Text | |
| plate_number | Text | اختياري |
| city | Select | مدن سعودية |
| odometer_value | Number | |
| odometer_unit | Radio | km \| miles |
| import_status | Select | محلي / مستورد / … |
| fuel_type | Select | |
| transmission | Select | |
| drivetrain (`drive_type`) | Select | لا نكسر العمود القديم |
| engine_size | Number | |
| engine_size_unit | Select | L \| cc |
| engine_power_hp | Number | |
| cylinders | Select | 0–16 |
| doors | Select | |
| seats | Select | |
| condition | Select | overall |
| regional_specs | Select | |
| keys_count | Number | |
| owners_count | Number | |
| service_history | Select | |
| accident_history | Select | |
| paint_status | Select | |
| chassis_status | Select | |
| engine_status | Select | |
| gearbox_status | Select | |
| has_warranty | Radio | yes/no |
| warranty_details | Text | if yes |
| registration_expiry | Date | |
| features | Multi checkbox | catalog |
| description_ar | Textarea | |
| description_en | Textarea | optional |
| photos | File multi | |
| documents | File by type | |

**قاعدة:** لا Text حيث Select أنسب (ماركة، لون، مدينة، حالات، إلخ).

---

## 4. تصنيف Tabs النهائي

1. **Basic Information** — الهوية، اللوحة، المدينة، العداد، الاستيراد  
2. **Technical Specifications** — الوقود، القير، المحرك، الدفع، الأبواب/المقاعد  
3. **Vehicle Condition** — التاريخ، حالة المكونات، الضمان، انتهاء الاستمارة  
4. **Features & Options** — multi-select + الأوصاف  
5. **Photos**  
6. **Documents**  

---

## 5. نطاق الظهور (متطلبات المنتج)

كل حقل جديد يجب أن:

| السطح | الحالة |
|-------|--------|
| إضافة / تعديل السيارة | ✅ Wizard |
| تفاصيل البائع | ✅ `VehicleDetailsPanel` |
| مراجعة الأدمن | ✅ نفس اللوحة |
| Filters / بحث لاحقًا | ✅ فهارس DB + قيم ثابتة |

---

## 6. قرارات تقنية (بدون كسر)

| قيد | القرار |
|-----|--------|
| Migrations | ملف delta جديد فقط — لا تعديل تاريخ قديم |
| Settlement / Wallet / Admin RPC | بدون لمس |
| `color` / `mileage_km` / `engine` / `drive_type` | تبقى + مزامنة من الحقول الجديدة |
| Storage | نفس buckets (صور + مستندات) |
| Validation | Zod + React Hook Form |
| UI | عربي RTL، جودة production وليس MVP |

---

## 7. حالة التنفيذ

| بند | حالة |
|-----|------|
| Gap Analysis | ✅ |
| Migration `20260726120000_vehicle_listing_fields.sql` | ✅ |
| Types / Zod / RHF / Wizard 6 tabs | ✅ |
| Admin + Seller detail | ✅ |
| schema:sync | يُنفَّذ بعد التعديل |

**Reference policy:** تطابق وظيفي لاكتمال الإدراج — مزاد طار يحتفظ بـ UX عربي-أول ونظام التصميم الحالي مع تفوّق محتوياتي على المرجع.
