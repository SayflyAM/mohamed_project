import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { seedDatabase } from "./seed";

const globalForDb = globalThis as unknown as {
  __lamsatDb?: Database.Database;
};

function resolveDbPath(): string {
  const envPath = process.env.DATABASE_PATH;
  if (envPath) return envPath;

  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, "lamsat.db");
}

function migrateCashEntries(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cash_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      entry_type TEXT NOT NULL CHECK (
        entry_type IN ('revenue', 'company_expense', 'personal_expense')
      ),
      category TEXT NOT NULL DEFAULT 'أخرى',
      amount REAL NOT NULL DEFAULT 0,
      entry_date TEXT NOT NULL DEFAULT (date('now')),
      notes TEXT,
      invoice_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_cash_entries_type ON cash_entries(entry_type);
    CREATE INDEX IF NOT EXISTS idx_cash_entries_date ON cash_entries(entry_date);
    CREATE INDEX IF NOT EXISTS idx_cash_entries_invoice ON cash_entries(invoice_id);
  `);

  // Migrate legacy expenses table → company_expense cash entries (once)
  const migrated = db
    .prepare("SELECT value FROM meta WHERE key = 'expenses_migrated_v1'")
    .get() as { value: string } | undefined;

  if (migrated) return;

  const hasExpenses = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name='expenses'`
    )
    .get();

  if (hasExpenses) {
    db.exec(`
      INSERT INTO cash_entries (title, entry_type, category, amount, entry_date, notes, created_at)
      SELECT title, 'company_expense', category, amount, expense_date, notes, created_at
      FROM expenses
      WHERE NOT EXISTS (
        SELECT 1 FROM cash_entries c
        WHERE c.title = expenses.title
          AND c.amount = expenses.amount
          AND c.entry_date = expenses.expense_date
          AND c.entry_type = 'company_expense'
      );
    `);
  }

  // Backfill revenue from existing completed invoices not yet linked
  db.exec(`
    INSERT INTO cash_entries (title, entry_type, category, amount, entry_date, notes, invoice_id, created_at)
    SELECT
      'فاتورة ' || invoice_number || ' — ' || customer_name,
      'revenue',
      'مبيعات فواتير',
      total,
      date(created_at),
      'إيراد تلقائي من فاتورة',
      id,
      created_at
    FROM invoices
    WHERE status = 'completed'
      AND id NOT IN (SELECT invoice_id FROM cash_entries WHERE invoice_id IS NOT NULL);
  `);

  db.prepare(
    "INSERT OR REPLACE INTO meta (key, value) VALUES ('expenses_migrated_v1', '1')"
  ).run();
}

function createDatabase(): Database.Database {
  const dbPath = resolveDbPath();
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'عام',
      calculation_type TEXT NOT NULL CHECK (calculation_type IN ('quantity', 'square_meter', 'linear_meter')),
      unit_price REAL NOT NULL DEFAULT 0,
      unit_label TEXT NOT NULL DEFAULT 'وحدة',
      stock_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_location TEXT NOT NULL DEFAULT '',
      phone TEXT,
      subtotal REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('draft', 'completed', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      item_id INTEGER,
      item_name TEXT NOT NULL,
      calculation_type TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity REAL NOT NULL DEFAULT 1,
      length REAL,
      width REAL,
      line_total REAL NOT NULL DEFAULT 0,
      notes TEXT,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'أخرى',
      amount REAL NOT NULL DEFAULT 0,
      expense_date TEXT NOT NULL DEFAULT (date('now')),
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  migrateCashEntries(db);

  const seeded = db
    .prepare("SELECT value FROM meta WHERE key = 'seeded'")
    .get() as { value: string } | undefined;

  if (!seeded) {
    seedDatabase(db);
    db.prepare(
      "INSERT INTO meta (key, value) VALUES ('seeded', '1')"
    ).run();
  }

  return db;
}

export function getDb(): Database.Database {
  if (!globalForDb.__lamsatDb) {
    globalForDb.__lamsatDb = createDatabase();
  }
  return globalForDb.__lamsatDb;
}

/** إعادة تهيئة الاتصال (مفيد بعد حذف ملف DB في التطوير) */
export function resetDbConnection(): void {
  if (globalForDb.__lamsatDb) {
    try {
      globalForDb.__lamsatDb.close();
    } catch {
      /* ignore */
    }
    globalForDb.__lamsatDb = undefined;
  }
}

export function nextInvoiceNumber(db: Database.Database): string {
  const year = new Date().getFullYear();
  const row = db
    .prepare(
      `SELECT invoice_number FROM invoices
       WHERE invoice_number LIKE ?
       ORDER BY id DESC LIMIT 1`
    )
    .get(`INV-${year}-%`) as { invoice_number: string } | undefined;

  let seq = 1;
  if (row?.invoice_number) {
    const parts = row.invoice_number.split("-");
    const last = parseInt(parts[2] || "0", 10);
    if (!Number.isNaN(last)) seq = last + 1;
  }
  return `INV-${year}-${String(seq).padStart(4, "0")}`;
}

/** يُنشئ قيد إيراد مرتبط بفاتورة */
export function insertInvoiceRevenue(
  db: Database.Database,
  params: {
    invoiceId: number;
    invoiceNumber: string;
    customerName: string;
    total: number;
    createdAt?: string;
  }
): void {
  db.prepare(
    `INSERT INTO cash_entries
      (title, entry_type, category, amount, entry_date, notes, invoice_id)
     VALUES (?, 'revenue', 'مبيعات فواتير', ?, date('now'), ?, ?)`
  ).run(
    `فاتورة ${params.invoiceNumber} — ${params.customerName}`,
    params.total,
    "إيراد تلقائي من فاتورة",
    params.invoiceId
  );
}
