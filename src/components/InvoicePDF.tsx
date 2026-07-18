"use client";

import { useRef, useState } from "react";
import type { Invoice, InvoiceItem } from "@/lib/types";
import { CALC_TYPE_LABELS } from "@/lib/types";
import { formatDateAr, formatMoney } from "@/lib/calculations";
import { Button } from "./ui";
import { Download, Printer } from "lucide-react";

/** Company contact placeholder — update before production */
export const COMPANY = {
  name: "شركة لمسات معمارية",
  phone: "0916203242",
  tagline: "مواد البناء والديكور والتشطيبات",
};

function dimensionsLabel(item: InvoiceItem): string {
  if (item.calculation_type === "square_meter") {
    const l = item.length ?? 0;
    const w = item.width ?? 0;
    return `${l} × ${w} م`;
  }
  if (item.calculation_type === "linear_meter") {
    const len = item.length ?? item.quantity;
    return `${len} م طولي`;
  }
  return `${item.quantity} ${"وحدة"}`;
}

interface InvoicePDFProps {
  invoice: Invoice & { items: InvoiceItem[] };
  onClose?: () => void;
}

export default function InvoicePDF({ invoice, onClose }: InvoicePDFProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const downloadPdf = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const opt = {
        margin: [8, 8, 8, 8] as [number, number, number, number],
        filename: `${invoice.invoice_number}-لمسات-معمارية.pdf`,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          letterRendering: true,
          scrollY: 0,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" as const },
        pagebreak: { mode: ["avoid-all", "css", "legacy"] as string[] },
      };
      await html2pdf().set(opt).from(ref.current).save();
    } catch (err) {
      console.error(err);
      // Fallback: print dialog
      window.print();
    } finally {
      setBusy(false);
    }
  };

  const printInvoice = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 print:hidden">
        <Button onClick={downloadPdf} disabled={busy} variant="primary">
          <Download className="h-4 w-4" />
          {busy ? "جاري التحميل..." : "تحميل PDF"}
        </Button>
        <Button onClick={printInvoice} variant="secondary">
          <Printer className="h-4 w-4" />
          طباعة
        </Button>
        {onClose && (
          <Button onClick={onClose} variant="ghost">
            إغلاق
          </Button>
        )}
      </div>

      {/* Printable / PDF source — RTL Arabic HTML keeps letters connected */}
      <div
        ref={ref}
        dir="rtl"
        lang="ar"
        className="invoice-print mx-auto max-w-[210mm] bg-white p-6 text-stone-900 shadow-sm print:shadow-none sm:p-8"
        style={{
          fontFamily:
            "'Segoe UI', 'Tahoma', 'Arial', 'Noto Naskh Arabic', sans-serif",
        }}
      >
        {/* Header */}
        <div className="border-b-2 border-amber-700 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-amber-900">
                {COMPANY.name}
              </h1>
              <p className="mt-1 text-sm text-stone-600">{COMPANY.tagline}</p>
              <p className="mt-2 text-sm text-stone-700">
                الهاتف: <span dir="ltr">{COMPANY.phone}</span>
              </p>
            </div>
            <div className="rounded-xl bg-amber-50 px-4 py-3 text-left" dir="rtl">
              <div className="text-xs font-medium text-amber-800">فاتورة بيع</div>
              <div className="mt-1 text-lg font-bold text-amber-950">
                {invoice.invoice_number}
              </div>
              <div className="mt-1 text-xs text-stone-600">
                {formatDateAr(invoice.created_at)}
              </div>
            </div>
          </div>
        </div>

        {/* Customer */}
        <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-stone-50 p-4 sm:grid-cols-2">
          <div>
            <div className="text-xs text-stone-500">اسم العميل</div>
            <div className="font-semibold">{invoice.customer_name}</div>
          </div>
          <div>
            <div className="text-xs text-stone-500">الموقع / العنوان</div>
            <div className="font-semibold">
              {invoice.customer_location || "—"}
            </div>
          </div>
          {invoice.phone && (
            <div>
              <div className="text-xs text-stone-500">هاتف العميل</div>
              <div className="font-semibold" dir="ltr">
                {invoice.phone}
              </div>
            </div>
          )}
        </div>

        {/* Items table */}
        <table className="mt-6 w-full border-collapse text-sm">
          <thead>
            <tr className="bg-amber-800 text-white">
              <th className="border border-amber-800 px-2 py-2 text-right font-semibold">
                #
              </th>
              <th className="border border-amber-800 px-2 py-2 text-right font-semibold">
                الصنف
              </th>
              <th className="border border-amber-800 px-2 py-2 text-right font-semibold">
                طريقة الحساب
              </th>
              <th className="border border-amber-800 px-2 py-2 text-right font-semibold">
                الأبعاد / الكمية
              </th>
              <th className="border border-amber-800 px-2 py-2 text-right font-semibold">
                سعر الوحدة
              </th>
              <th className="border border-amber-800 px-2 py-2 text-right font-semibold">
                الإجمالي
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, idx) => (
              <tr
                key={item.id ?? idx}
                className={idx % 2 === 0 ? "bg-white" : "bg-amber-50/40"}
              >
                <td className="border border-stone-200 px-2 py-2">{idx + 1}</td>
                <td className="border border-stone-200 px-2 py-2 font-medium">
                  {item.item_name}
                </td>
                <td className="border border-stone-200 px-2 py-2">
                  {CALC_TYPE_LABELS[item.calculation_type]}
                </td>
                <td className="border border-stone-200 px-2 py-2">
                  {dimensionsLabel(item)}
                  {item.calculation_type === "square_meter" &&
                    item.quantity > 1 && (
                      <span className="text-stone-500">
                        {" "}
                        × {item.quantity} قطعة
                      </span>
                    )}
                </td>
                <td className="border border-stone-200 px-2 py-2">
                  {formatMoney(item.unit_price)}
                </td>
                <td className="border border-stone-200 px-2 py-2 font-semibold">
                  {formatMoney(item.line_total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="mt-6 flex justify-start">
          <div className="w-full max-w-xs space-y-2 rounded-xl border border-stone-200 p-4">
            <div className="flex justify-between text-sm">
              <span className="text-stone-600">المجموع الفرعي</span>
              <span className="font-medium">{formatMoney(invoice.subtotal)}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-stone-600">الخصم</span>
                <span className="font-medium text-red-700">
                  − {formatMoney(invoice.discount)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-stone-200 pt-2 text-base">
              <span className="font-bold text-amber-900">الإجمالي النهائي</span>
              <span className="font-bold text-amber-900">
                {formatMoney(invoice.total)}
              </span>
            </div>
          </div>
        </div>

        {invoice.notes && (
          <div className="mt-5 rounded-lg bg-stone-50 p-3 text-sm">
            <span className="font-semibold text-stone-700">ملاحظات: </span>
            <span className="text-stone-600">{invoice.notes}</span>
          </div>
        )}

        <div className="mt-10 grid grid-cols-2 gap-8 text-center text-sm text-stone-500">
          <div>
            <div className="mb-10 border-b border-stone-300 pb-1">توقيع العميل</div>
          </div>
          <div>
            <div className="mb-10 border-b border-stone-300 pb-1">ختم / توقيع الشركة</div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-stone-400">
          شكراً لتعاملكم مع {COMPANY.name}
        </p>
      </div>
    </div>
  );
}
