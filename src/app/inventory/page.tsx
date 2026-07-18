"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { CalculationType, Item } from "@/lib/types";
import { CALC_TYPE_LABELS, UNIT_LABELS } from "@/lib/types";
import { formatMoney } from "@/lib/calculations";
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
  name: "",
  category: "",
  calculation_type: "quantity" as CalculationType,
  unit_price: "",
  unit_label: "",
  stock_note: "",
};

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (category) params.set("category", category);
      const res = await fetch(`/api/items?${params}`);
      const data = await res.json();
      setItems(data.items || []);
      setCategories(data.categories || []);
    } catch {
      setError("فشل تحميل المخزون");
    } finally {
      setLoading(false);
    }
  }, [q, category]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setModalOpen(true);
  };

  const openEdit = (item: Item) => {
    setEditing(item);
    setForm({
      name: item.name,
      category: item.category,
      calculation_type: item.calculation_type,
      unit_price: String(item.unit_price),
      unit_label: item.unit_label,
      stock_note: item.stock_note || "",
    });
    setError("");
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim() || "عام",
        calculation_type: form.calculation_type,
        unit_price: Number(form.unit_price),
        unit_label:
          form.unit_label.trim() || UNIT_LABELS[form.calculation_type],
        stock_note: form.stock_note.trim() || null,
      };
      const url = editing ? `/api/items/${editing.id}` : "/api/items";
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

  const remove = async (item: Item) => {
    if (!confirm(`حذف الصنف «${item.name}»؟`)) return;
    const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
    if (res.ok) await load();
    else alert("فشل الحذف");
  };

  const calcTone = (t: CalculationType) => {
    if (t === "square_meter") return "blue" as const;
    if (t === "linear_meter") return "amber" as const;
    return "green" as const;
  };

  return (
    <div>
      <PageHeader
        title="المخزون"
        subtitle="إدارة الأصناف والأسعار وطريقة الحساب"
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            إضافة صنف
          </Button>
        }
      />

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative sm:col-span-1 lg:col-span-2">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="بحث بالاسم أو التصنيف..."
              className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pr-10 pl-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
            />
          </div>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">كل التصنيفات</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {loading ? (
        <LoadingSpinner />
      ) : items.length === 0 ? (
        <EmptyState
          title="لا توجد أصناف"
          description="أضف صنفاً جديداً أو عدّل فلتر البحث"
        />
      ) : (
        <div className="table-scroll rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-stone-100 bg-stone-50 text-stone-600">
                <th className="px-4 py-3 text-right font-semibold">الصنف</th>
                <th className="px-4 py-3 text-right font-semibold">التصنيف</th>
                <th className="px-4 py-3 text-right font-semibold">
                  طريقة الحساب
                </th>
                <th className="px-4 py-3 text-right font-semibold">السعر</th>
                <th className="px-4 py-3 text-right font-semibold">الوحدة</th>
                <th className="px-4 py-3 text-right font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-stone-50 hover:bg-amber-50/30"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-stone-900">
                      {item.name}
                    </div>
                    {item.stock_note && (
                      <div className="text-xs text-stone-500">
                        {item.stock_note}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-stone-600">{item.category}</td>
                  <td className="px-4 py-3">
                    <Badge tone={calcTone(item.calculation_type)}>
                      {CALC_TYPE_LABELS[item.calculation_type]}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-semibold text-stone-900">
                    {formatMoney(item.unit_price)}
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    {item.unit_label}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-amber-700"
                        title="تعديل"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(item)}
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

      <p className="mt-3 text-xs text-stone-500">
        {items.length} صنف
      </p>

      <Modal
        open={modalOpen}
        title={editing ? "تعديل صنف" : "إضافة صنف جديد"}
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <Input
            label="اسم الصنف *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="مثال: ميلامين أبيض"
          />
          <Input
            label="التصنيف"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            placeholder="مثال: ألواح / جبس / بدائل"
            list="category-list"
          />
          <datalist id="category-list">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Select
            label="طريقة الحساب *"
            value={form.calculation_type}
            onChange={(e) => {
              const calculation_type = e.target.value as CalculationType;
              setForm({
                ...form,
                calculation_type,
                unit_label: UNIT_LABELS[calculation_type],
              });
            }}
          >
            <option value="quantity">بالكمية (وحدة)</option>
            <option value="square_meter">بالمتر المربع (طول × عرض)</option>
            <option value="linear_meter">بالمتر الطولي</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="السعر *"
              type="number"
              min={0}
              step="0.01"
              value={form.unit_price}
              onChange={(e) =>
                setForm({ ...form, unit_price: e.target.value })
              }
            />
            <Input
              label="تسمية الوحدة"
              value={form.unit_label}
              onChange={(e) =>
                setForm({ ...form, unit_label: e.target.value })
              }
              placeholder={UNIT_LABELS[form.calculation_type]}
            />
          </div>
          <Textarea
            label="ملاحظة"
            value={form.stock_note}
            onChange={(e) =>
              setForm({ ...form, stock_note: e.target.value })
            }
            placeholder="اختياري"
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
