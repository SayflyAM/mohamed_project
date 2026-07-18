import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isCashEntryType, sumByType } from "@/lib/cashflow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const entry_type = searchParams.get("entry_type")?.trim();
    const category = searchParams.get("category")?.trim();

    let sql = "SELECT * FROM cash_entries WHERE 1=1";
    const params: string[] = [];

    if (q) {
      sql += " AND (title LIKE ? OR notes LIKE ? OR category LIKE ?)";
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (entry_type && isCashEntryType(entry_type)) {
      sql += " AND entry_type = ?";
      params.push(entry_type);
    }
    if (category) {
      sql += " AND category = ?";
      params.push(category);
    }
    sql += " ORDER BY entry_date DESC, id DESC";

    const entries = db.prepare(sql).all(...params);

    const totalsRows = db
      .prepare(
        `SELECT entry_type, COALESCE(SUM(amount), 0) as total
         FROM cash_entries
         GROUP BY entry_type`
      )
      .all() as { entry_type: string; total: number }[];

    const totals = sumByType(totalsRows);

    return NextResponse.json({
      entries,
      totals: {
        revenue: totals.revenue,
        company_expense: totals.company_expense,
        personal_expense: totals.personal_expense,
        all_expenses: totals.company_expense + totals.personal_expense,
        company_net: totals.revenue - totals.company_expense,
        net_cashflow:
          totals.revenue -
          totals.company_expense -
          totals.personal_expense,
      },
    });
  } catch (error) {
    console.error("GET /api/cashflow", error);
    return NextResponse.json(
      { error: "فشل جلب قيود التدفق النقدي" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const entry_type = body.entry_type;
    const category = String(body.category || "أخرى").trim() || "أخرى";
    const amount = Number(body.amount);
    const entry_date =
      String(body.entry_date || "").trim() ||
      new Date().toISOString().slice(0, 10);
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!title) {
      return NextResponse.json(
        { error: "عنوان القيد مطلوب" },
        { status: 400 }
      );
    }
    if (!isCashEntryType(entry_type)) {
      return NextResponse.json(
        {
          error:
            "نوع القيد غير صالح. استخدم: revenue | company_expense | personal_expense",
        },
        { status: 400 }
      );
    }
    if (Number.isNaN(amount) || amount < 0) {
      return NextResponse.json(
        { error: "المبلغ غير صالح" },
        { status: 400 }
      );
    }

    const db = getDb();
    const result = db
      .prepare(
        `INSERT INTO cash_entries (title, entry_type, category, amount, entry_date, notes)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(title, entry_type, category, amount, entry_date, notes);

    const entry = db
      .prepare("SELECT * FROM cash_entries WHERE id = ?")
      .get(result.lastInsertRowid);

    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    console.error("POST /api/cashflow", error);
    return NextResponse.json(
      { error: "فشل إضافة القيد" },
      { status: 500 }
    );
  }
}
