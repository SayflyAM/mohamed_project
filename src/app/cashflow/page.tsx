"use client";

import { useCallback, useEffect, useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Pencil, Plus, Search, Trash2, AlertTriangle } from "lucide-react";
import type { CashEntry, CashEntryType } from "@/lib/types";
import {
  CASH_ENTRY_TYPE_LABELS,
  COMPANY_EXPENSE_CATEGORIES,
  PERSONAL_EXPENSE_CATEGORIES,
  REVENUE_CATEGORIES,
  PERSONAL_EXPENSE_SAFE_RATIO,
} from "@/lib/types";
import { formatDateAr, formatMoney } from "@/lib/calculations";
import { computePersonalExpenseAlert } from "@/lib/cashflow";
import CashflowAlertBanner from "@/components/CashflowAlertBanner";
import Modal from "@/components/Modal";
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

const emptyForm = {
  title: "",
  entry_type: "company_expense" as CashEntryType,
  category: "مواد خام",
  amount: "",
  entry_date: new Date().toISOString().slice(0, 10),
  notes: "",
};

function categoriesFor(type: CashEntryType): readonly string[] {
  if (type === "revenue") return REVENUE_CATEGORIES;
  if (type === "personal_expense") return PERSONAL_EXPENSE_CATEGORIES;
  return COMPANY_EXPENSE_CATEGORIES;
}

