# لمسات معمارية — نظام المخزون والفواتير

تطبيق ويب خفيف لإدارة **المخزون**، **المبيعات والفواتير**، و**المصروفات** لشركة مواد البناء والديكور **لمسات معمارية**.

- واجهة عربية كاملة (RTL)
- حساب ذكي: كمية / متر مربع / متر طولي
- فواتير PDF عربية (الحروف متصلة)
- SQLite — سهل النشر على [Render.com](https://render.com)

## التقنيات

| الطبقة | التقنية |
|--------|---------|
| Frontend | Next.js (App Router) + Tailwind CSS + React |
| Backend | Next.js API Routes (Node.js) |
| Database | SQLite (`better-sqlite3`) |
| PDF | `html2pdf.js` (HTML عربي → PDF) |

## التشغيل محلياً

```bash
cd lamsat-mimariya
npm install
npm run dev
```

افتح [http://localhost:3000](http://localhost:3000).

قاعدة البيانات تُنشأ تلقائياً في `./data/lamsat.db` مع بيانات أولية (خشب، MDF، ميلامين، جبس، بدائل…).

## الميزات

### 1. المخزون
- إضافة / تعديل / حذف الأصناف
- أنواع الحساب:
  - **بالكمية** — سعر × كمية
  - **بالمتر المربع** — طول × عرض × سعر المتر
  - **بالمتر الطولي** — طول × سعر المتر

### 2. المبيعات والفواتير
- بيانات العميل (الاسم، الموقع، الهاتف)
- اختيار أصناف من المخزون مع حساب تلقائي
- خصم + إجمالي
- تحميل فاتورة PDF احترافية باسم **شركة لمسات معمارية**

### 3. المصاريف والإيرادات (التدفق النقدي)
- ثلاثة أنواع قيود:
  - **إيراد**
  - **مصروف شركة**
  - **مصاريف شخصية**
- الفواتير تُنشئ **إيراد تلقائي**
- **تنبيه ذكي:** إذا تجاوزت المصاريف الشخصية **40%** من إجمالي الإيرادات يظهر تحذير بارز في لوحة التحكم

### 4. النشر
- انظر [DEPLOY.md](./DEPLOY.md) وملف `render.yaml`

## النشر على Render.com

### الطريقة السريعة (Blueprint)

1. ادفع المشروع إلى GitHub
2. في Render: **New → Blueprint**
3. اختر المستودع — سيُقرأ `render.yaml`
4. تأكد من وجود **Persistent Disk** على المسار `/var/data`

### يدوياً

1. **New Web Service** من المستودع
2. **Build:** `npm install && npm run build`
3. **Start:** `npm start`
4. أضف **Disk** (1 GB) على `/var/data`
5. Environment:
   - `NODE_ENV=production`
   - `DATABASE_PATH=/var/data/lamsat.db`

> **مهم:** بدون Persistent Disk تُفقد بيانات SQLite عند كل إعادة نشر.

## تخصيص الشركة

في `src/components/InvoicePDF.tsx`:

```ts
export const COMPANY = {
  name: "شركة لمسات معمارية",
  phone: "09X-XXXXXXX", // ضع رقم الهاتف الحقيقي
  tagline: "مواد البناء والديكور والتشطيبات",
};
```

## هيكل المشروع

```
src/
  app/
    page.tsx              # لوحة التحكم
    inventory/page.tsx    # المخزون
    sales/page.tsx        # المبيعات والفواتير
    expenses/page.tsx     # المصروفات
    api/                  # REST API
  components/             # UI + PDF
  lib/                    # DB, seed, حسابات
```

## الترخيص

استخدام داخلي لشركة لمسات معمارية.
