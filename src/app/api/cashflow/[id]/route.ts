import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isCashEntryType } from "@/lib/cashflow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const entry = db
      .prepare("SELECT * FROM cash_entries WHERE id = ?")
      .get(Number(id));
    if (!entry) {
      return NextResponse.json({ error: "القيد غير موجود" }, { status: 404 });
    }
    return NextResponse.json(entry);
  } catch (error) {
    console.error("GET /api/cashflow/[id]", error);
    return NextResponse.json({ error: "فشل جلب القيد" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = getDb();

    const existing = db
      .prepare("SELECT * FROM cash_entries WHERE id = ?")
      .get(Number(id)) as { invoice_id: number | null } | undefined;

    if (!existing) {
      return NextResponse.json({ error: "القيد غير موجود" }, { status: 404 });
    }

    // لا نسمح بتعديل قيود الفواتير التلقائية إلا بشكل محدود (الملاحظات)
    if (existing.invoice_id) {
      return NextResponse.json(
        {
          error:
            "هذا القيد مرتبط بفاتورة. عدّل أو احذف الفاتورة من صفحة المبيعات.",
        },
        { status: 400 }
      );
    }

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
        { error: "نوع القيد غير صالح" },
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
      `UPDATE cash_entries
       SET title = ?, entry_type = ?, category = ?, amount = ?, entry_date = ?, notes = ?
       WHERE id = ?`
    ).run(title, entry_type, category, amount, entry_date, notes, Number(id));

    const entry = db
      .prepare("SELECT * FROM cash_entries WHERE id = ?")
      .get(Number(id));
    return NextResponse.json(entry);
  } catch (error) {
    console.error("PUT /api/cashflow/[id]", error);
    return NextResponse.json({ error: "فشل تحديث القيد" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const db = getDb();

    const existing = db
      .prepare("SELECT * FROM cash_entries WHERE id = ?")
      .get(Number(id)) as { invoice_id: number | null } | undefined;

    if (!existing) {
      return NextResponse.json({ error: "القيد غير موجود" }, { status: 404 });
    }

    if (existing.invoice_id) {
      return NextResponse.json(
        {
          error:
            "هذا القيد مرتبط بفاتورة. احذف الفاتورة من صفحة المبيعات لإزالته.",
        },
        { status: 400 }
      );
    }

    db.prepare("DELETE FROM cash_entries WHERE id = ?").run(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/cashflow/[id]", error);
    return NextResponse.json({ error: "فشل حذف القيد" }, { status: 500 });
  }
}
