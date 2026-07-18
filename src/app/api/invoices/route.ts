import { NextRequest, NextResponse } from "next/server";
import { getDb, insertInvoiceRevenue, nextInvoiceNumber } from "@/lib/db";
import { calcLineTotal, roundMoney } from "@/lib/calculations";
import type { CalculationType, InvoiceItem } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();

    let sql = "SELECT * FROM invoices WHERE 1=1";
    const params: string[] = [];
    if (q) {
      sql +=
        " AND (customer_name LIKE ? OR invoice_number LIKE ? OR customer_location LIKE ?)";
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    sql += " ORDER BY created_at DESC, id DESC";

    const invoices = db.prepare(sql).all(...params);
    return NextResponse.json({ invoices });
  } catch (error) {
    console.error("GET /api/invoices", error);
    return NextResponse.json(
      { error: "فشل جلب الفواتير" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const customer_name = String(body.customer_name || "").trim();
    const customer_location = String(body.customer_location || "").trim();
    const phone = body.phone ? String(body.phone).trim() : null;
    const notes = body.notes ? String(body.notes).trim() : null;
    const discount = Number(body.discount) || 0;
    const items = (body.items || []) as Partial<InvoiceItem>[];

    if (!customer_name) {
      return NextResponse.json(
        { error: "اسم العميل مطلوب" },
        { status: 400 }
      );
    }
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "يجب إضافة صنف واحد على الأقل" },
        { status: 400 }
      );
    }

    const db = getDb();

    const normalized = items.map((raw) => {
      const calculation_type = raw.calculation_type as CalculationType;
      const unit_price = Number(raw.unit_price) || 0;
      const quantity = Number(raw.quantity) || 1;
      const length =
        raw.length !== undefined && raw.length !== null
          ? Number(raw.length)
          : null;
      const width =
        raw.width !== undefined && raw.width !== null
          ? Number(raw.width)
          : null;
      const line_total = calcLineTotal({
        calculation_type,
        unit_price,
        quantity,
        length,
        width,
      });

      return {
        item_id: raw.item_id ?? null,
        item_name: String(raw.item_name || "").trim(),
        calculation_type,
        unit_price,
        quantity,
        length,
        width,
        line_total,
        notes: raw.notes ? String(raw.notes) : null,
      };
    });

    if (normalized.some((i) => !i.item_name)) {
      return NextResponse.json(
        { error: "اسم الصنف مطلوب لكل سطر" },
        { status: 400 }
      );
    }

    const subtotal = roundMoney(
      normalized.reduce((s, i) => s + i.line_total, 0)
    );
    const total = roundMoney(Math.max(0, subtotal - discount));
    const invoice_number = nextInvoiceNumber(db);

    const create = db.transaction(() => {
      const inv = db
        .prepare(
          `INSERT INTO invoices
            (invoice_number, customer_name, customer_location, phone, subtotal, discount, total, notes, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')`
        )
        .run(
          invoice_number,
          customer_name,
          customer_location,
          phone,
          subtotal,
          discount,
          total,
          notes
        );

      const invoiceId = Number(inv.lastInsertRowid);
      const insertItem = db.prepare(
        `INSERT INTO invoice_items
          (invoice_id, item_id, item_name, calculation_type, unit_price, quantity, length, width, line_total, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const row of normalized) {
        insertItem.run(
          invoiceId,
          row.item_id,
          row.item_name,
          row.calculation_type,
          row.unit_price,
          row.quantity,
          row.length,
          row.width,
          row.line_total,
          row.notes
        );
      }

      // قيد إيراد تلقائي في التدفق النقدي
      insertInvoiceRevenue(db, {
        invoiceId,
        invoiceNumber: invoice_number,
        customerName: customer_name,
        total,
      });

      return invoiceId;
    });

    const invoiceId = create();
    const invoice = db
      .prepare("SELECT * FROM invoices WHERE id = ?")
      .get(invoiceId) as Record<string, unknown> | undefined;
    const invItems = db
      .prepare("SELECT * FROM invoice_items WHERE invoice_id = ?")
      .all(invoiceId);

    return NextResponse.json(
      { ...(invoice ?? {}), items: invItems },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/invoices", error);
    return NextResponse.json(
      { error: "فشل إنشاء الفاتورة" },
      { status: 500 }
    );
  }
}
