"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  FileText,
  TrendingUp,
  Wallet,
  ArrowLeft,
  Plus,
  PiggyBank,
  User,
  Building2,
} from "lucide-react";
import type { CashEntry, DashboardStats } from "@/lib/types";
import { CASH_ENTRY_TYPE_LABELS } from "@/lib/types";
import { formatMoney, formatDateAr } from "@/lib/calculations";
import CashflowAlertBanner from "@/components/CashflowAlertBanner";
import {
  PageHeader,
  Card,
  Button,
  LoadingSpinner,
  EmptyState,
  Badge,
} from "@/components/ui";

function entryTone(type: CashEntry["entry_type"]) {
  if (type === "revenue") return "green" as const;
  if (type === "company_expense") return "amber" as const;
  return "red" as const;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/stats")
      .then(async (r) => {
        if (!r.ok) throw new Error("فشل التحميل");
        return r.json();
      })
      .then(setStats)
      .catch(() => setError("تعذر تحميل لوحة التحكم"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;
  if (error || !stats) {
    return (
      <EmptyState
        title={error || "لا توجد بيانات"}
        description="أعد تحميل الصفحة"
      />
    );
  }

  const cards = [
    {
      label: "إجمالي الإيرادات",
      value: formatMoney(stats.totalRevenue),
      icon: TrendingUp,
      tone: "bg-emerald-50 text-emerald-800",
      href: "/cashflow?type=revenue",
    },
    {
      label: "مصروف شركة",
      value: formatMoney(stats.companyExpenses),
      icon: Building2,
      tone: "bg-amber-50 text-amber-800",
      href: "/cashflow?type=company_expense",
    },
    {
      label: "مصاريف شخصية",
      value: formatMoney(stats.personalExpenses),
      icon: User,
      tone: "bg-rose-50 text-rose-800",
      href: "/cashflow?type=personal_expense",
    },
    {
      label: "صافي التدفق",
      value: formatMoney(stats.netCashflow),
      icon: PiggyBank,
      tone:
        stats.netCashflow >= 0
          ? "bg-sky-50 text-sky-800"
          : "bg-red-50 text-red-800",
      href: "/cashflow",
    },
  ];

  return (
    <div>
      <PageHeader
        title="لوحة التحكم — المصاريف والإيرادات"
        subtitle="متابعة التدفق النقدي ونسبة المصاريف الشخصية من الإيرادات"
        action={
          <>
            <Link href="/cashflow">
              <Button>
                <Plus className="h-4 w-4" />
                قيد جديد
              </Button>
            </Link>
            <Link href="/sales">
              <Button variant="secondary">
                <FileText className="h-4 w-4" />
                فاتورة
              </Button>
            </Link>
          </>
        }
      />

      {/* Smart alert — personal expenses vs revenue */}
      <div className="mb-6">
        <CashflowAlertBanner
          alert={stats.alert}
          personalExpenses={stats.personalExpenses}
          totalRevenue={stats.totalRevenue}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href}>
            <Card className="h-full transition hover:border-amber-300 hover:shadow-md">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-stone-500">{c.label}</p>
                  <p className="mt-2 text-xl font-bold text-stone-900 sm:text-2xl">
                    {c.value}
                  </p>
                </div>
                <div className={`rounded-xl p-2.5 ${c.tone}`}>
                  <c.icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-stone-500">أصناف المخزون</p>
          <p className="mt-1 text-2xl font-bold">{stats.itemsCount}</p>
          <Link
            href="/inventory"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-amber-700"
          >
            <Package className="h-3 w-3" /> المخزون
          </Link>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">عدد الفواتير</p>
          <p className="mt-1 text-2xl font-bold">{stats.invoicesCount}</p>
          <p className="mt-1 text-xs text-stone-500">
            مبيعات مسجّلة: {formatMoney(stats.totalSales)}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">صافي الشركة (إيراد − مصروف شركة)</p>
          <p
            className={`mt-1 text-2xl font-extrabold ${
              stats.companyNet >= 0 ? "text-emerald-700" : "text-red-600"
            }`}
          >
            {formatMoney(stats.companyNet)}
          </p>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-800">
              آخر قيود التدفق النقدي
            </h2>
            <Link
              href="/cashflow"
              className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-900"
            >
              عرض الكل
              <ArrowLeft className="h-3 w-3" />
            </Link>
          </div>
          {!stats.recentEntries?.length ? (
            <p className="text-sm text-stone-500">لا توجد قيود بعد</p>
          ) : (
            <ul className="space-y-2">
              {stats.recentEntries.map((ex) => (
                <li
                  key={ex.id}
                  className="rounded-xl border border-stone-100 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-stone-800">
                      {ex.title}
                    </span>
                    <span
                      className={`text-sm font-bold ${
                        ex.entry_type === "revenue"
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {ex.entry_type === "revenue" ? "+" : "−"}
                      {formatMoney(ex.amount)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <Badge tone={entryTone(ex.entry_type)}>
                      {CASH_ENTRY_TYPE_LABELS[ex.entry_type]}
                    </Badge>
                    <span>{ex.category}</span>
                    <span>{formatDateAr(ex.entry_date)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-800">
              آخر الفواتير
            </h2>
            <Link
              href="/sales"
              className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-900"
            >
              عرض الكل
              <ArrowLeft className="h-3 w-3" />
            </Link>
          </div>
          {stats.recentInvoices.length === 0 ? (
            <p className="text-sm text-stone-500">لا توجد فواتير بعد</p>
          ) : (
            <ul className="space-y-2">
              {stats.recentInvoices.map((inv) => (
                <li
                  key={inv.id}
                  className="rounded-xl border border-stone-100 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-stone-800">
                      {inv.customer_name}
                    </span>
                    <span className="text-sm font-bold text-amber-800">
                      {formatMoney(inv.total)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex justify-between text-xs text-stone-500">
                    <span>{inv.invoice_number}</span>
                    <span>{formatDateAr(inv.created_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {stats.cashflowByMonth?.length > 0 && (
            <div className="mt-6 space-y-2 border-t border-stone-100 pt-4">
              <p className="text-xs font-semibold text-stone-500">
                التدفق حسب الشهر
              </p>
              {stats.cashflowByMonth.map((m) => (
                <div
                  key={m.month}
                  className="rounded-lg bg-stone-50 px-3 py-2 text-sm"
                >
                  <div className="mb-1 font-medium text-stone-600" dir="ltr">
                    {m.month}
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs">
                    <span className="text-emerald-700">
                      إيراد: {formatMoney(m.revenue)}
                    </span>
                    <span className="text-amber-800">
                      شركة: {formatMoney(m.company_expense)}
                    </span>
                    <span className="text-rose-700">
                      شخصي: {formatMoney(m.personal_expense)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-4">
        <Link href="/cashflow">
          <Card className="flex items-center justify-between transition hover:border-amber-300">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-100 p-2.5 text-amber-800">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="font-bold text-stone-900">
                  صفحة المصاريف والإيرادات
                </p>
                <p className="text-sm text-stone-500">
                  إدارة كاملة لقيود الإيراد ومصروف الشركة والمصاريف الشخصية
                </p>
              </div>
            </div>
            <ArrowLeft className="h-5 w-5 text-stone-400" />
          </Card>
        </Link>
      </div>
    </div>
  );
}
