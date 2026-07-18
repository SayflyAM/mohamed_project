import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { computePersonalExpenseAlert, sumByType } from "@/lib/cashflow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();

    const itemsCount = (
      db.prepare("SELECT COUNT(*) as c FROM items").get() as { c: number }
    ).c;

    const invoicesCount = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM invoices WHERE status = 'completed'"
        )
        .get() as { c: number }
    ).c;

    const totalSales = (
      db
        .prepare(
          "SELECT COALESCE(SUM(total), 0) as t FROM invoices WHERE status = 'completed'"
        )
        .get() as { t: number }
    ).t;

    const totalsRows = db
      .prepare(
        `SELECT entry_type, COALESCE(SUM(amount), 0) as total
         FROM cash_entries
         GROUP BY entry_type`
      )
      .all() as { entry_type: string; total: number }[];

    const totals = sumByType(totalsRows);
    const totalRevenue = totals.revenue;
    const companyExpenses = totals.company_expense;
    const personalExpenses = totals.personal_expense;
    const totalExpenses = companyExpenses + personalExpenses;

    const alert = computePersonalExpenseAlert(
      personalExpenses,
      totalRevenue
    );

    const recentInvoices = db
      .prepare(
        "SELECT * FROM invoices ORDER BY created_at DESC, id DESC LIMIT 5"
      )
      .all();

    const recentEntries = db
      .prepare(
        "SELECT * FROM cash_entries ORDER BY entry_date DESC, id DESC LIMIT 8"
      )
      .all();

    const salesByMonth = db
      .prepare(
        `SELECT strftime('%Y-%m', created_at) as month,
                COALESCE(SUM(total), 0) as total
         FROM invoices
         WHERE status = 'completed'
         GROUP BY strftime('%Y-%m', created_at)
         ORDER BY month DESC
         LIMIT 6`
      )
      .all() as { month: string; total: number }[];

    const cashflowRaw = db
      .prepare(
        `SELECT strftime('%Y-%m', entry_date) as month,
                entry_type,
                COALESCE(SUM(amount), 0) as total
         FROM cash_entries
         GROUP BY strftime('%Y-%m', entry_date), entry_type
         ORDER BY month DESC`
      )
      .all() as { month: string; entry_type: string; total: number }[];

    const monthMap = new Map<
      string,
      {
        month: string;
        revenue: number;
        company_expense: number;
        personal_expense: number;
      }
    >();

    for (const row of cashflowRaw) {
      if (!monthMap.has(row.month)) {
        monthMap.set(row.month, {
          month: row.month,
          revenue: 0,
          company_expense: 0,
          personal_expense: 0,
        });
      }
      const m = monthMap.get(row.month)!;
      if (row.entry_type === "revenue") m.revenue = row.total;
      if (row.entry_type === "company_expense") m.company_expense = row.total;
      if (row.entry_type === "personal_expense")
        m.personal_expense = row.total;
    }

    const cashflowByMonth = Array.from(monthMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);

    return NextResponse.json({
      itemsCount,
      invoicesCount,
      totalSales,
      totalRevenue,
      companyExpenses,
      personalExpenses,
      totalExpenses,
      companyNet: totalRevenue - companyExpenses,
      netCashflow: totalRevenue - totalExpenses,
      alert,
      recentInvoices,
      recentEntries,
      salesByMonth: salesByMonth.reverse(),
      cashflowByMonth,
    });
  } catch (error) {
    console.error("GET /api/stats", error);
    return NextResponse.json(
      { error: "فشل جلب الإحصائيات" },
      { status: 500 }
    );
  }
}
