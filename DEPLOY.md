# نشر تطبيق لمسات معمارية على Render.com

هذا الدليل يغطي نشر **Next.js + SQLite (`better-sqlite3`)** كخدمة ويب على [Render](https://render.com).

## المتطلبات

- حساب Render
- المستودع على GitHub / GitLab (مجلد `lamsat-mimariya` أو جذر المشروع)
- Node.js 20+ (يضبطه Render تلقائياً مع `engines` في `package.json`)

---

## الطريقة 1: Blueprint (`render.yaml`) — الأسهل

الملف `render.yaml` جاهز في جذر المشروع.

1. ادفع الكود إلى GitHub.
2. في لوحة Render: **New → Blueprint**.
3. اربط المستودع واختر الفرع.
4. Render يقرأ `render.yaml` وينشئ:
   - **Web Service** باسم `lamsat-mimariya`
   - **Persistent Disk** على `/var/data` (لحفظ SQLite)
   - متغير `DATABASE_PATH=/var/data/lamsat.db`
5. اضغط **Apply** وانتظر البناء.

### محتوى `render.yaml` (مرجع)

```yaml
services:
  - type: web
    name: lamsat-mimariya
    runtime: node
    plan: free
    buildCommand: npm install && npm run build
    startCommand: npm start
    envVars:
      - key: NODE_ENV
        value: production
      - key: DATABASE_PATH
        value: /var/data/lamsat.db
    disk:
      name: lamsat-data
      mountPath: /var/data
      sizeGB: 1
```

> **ملاحظة الخطة المجانية:** القرص الدائم (Disk) قد يتطلب خطة مدفوعة على بعض الحسابات. بدون قرص، تُحذف قاعدة البيانات عند كل إعادة نشر.

---

## الطريقة 2: إنشاء Web Service يدوياً

1. **New → Web Service** → اختر المستودع.
2. الإعدادات:

| الحقل | القيمة |
|--------|--------|
| **Runtime** | Node |
| **Root Directory** | `lamsat-mimariya` (إذا كان المشروع داخل مجلد فرعي) |
| **Build Command** | `npm install && npm run build` |
| **Start Command** | `npm start` |
| **Instance type** | Free أو Starter |

3. **Environment Variables:**

| Key | Value |
|-----|--------|
| `NODE_ENV` | `production` |
| `DATABASE_PATH` | `/var/data/lamsat.db` |

4. **Disk** (مهم جداً لـ SQLite):
   - Name: `lamsat-data`
   - Mount path: `/var/data`
   - Size: 1 GB

5. **Create Web Service** وانتظر حتى تصبح الحالة **Live**.

---

## لماذا Persistent Disk؟

التطبيق يستخدم **SQLite** عبر `better-sqlite3`. على Render نظام الملفات ephemeral:

- بدون قرص → كل deploy يمسح `lamsat.db`
- مع قرص على `/var/data` + `DATABASE_PATH` → البيانات تبقى

---

## التحقق بعد النشر

1. افتح رابط الخدمة (مثل `https://lamsat-mimariya.onrender.com`).
2. تأكد من ظهور المخزون (البيانات الأولية).
3. أنشئ فاتورة → يظهر إيراد تلقائي في **المصاريف والإيرادات**.
4. أضف **مصاريف شخصية** كبيرة نسبياً → يجب أن يظهر التنبيه إذا تجاوزت **40%** من الإيراد.

---

## أوامر محلية قبل الدفع

```bash
cd lamsat-mimariya
npm install
npm run build
npm start
```

---

## استكشاف الأخطاء

| المشكلة | الحل |
|---------|------|
| Build fails on `better-sqlite3` | تأكد أن Runtime = Node وليس Docker static |
| البيانات تختفي | أضف Disk و `DATABASE_PATH` |
| 500 على API | راجع Logs في Render → غالباً مسار DB غير قابل للكتابة |
| Cold start بطيء (Free) | طبيعي؛ أول طلب بعد الخمول يستغرق ثوانٍ |

---

## تخصيص بعد النشر

- رقم هاتف الشركة في الفاتورة: `src/components/InvoicePDF.tsx` → `COMPANY.phone`
- حد التنبيه 40%: `src/lib/types.ts` → `PERSONAL_EXPENSE_SAFE_RATIO`