function CashflowPageInner() {
  const searchParams = useSearchParams();
  const initialType = searchParams.get("type") || "";

  const [entries, setEntries] = useState<CashEntry[]>([]);
  const [totals, setTotals] = useState({
    revenue: 0,
    company_expense: 0,
    personal_expense: 0,
    all_expenses: 0,
    company_net: 0,
    net_cashflow: 0,
  });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [entryType, setEntryType] = useState(initialType);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CashEntry | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialType) setEntryType(initialType);
  }, [initialType]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (entryType) params.set("entry_type", entryType);
      const res = await fetch(`/api/cashflow?${params}`);
      const data = await res.json();
      setEntries(data.entries || []);
      if (data.totals) setTotals(data.totals);
    } catch {
      setError("فشل تحميل القيود");
    } finally {
      setLoading(false);
    }
  }, [q, entryType]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const alert = useMemo(
    () =>
      computePersonalExpenseAlert(
        totals.personal_expense,
        totals.revenue
      ),
    [totals.personal_expense, totals.revenue]
  );

  const openCreate = (type?: CashEntryType) => {
    const entry_type = type || "company_expense";
    const cats = categoriesFor(entry_type);
    setEditing(null);
    setForm({
      ...emptyForm,
      entry_type,
      category: cats[0] || "أخرى",
      entry_date: new Date().toISOString().slice(0, 10),
    });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (ex: CashEntry) => {
    if (ex.invoice_id) {
      alert_blocked();
      return;
    }
    setEditing(ex);
    setForm({
      title: ex.title,
      entry_type: ex.entry_type,
      category: ex.category,
      amount: String(ex.amount),
      entry_date: ex.entry_date.slice(0, 10),
      notes: ex.notes || "",
    });
    setError("");
    setModalOpen(true);
  };

  const alert_blocked = () => {
    window.alert(
      "هذا القيد مرتبط بفاتورة. عدّل أو احذف الفاتورة من صفحة المبيعات."
    );
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: form.title.trim(),
        entry_type: form.entry_type,
        category: form.category,
        amount: Number(form.amount),
        entry_date: form.entry_date,
        notes: form.notes.trim() || null,
      };
      const url = editing ? `/api/cashflow/${editing.id}` : "/api/cashflow";
      const method = editing ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل الحفظ");
      setModalOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "فشل الحفظ");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (ex: CashEntry) => {
    if (ex.invoice_id) {
      alert_blocked();
      return;
    }
    if (!confirm(`حذف القيد «${ex.title}»؟`)) return;
    const res = await fetch(`/api/cashflow/${ex.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (res.ok) await load();
    else window.alert(data.error || "فشل الحذف");
  };

  const onTypeChange = (entry_type: CashEntryType) => {
    const cats = categoriesFor(entry_type);
    setForm((f) => ({
      ...f,
      entry_type,
      category: cats.includes(f.category as never) ? f.category : cats[0],
    }));
  };

  const tone = (t: CashEntryType) => {
    if (t === "revenue") return "green" as const;
    if (t === "company_expense") return "amber" as const;
    return "red" as const;
  };

  return (
    <div>
      <PageHeader
        title="المصاريف والإيرادات"
        subtitle="تتبع التدفق النقدي: إيراد · مصروف شركة · مصاريف شخصية"
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => openCreate("revenue")} variant="success">
              <Plus className="h-4 w-4" />
              إيراد
            </Button>
            <Button onClick={() => openCreate("company_expense")}>
              <Plus className="h-4 w-4" />
              مصروف شركة
            </Button>
            <Button
              onClick={() => openCreate("personal_expense")}
              variant="danger"
            >
              <Plus className="h-4 w-4" />
              مصاريف شخصية
            </Button>
          </div>
        }
      />

      <div className="mb-4">
        <CashflowAlertBanner
          alert={alert}
          personalExpenses={totals.personal_expense}
          totalRevenue={totals.revenue}
        />
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs text-stone-500">إيراد</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-700">
            {formatMoney(totals.revenue)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-stone-500">مصروف شركة</p>
          <p className="mt-1 text-xl font-extrabold text-amber-800">
            {formatMoney(totals.company_expense)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-stone-500">مصاريف شخصية</p>
          <p className="mt-1 text-xl font-extrabold text-rose-700">
            {formatMoney(totals.personal_expense)}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            النسبة من الإيراد: {alert.personalToRevenueRatio}% (حد{" "}
            {PERSONAL_EXPENSE_SAFE_RATIO * 100}%)
          </p>
        </Card>
        <Card>
          <p className="text-xs text-stone-500">صافي التدفق</p>
          <p
            className={`mt-1 text-xl font-extrabold ${
              totals.net_cashflow >= 0 ? "text-sky-800" : "text-red-600"
            }`}
          >
            {formatMoney(totals.net_cashflow)}
          </p>
        </Card>
      </div>

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="بحث في العنوان أو الملاحظات..."
              className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pr-10 pl-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
            />
          </div>
          <Select
            value={entryType}
            onChange={(e) => setEntryType(e.target.value)}
          >
            <option value="">كل الأنواع</option>
            <option value="revenue">إيراد</option>
            <option value="company_expense">مصروف شركة</option>
            <option value="personal_expense">مصاريف شخصية</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <LoadingSpinner />
      ) : entries.length === 0 ? (
        <EmptyState
          title="لا توجد قيود"
          description="أضف إيراداً أو مصروفاً لبدء التتبع"
        />
      ) : (
        <div className="table-scroll rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-stone-100 bg-stone-50 text-stone-600">
                <th className="px-4 py-3 text-right font-semibold">العنوان</th>
                <th className="px-4 py-3 text-right font-semibold">النوع</th>
                <th className="px-4 py-3 text-right font-semibold">التصنيف</th>
                <th className="px-4 py-3 text-right font-semibold">التاريخ</th>
                <th className="px-4 py-3 text-right font-semibold">المبلغ</th>
                <th className="px-4 py-3 text-right font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((ex) => (
                <tr
                  key={ex.id}
                  className="border-b border-stone-50 hover:bg-stone-50/80"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-stone-900">
                      {ex.title}
                    </div>
                    {ex.notes && (
                      <div className="text-xs text-stone-500">{ex.notes}</div>
                    )}
                    {ex.invoice_id && (
                      <div className="mt-0.5 text-xs text-sky-600">
                        مرتبط بفاتورة
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={tone(ex.entry_type)}>
                      {CASH_ENTRY_TYPE_LABELS[ex.entry_type]}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-stone-600">{ex.category}</td>
                  <td className="px-4 py-3 text-stone-600">
                    {formatDateAr(ex.entry_date)}
                  </td>
                  <td
                    className={`px-4 py-3 font-bold ${
                      ex.entry_type === "revenue"
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {ex.entry_type === "revenue" ? "+" : "−"}
                    {formatMoney(ex.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(ex)}
                        disabled={!!ex.invoice_id}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-amber-700 disabled:opacity-30"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(ex)}
                        disabled={!!ex.invoice_id}
                        className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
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

      {alert.personalOverLimit && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            لا يزال التحذير نشطاً: خفّض المصاريف الشخصية أو زِد الإيرادات
            لإبقاء النسبة تحت {PERSONAL_EXPENSE_SAFE_RATIO * 100}%.
          </span>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? "تعديل قيد" : "قيد جديد"}
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <Select
            label="نوع القيد *"
            value={form.entry_type}
            onChange={(e) =>
              onTypeChange(e.target.value as CashEntryType)
            }
          >
            <option value="revenue">إيراد</option>
            <option value="company_expense">مصروف شركة</option>
            <option value="personal_expense">مصاريف شخصية</option>
          </Select>
          <Input
            label="العنوان *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="مثال: شراء مواد / دفعة عميل / مصروف منزل"
          />
          <Select
            label="التصنيف"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {categoriesFor(form.entry_type).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="المبلغ *"
              type="number"
              min={0}
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
            <Input
              label="التاريخ"
              type="date"
              value={form.entry_date}
              onChange={(e) =>
                setForm({ ...form, entry_date: e.target.value })
              }
            />
          </div>
          <Textarea
            label="ملاحظات"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="flex gap-2 pt-2">
            <Button onClick={save} disabled={saving} className="flex-1">
              {saving ? "جاري الحفظ..." : "حفظ"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              إلغاء
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function CashflowPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <CashflowPageInner />
    </Suspense>
  );
}
