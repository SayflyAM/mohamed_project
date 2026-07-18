"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  CalculationType,
  Invoice,
  InvoiceItem,
  Item,
} from "@/lib/types";
import { CALC_TYPE_LABELS } from "@/lib/types";
import { calcLineTotal, formatDateAr, formatMoney } from "@/lib/calculations";
import Modal from "@/components/Modal";
import InvoicePDF from "@/components/InvoicePDF";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingSpinner,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui";

type LineDraft = {
  key: string;
  item_id: number | null;
  item_name: string;
  calculation_type: CalculationType;
  unit_price: number;
  quantity: number;
  length: number;
  width: number;
  notes: string;
};

function newLine(item?: Item): LineDraft {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    item_id: item?.id ?? null,
    item_name: item?.name ?? "",
    calculation_type: item?.calculation_type ?? "quantity",
    unit_price: item?.unit_price ?? 0,
    quantity: 1,
    length: item?.calculation_type === "square_meter" || item?.calculation_type === "linear_meter" ? 1 : 0,
    width: item?.calculation_type === "square_meter" ? 1 : 0,
    notes: "",
  };
}

export default function SalesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [preview, setPreview] = useState<
    (Invoice & { items: InvoiceItem[] }) | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [customerName, setCustomerName] = useState("");
  const [customerLocation, setCustomerLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [discount, setDiscount] = useState(0);
  const [lines, setLines] = useState<LineDraft[]>([newLine()]);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      const res = await fetch(`/api/invoices?${params}`);
      const data = await res.json();
      setInvoices(data.invoices || []);
    } catch {
      setError("فشل تحميل الفواتير");
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    fetch("/api/items")
      .then((r) => r.json())
      .then((d) => setItems(d.items || []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const t = setTimeout(loadInvoices, 200);
    return () => clearTimeout(t);
  }, [loadInvoices]);

  const lineTotals = useMemo(
    () =>
      lines.map((l) =>
        calcLineTotal({
          calculation_type: l.calculation_type,
          unit_price: l.unit_price,
          quantity: l.quantity,
          length: l.length,
          width: l.width,
        })
      ),
    [lines]
  );

  const subtotal = useMemo(
    () => lineTotals.reduce((s, t) => s + t, 0),
    [lineTotals]
  );
  const grandTotal = Math.max(0, subtotal - (Number(discount) || 0));

  const resetForm = () => {
    setCustomerName("");
    setCustomerLocation("");
    setPhone("");
    setNotes("");
    setDiscount(0);
    setLines([newLine()]);
    setError("");
  };

  const openCreate = () => {
    resetForm();
    setCreateOpen(true);
  };

  const updateLine = (key: string, patch: Partial<LineDraft>) => {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l))
    );
  };

  const selectItem = (key: string, itemId: string) => {
    if (!itemId) {
      updateLine(key, {
        item_id: null,
        item_name: "",
        calculation_type: "quantity",
        unit_price: 0,
      });
      return;
    }
    const item = items.find((i) => i.id === Number(itemId));
    if (!item) return;
    updateLine(key, {
      item_id: item.id,
      item_name: item.name,
      calculation_type: item.calculation_type,
      unit_price: item.unit_price,
      length:
        item.calculation_type === "square_meter" ||
        item.calculation_type === "linear_meter"
          ? 1
          : 0,
      width: item.calculation_type === "square_meter" ? 1 : 0,
      quantity: 1,
    });
  };

  const saveInvoice = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = {
        customer_name: customerName.trim(),
        customer_location: customerLocation.trim(),
        phone: phone.trim() || null,
        notes: notes.trim() || null,
        discount: Number(discount) || 0,
        items: lines.map((l, idx) => ({
          item_id: l.item_id,
          item_name: l.item_name,
          calculation_type: l.calculation_type,
          unit_price: l.unit_price,
          quantity: l.quantity,
          length:
            l.calculation_type === "quantity" ? null : l.length || null,
          width:
            l.calculation_type === "square_meter" ? l.width || null : null,
          notes: l.notes || null,
          line_total: lineTotals[idx],
        })),
      };
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل الحفظ");
      setCreateOpen(false);
      await loadInvoices();
      setPreview(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "فشل الحفظ");
    } finally {
      setSaving(false);
    }
  };

  const viewInvoice = async (id: number) => {
    const res = await fetch(`/api/invoices/${id}`);
    if (!res.ok) return alert("فشل جلب الفاتورة");
    const data = await res.json();
    setPreview(data);
  };

  const deleteInvoice = async (inv: Invoice) => {
    if (!confirm(`حذف الفاتورة ${inv.invoice_number}؟`)) return;
    const res = await fetch(`/api/invoices/${inv.id}`, { method: "DELETE" });
    if (res.ok) await loadInvoices();
  };

  return (
    <div>
      <PageHeader
        title="المبيعات والفواتير"
        subtitle="إنشاء فواتير بيع مع حساب ذكي حسب نوع الصنف"
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            فاتورة جديدة
          </Button>
        }
      />

      <Card className="mb-4">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث باسم العميل أو رقم الفاتورة أو الموقع..."
            className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pr-10 pl-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
          />
        </div>
      </Card>

      {loading ? (
        <LoadingSpinner />
      ) : invoices.length === 0 ? (
        <EmptyState
          title="لا توجد فواتير"
          description="أنشئ أول فاتورة بيع للعميل"
        />
      ) : (
        <div className="table-scroll rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b border-stone-100 bg-stone-50 text-stone-600">
                <th className="px-4 py-3 text-right font-semibold">الرقم</th>
                <th className="px-4 py-3 text-right font-semibold">العميل</th>
                <th className="px-4 py-3 text-right font-semibold">الموقع</th>
                <th className="px-4 py-3 text-right font-semibold">التاريخ</th>
                <th className="px-4 py-3 text-right font-semibold">الإجمالي</th>
                <th className="px-4 py-3 text-right font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr
                  key={inv.id}
                  className="border-b border-stone-50 hover:bg-amber-50/30"
                >
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-amber-900">
                    {inv.invoice_number}
                  </td>
                  <td className="px-4 py-3 font-semibold text-stone-900">
                    {inv.customer_name}
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    {inv.customer_location || "—"}
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    {formatDateAr(inv.created_at)}
                  </td>
                  <td className="px-4 py-3 font-bold text-stone-900">
                    {formatMoney(inv.total)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => viewInvoice(inv.id)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-amber-50 hover:text-amber-700"
                        title="عرض / PDF"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => viewInvoice(inv.id)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-emerald-50 hover:text-emerald-700"
                        title="تحميل PDF"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteInvoice(inv)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-600"
                        title="حذف"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create invoice modal */}
      <Modal
        open={createOpen}
        title="إنشاء فاتورة بيع"
        onClose={() => setCreateOpen(false)}
        wide
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="اسم العميل *"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="اسم الزبون"
            />
            <Input
              label="الموقع / العنوان"
              value={customerLocation}
              onChange={(e) => setCustomerLocation(e.target.value)}
              placeholder="المدينة أو الموقع"
            />
            <Input
              label="هاتف العميل"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="اختياري"
              dir="ltr"
            />
            <Input
              label="خصم (د.ل)"
              type="number"
              min={0}
              step="0.01"
              value={discount || ""}
              onChange={(e) => setDiscount(Number(e.target.value) || 0)}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-800">أصناف الفاتورة</h3>
              <Button
                variant="secondary"
                className="!py-1.5 text-xs"
                onClick={() => setLines((p) => [...p, newLine()])}
              >
                <Plus className="h-3.5 w-3.5" />
                سطر
              </Button>
            </div>

            {lines.map((line, idx) => (
              <div
                key={line.key}
                className="relative rounded-xl border border-stone-200 bg-stone-50/50 p-3"
              >
                {lines.length > 1 && (
                  <button
                    type="button"
                    className="absolute left-2 top-2 rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                    onClick={() =>
                      setLines((p) => p.filter((l) => l.key !== line.key))
                    }
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}

                <div className="grid gap-2 sm:grid-cols-2">
                  <Select
                    label={`الصنف #${idx + 1}`}
                    value={line.item_id ?? ""}
                    onChange={(e) => selectItem(line.key, e.target.value)}
                  >
                    <option value="">— اختر من المخزون —</option>
                    {items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name} — {formatMoney(it.unit_price)} /{" "}
                        {it.unit_label}
                      </option>
                    ))}
                  </Select>
                  <Input
                    label="اسم مخصص (اختياري)"
                    value={line.item_name}
                    onChange={(e) =>
                      updateLine(line.key, { item_name: e.target.value })
                    }
                    placeholder="أو اكتب اسماً يدوياً"
                  />
                </div>

                {line.item_name && (
                  <div className="mt-2">
                    <Badge
                      tone={
                        line.calculation_type === "square_meter"
                          ? "blue"
                          : line.calculation_type === "linear_meter"
                            ? "amber"
                            : "green"
                      }
                    >
                      {CALC_TYPE_LABELS[line.calculation_type]}
                    </Badge>
                  </div>
                )}

                <div className="mt-2 grid gap-2 sm:grid-cols-4">
                  {line.calculation_type === "quantity" && (
                    <Input
                      label="الكمية"
                      type="number"
                      min={0}
                      step="0.01"
                      value={line.quantity}
                      onChange={(e) =>
                        updateLine(line.key, {
                          quantity: Number(e.target.value) || 0,
                        })
                      }
                    />
                  )}

                  {line.calculation_type === "square_meter" && (
                    <>
                      <Input
                        label="الطول (م)"
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.length}
                        onChange={(e) =>
                          updateLine(line.key, {
                            length: Number(e.target.value) || 0,
                          })
                        }
                      />
                      <Input
                        label="العرض (م)"
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.width}
                        onChange={(e) =>
                          updateLine(line.key, {
                            width: Number(e.target.value) || 0,
                          })
                        }
                      />
                      <Input
                        label="عدد القطع"
                        type="number"
                        min={1}
                        step="1"
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(line.key, {
                            quantity: Number(e.target.value) || 1,
                          })
                        }
                      />
                    </>
                  )}

                  {line.calculation_type === "linear_meter" && (
                    <Input
                      label="المتر الطولي"
                      type="number"
                      min={0}
                      step="0.01"
                      value={line.length}
                      onChange={(e) =>
                        updateLine(line.key, {
                          length: Number(e.target.value) || 0,
                        })
                      }
                    />
                  )}

                  <Input
                    label="سعر الوحدة"
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.unit_price}
                    onChange={(e) =>
                      updateLine(line.key, {
                        unit_price: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>

                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-stone-500">
                    {line.calculation_type === "square_meter" &&
                      `المساحة: ${(line.length * line.width).toFixed(2)} م²`}
                    {line.calculation_type === "linear_meter" &&
                      `الطول: ${line.length} م`}
                  </span>
                  <span className="font-bold text-amber-900">
                    {formatMoney(lineTotals[idx])}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <Textarea
            label="ملاحظات الفاتورة"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="rounded-xl bg-amber-50 px-4 py-3">
            <div className="flex justify-between text-sm text-stone-600">
              <span>المجموع الفرعي</span>
              <span>{formatMoney(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="mt-1 flex justify-between text-sm text-red-700">
                <span>الخصم</span>
                <span>− {formatMoney(discount)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-amber-200 pt-2 text-lg font-extrabold text-amber-950">
              <span>الإجمالي</span>
              <span>{formatMoney(grandTotal)}</span>
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <Button
              onClick={saveInvoice}
              disabled={saving}
              className="flex-1"
              variant="success"
            >
              {saving ? "جاري الحفظ..." : "حفظ الفاتورة"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={saving}
            >
              إلغاء
            </Button>
          </div>
        </div>
      </Modal>

      {/* Preview / PDF modal */}
      <Modal
        open={!!preview}
        title={preview ? `فاتورة ${preview.invoice_number}` : "فاتورة"}
        onClose={() => setPreview(null)}
        wide
      >
        {preview && (
          <InvoicePDF invoice={preview} onClose={() => setPreview(null)} />
        )}
      </Modal>
    </div>
  );
}
