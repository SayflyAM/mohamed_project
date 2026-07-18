import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { CalculationType } from "@/lib/types";
import { UNIT_LABELS } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const item = db
      .prepare("SELECT * FROM items WHERE id = ?")
      .get(Number(id));
    if (!item) {
      return NextResponse.json({ error: "الصنف غير موجود" }, { status: 404 });
    }
    return NextResponse.json(item);
  } catch (error) {
    console.error("GET /api/items/[id]", error);
    return NextResponse.json({ error: "فشل جلب الصنف" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = getDb();

    const existing = db
      .prepare("SELECT * FROM items WHERE id = ?")
      .get(Number(id));
    if (!existing) {
      return NextResponse.json({ error: "الصنف غير موجود" }, { status: 404 });
    }

    const name = String(body.name || "").trim();
    const category = String(body.category || "عام").trim() || "عام";
    const calculation_type = body.calculation_type as CalculationType;
    const unit_price = Number(body.unit_price);
    const stock_note = body.stock_note
      ? String(body.stock_note).trim()
      : null;

    if (!name) {
      return NextResponse.json(
        { error: "اسم الصنف مطلوب" },
        { status: 400 }
      );
    }
    if (
      !["quantity", "square_meter", "linear_meter"].includes(
        calculation_type
      )
    ) {
      return NextResponse.json(
        { error: "نوع الحساب غير صالح" },
        { status: 400 }
      );
    }
    if (Number.isNaN(unit_price) || unit_price < 0) {
      return NextResponse.json(
        { error: "السعر غير صالح" },
        { status: 400 }
      );
    }

    const unit_label =
      String(body.unit_label || "").trim() ||
      UNIT_LABELS[calculation_type];

    db.prepare(
      `UPDATE items SET
        name = ?, category = ?, calculation_type = ?,
        unit_price = ?, unit_label = ?, stock_note = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      name,
      category,
      calculation_type,
      unit_price,
      unit_label,
      stock_note,
      Number(id)
    );

    const item = db
      .prepare("SELECT * FROM items WHERE id = ?")
      .get(Number(id));
    return NextResponse.json(item);
  } catch (error) {
    console.error("PUT /api/items/[id]", error);
    return NextResponse.json({ error: "فشل تحديث الصنف" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: Ctx) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const result = db
      .prepare("DELETE FROM items WHERE id = ?")
      .run(Number(id));
    if (result.changes === 0) {
      return NextResponse.json({ error: "الصنف غير موجود" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/items/[id]", error);
    return NextResponse.json({ error: "فشل حذف الصنف" }, { status: 500 });
  }
}
