"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { CashflowAlert } from "@/lib/types";

interface Props {
  alert: CashflowAlert;
  personalExpenses: number;
  totalRevenue: number;
  compact?: boolean;
}

/**
 * تنبيه بارز عند تجاوز المصاريف الشخصية 40% من الإيرادات.
 */
export default function CashflowAlertBanner({
  alert,
  personalExpenses,
  totalRevenue,
  compact,
}: Props) {
  const ratio = alert.personalToRevenueRatio;
  const limit = alert.safeLimitPercent;
  const over = alert.personalOverLimit;

  if (!over && compact) return null;

  return (
    <div
      role="alert"
      className={`rounded-2xl border-2 px-4 py-4 sm:px-5 ${
        over
          ? "border-red-400 bg-gradient-to-l from-red-50 to-orange-50 shadow-md shadow-red-100 animate-pulse-soft"
          : "border-emerald-200 bg-emerald-50/60"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            over ? "bg-red-500 text-white" : "bg-emerald-600 text-white"
          }`}
        >
          {over ? (
            <AlertTriangle className="h-5 w-5" />
          ) : (
            <CheckCircle2 className="h-5 w-5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3
            className={`text-base font-extrabold sm:text-lg ${
              over ? "text-red-800" : "text-emerald-900"
            }`}
          >
            {over
              ? "تحذير: المصاريف الشخصية تجاوزت الحد الآمن 40%!"
              : "نسبة المصاريف الشخصية ضمن الحد الآمن"}
          </h3>
          <p
            className={`mt-1 text-sm leading-relaxed ${
              over ? "text-red-700" : "text-emerald-800/80"
            }`}
          >
            {alert.message ||
              `المصاريف الشخصية تمثّل ${ratio}% من إجمالي الإيرادات (الحد الآمن: ${limit}%).`}
          </p>
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-xs font-semibold">
              <span className={over ? "text-red-700" : "text-emerald-800"}>
                النسبة الحالية: {ratio}%
              </span>
              <span className="text-stone-500">الحد: {limit}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-white/80 ring-1 ring-black/5">
              <div
                className={`h-full rounded-full transition-all ${
                  over ? "bg-red-500" : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(100, ratio)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-stone-600">
              مصاريف شخصية / إيرادات ={" "}
              <span className="font-mono" dir="ltr">
                {personalExpenses.toLocaleString("ar-LY")} /{" "}
                {totalRevenue.toLocaleString("ar-LY")}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
