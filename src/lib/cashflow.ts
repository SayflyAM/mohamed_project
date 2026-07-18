import type { CashEntryType, CashflowAlert } from "./types";
import { PERSONAL_EXPENSE_SAFE_RATIO } from "./types";

/**
 * يحسب نسبة المصاريف الشخصية إلى إجمالي الإيرادات
 * ويُنشئ تنبيهاً إذا تجاوزت 40%.
 */
export function computePersonalExpenseAlert(
  personalExpenses: number,
  totalRevenue: number
): CashflowAlert {
  const safeLimitPercent = PERSONAL_EXPENSE_SAFE_RATIO * 100;
  const personal = Math.max(0, Number(personalExpenses) || 0);
  const revenue = Math.max(0, Number(totalRevenue) || 0);

  // لا نسبة عند عدم وجود إيرادات
  if (revenue <= 0) {
    const hasPersonal = personal > 0;
    return {
      personalOverLimit: hasPersonal,
      personalToRevenueRatio: hasPersonal ? 100 : 0,
      safeLimitPercent,
      message: hasPersonal
        ? "تحذير: توجد مصاريف شخصية بدون إيرادات مسجّلة! سجّل الإيرادات أولاً."
        : null,
    };
  }

  const ratio = personal / revenue;
  const personalToRevenueRatio =
    Math.round((ratio * 100 + Number.EPSILON) * 10) / 10;
  const personalOverLimit = ratio > PERSONAL_EXPENSE_SAFE_RATIO;

  return {
    personalOverLimit,
    personalToRevenueRatio,
    safeLimitPercent,
    message: personalOverLimit
      ? `تحذير: المصاريف الشخصية تجاوزت الحد الآمن ${safeLimitPercent}% من إجمالي الإيرادات! (الحالي: ${personalToRevenueRatio}%)`
      : null,
  };
}

export function isCashEntryType(value: unknown): value is CashEntryType {
  return (
    value === "revenue" ||
    value === "company_expense" ||
    value === "personal_expense"
  );
}

export function sumByType(
  rows: { entry_type: string; total: number }[]
): Record<CashEntryType, number> {
  const out: Record<CashEntryType, number> = {
    revenue: 0,
    company_expense: 0,
    personal_expense: 0,
  };
  for (const row of rows) {
    if (isCashEntryType(row.entry_type)) {
      out[row.entry_type] = Number(row.total) || 0;
    }
  }
  return out;
}
