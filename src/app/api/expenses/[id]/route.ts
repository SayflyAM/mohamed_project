import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = getDb();

    const existing = db
      .prepare(
        "SELECT * FROM cash_entries WHERE id = ? AND entry_type = 'company_expense'"
      )
      .get(Number(id));
    if (!existing) {
      return NextResponse.json(
        { error: "المصروف غير موجود" },
        { status: 404 }
      );
    }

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

    db.prepare(
      `UPDATE cash_entries SET title = ?, category = ?, amount = ?, entry_date = ?, notes = ?
       WHERE id = ? AND entry_type = 'company_expense'`
    ).run(title, category, amount, expense_date, notes, Number(id));

    const expense = db
      .prepare(
        `SELECT id, title, category, amount, entry_date as expense_date, notes, created_at
         FROM cash_entries WHERE id = ?`
      )
      .get(Number(id));
    return NextResponse.json(expense);
  } catch (error) {
    console.error("PUT /api/expenses/[id]", error);
    return NextResponse.json(
      { error: "فشل تحديث المصروف" },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const result = db
      .prepare(
        "DELETE FROM cash_entries WHERE id = ? AND entry_type = 'company_expense' AND invoice_id IS NULL"
      )
      .run(Number(id));
    if (result.changes === 0) {
      return NextResponse.json(
        { error: "المصروف غير موجود" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/expenses/[id]", error);
    return NextResponse.json(
      { error: "فشل حذف المصروف" },
      { status: 500 }
    );
  }
}
