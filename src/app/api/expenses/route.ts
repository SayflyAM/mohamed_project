import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * توافق خلفي: يوجّه المصروفات القديمة إلى cash_entries
 * كـ company_expense. يُفضّل استخدام /api/cashflow.
 */
export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const category = searchParams.get("category")?.trim();

    let sql =
      "SELECT id, title, category, amount, entry_date as expense_date, notes, created_at FROM cash_entries WHERE entry_type = 'company_expense'";
    const params: string[] = [];
    if (q) {
      sql += " AND (title LIKE ? OR notes LIKE ?)";
      params.push(`%${q}%`, `%${q}%`);
    }
    if (category) {
      sql += " AND category = ?";
      params.push(category);
    }
    sql += " ORDER BY entry_date DESC, id DESC";

    const expenses = db.prepare(sql).all(...params);
    const total = (
      db
        .prepare(
          `SELECT COALESCE(SUM(amount), 0) as total FROM cash_entries
           WHERE entry_type = 'company_expense'${
             category ? " AND category = ?" : ""
           }${q ? " AND (title LIKE ? OR notes LIKE ?)" : ""}`
        )
        .get(...params) as { total: number }
    ).total;

    return NextResponse.json({ expenses, total });
  } catch (error) {
    console.error("GET /api/expenses", error);
    return NextResponse.json(
      { error: "فشل جلب المصروفات" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const category = String(body.category || "أخرى").trim() || "أخرى";
    const amount = Number(body.amount);
    const expense_date =
      String(body.expense_date || "").trim() ||
      new Date().toISOString().slice(0, 10);
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!title) {
      return NextResponse.json(
        { error: "عنوان المصروف مطلوب" },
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
         VALUES (?, 'company_expense', ?, ?, ?, ?)`
      )
      .run(title, category, amount, expense_date, notes);

    const row = db
      .prepare(
        `SELECT id, title, category, amount, entry_date as expense_date, notes, created_at
         FROM cash_entries WHERE id = ?`
      )
      .get(result.lastInsertRowid);

    return NextResponse.json(row, { status: 201 });
  } catch (error) {
    console.error("POST /api/expenses", error);
    return NextResponse.json(
      { error: "فشل إضافة المصروف" },
      { status: 500 }
    );
  }
}
