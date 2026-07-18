import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const invoice = db
      .prepare("SELECT * FROM invoices WHERE id = ?")
      .get(Number(id)) as Record<string, unknown> | undefined;
    if (!invoice) {
      return NextResponse.json(
        { error: "الفاتورة غير موجودة" },
        { status: 404 }
      );
    }
    const items = db
      .prepare("SELECT * FROM invoice_items WHERE invoice_id = ?")
      .all(Number(id));
    return NextResponse.json({ ...invoice, items });
  } catch (error) {
    console.error("GET /api/invoices/[id]", error);
    return NextResponse.json(
      { error: "فشل جلب الفاتورة" },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const result = db
      .prepare("DELETE FROM invoices WHERE id = ?")
      .run(Number(id));
    if (result.changes === 0) {
      return NextResponse.json(
        { error: "الفاتورة غير موجودة" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/invoices/[id]", error);
    return NextResponse.json(
      { error: "فشل حذف الفاتورة" },
      { status: 500 }
    );
  }
}
