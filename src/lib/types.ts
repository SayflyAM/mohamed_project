export type CalculationType = "quantity" | "square_meter" | "linear_meter";

/** أنواع قيود التدفق النقدي */
export type CashEntryType =
  | "revenue"
  | "company_expense"
  | "personal_expense";

export interface Item {
  id: number;
  name: string;
  category: string;
  calculation_type: CalculationType;
  unit_price: number;
  unit_label: string;
  stock_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id?: number;
  invoice_id?: number;
  item_id: number | null;
  item_name: string;
  calculation_type: CalculationType;
  unit_price: number;
  quantity: number;
  length: number | null;
  width: number | null;
  line_total: number;
  notes: string | null;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  customer_name: string;
  customer_location: string;
  phone: string | null;
  subtotal: number;
  discount: number;
  total: number;
  notes: string | null;
  status: "draft" | "completed" | "cancelled";
  created_at: string;
  items?: InvoiceItem[];
}

/** قيد تدفق نقدي (إيراد / مصروف شركة / مصاريف شخصية) */
export interface CashEntry {
  id: number;
  title: string;
  entry_type: CashEntryType;
  category: string;
  amount: number;
  entry_date: string;
  notes: string | null;
  invoice_id: number | null;
  created_at: string;
}

/** @deprecated استخدم CashEntry — مُبقى للتوافق */
export type Expense = CashEntry;

export interface CashflowAlert {
  /** هل المصاريف الشخصية تجاوزت 40% من الإيرادات */
  personalOverLimit: boolean;
  /** نسبة المصاريف الشخصية من الإيراد (0–100) */
  personalToRevenueRatio: number;
  /** الحد الآمن بالنسبة المئوية */
  safeLimitPercent: number;
  message: string | null;
}

export interface DashboardStats {
  itemsCount: number;
  invoicesCount: number;
  totalSales: number;
  /** إجمالي الإيرادات (فواتير + قيود إيراد يدوية) */
  totalRevenue: number;
  /** مصروف شركة فقط */
  companyExpenses: number;
  /** مصاريف شخصية */
  personalExpenses: number;
  /** كل المصروفات (شركة + شخصية) */
  totalExpenses: number;
  /** صافي الشركة: إيراد − مصروف شركة */
  companyNet: number;
  /** صافي كلي: إيراد − كل المصروفات */
  netCashflow: number;
  alert: CashflowAlert;
  recentInvoices: Invoice[];
  recentEntries: CashEntry[];
  salesByMonth: { month: string; total: number }[];
  cashflowByMonth: {
    month: string;
    revenue: number;
    company_expense: number;
    personal_expense: number;
  }[];
}

export const CALC_TYPE_LABELS: Record<CalculationType, string> = {
  quantity: "بالكمية (وحدة)",
  square_meter: "بالمتر المربع",
  linear_meter: "بالمتر الطولي",
};

export const UNIT_LABELS: Record<CalculationType, string> = {
  quantity: "وحدة",
  square_meter: "م²",
  linear_meter: "م طولي",
};

export const CASH_ENTRY_TYPE_LABELS: Record<CashEntryType, string> = {
  revenue: "إيراد",
  company_expense: "مصروف شركة",
  personal_expense: "مصاريف شخصية",
};

export const PERSONAL_EXPENSE_SAFE_RATIO = 0.4; // 40%

export const REVENUE_CATEGORIES = [
  "مبيعات فواتير",
  "خدمة تركيب",
  "استشارة",
  "أخرى",
] as const;

export const COMPANY_EXPENSE_CATEGORIES = [
  "مواد خام",
  "نقل وشحن",
  "أجور عمال",
  "إيجار",
  "كهرباء ومرافق",
  "صيانة",
  "تسويق",
  "أخرى",
] as const;

export const PERSONAL_EXPENSE_CATEGORIES = [
  "معيشة",
  "مواصلات",
  "صحة",
  "ترفيه",
  "عائلة",
  "أخرى",
] as const;

/** @deprecated */
export const EXPENSE_CATEGORIES = COMPANY_EXPENSE_CATEGORIES;
