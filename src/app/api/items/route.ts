import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { CalculationType } from "@/lib/types";
import { UNIT_LABELS } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const category = searchParams.get("category")?.trim();

    let sql = "SELECT * FROM items WHERE 1=1";
    const params: string[] = [];

    if (q) {
      sql += " AND (name LIKE ? OR category LIKE ?)";
      params.push(`%${q}%`, `%${q}%`);
    }
    if (category) {
      sql += " AND category = ?";
      params.push(category);
    }
    sql += " ORDER BY category ASC, name ASC";

    const items = db.prepare(sql).all(...params);
    const categories = db
      .prepare(
        "SELECT DISTINCT category FROM items ORDER BY category ASC"
      )
      .all() as { category: string }[];

    return NextResponse.json({
      items,
      categories: categories.map((c) => c.category),
    });
  } catch (error) {
    console.error("GET /api/items", error);
    return NextResponse.json(
      { error: "فشل جلب المخزون" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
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

    const db = getDb();
    const result = db
      .prepare(
        `INSERT INTO items (name, category, calculation_type, unit_price, unit_label, stock_note)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        category,
        calculation_type,
        unit_price,
        unit_label,
        stock_note
      );

    const item = db
      .prepare("SELECT * FROM items WHERE id = ?")
      .get(result.lastInsertRowid);

    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    console.error("POST /api/items", error);
    return NextResponse.json(
      { error: "فشل إضافة الصنف" },
      { status: 500 }
    );
  }
}
