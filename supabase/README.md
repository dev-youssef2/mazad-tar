# Supabase — Mazad Tar

## القاعدة (مهم)

| ملف | الدور |
|-----|--------|
| `migrations/*.sql` | كل تغيير SQL = **migration جديد** (تاريخ / دلتا) |
| `schema.sql` | **النسخة الكاملة** للصق في SQL Editor فقط |

**من دلوقتي:**  
أي تعديل SQL → تتعمل migration جديدة → وبعدها يتحدّث `schema.sql` تلقائيًا بأمر واحد.

أنت كمستخدم: **تنسخ `schema.sql` فقط** وتلصقه في Supabase.

> إلزامي: إذا حدث أي تعديل على SQL، لا يُنسخ ملف فردي أو جزء من السكربت؛ يُراجع أو يُنشأ migration ثم يُعاد توليد الملف الكامل في `supabase/schema.sql` ليكون نسخة واحدة جاهزة للتشغيل.

---

## أنت (تشغيل على Supabase)

1. افتح `supabase/schema.sql`
2. انسخ الكل
3. Supabase → **SQL Editor** → Paste → **Run**

---

## المطور / الوكيل (AI)

```text
1. اكتب:  supabase/migrations/YYYYMMDDHHMMSS_description.sql
2. حدّث لقطة الجداول إن لزم: scripts/_schema_tables.sql  و/أو  _schema_rls.sql
3. شغّل:  npm run schema:sync
4. تأكد أن schema.sql اتحدّث
```

```bash
npm run schema:sync
```

- migrations بعد Phase 3.6 (`> 20260725400003_...`) **تُلحق تلقائيًا** داخل `schema.sql`
- الجداول/RLS النهائية تُبنى من `_schema_tables.sql` + `_schema_rls.sql` + RPCs من آخر baseline

---

## Auth — تسجيل الحساب (مهم للتطوير)

إذا ظهر «محاولات كثيرة» أو `email rate limit exceeded`:

1. Supabase → **Authentication** → **Providers** → **Email**
2. عطّل **Confirm email** أثناء التطوير المحلي  
   (الحد المجاني لإرسال الإيميل صغير جدًا)
3. احفظ، ثم سجّل بحساب جديد

Redirect URLs (اختياري مع التأكيد):

- `http://localhost:3000/auth/callback`
- `http://localhost:3000/update-password`

## بعد أول تشغيل

```sql
update public.profiles
set is_admin = true
where email = 'your@email.com';
```
