import type Database from "better-sqlite3";
import type { CalculationType } from "./types";

interface SeedItem {
  name: string;
  category: string;
  calculation_type: CalculationType;
  unit_price: number;
  unit_label: string;
  stock_note?: string;
}

/** Default inventory for شركة لمسات معمارية */
const SEED_ITEMS: SeedItem[] = [
  {
    name: "خشب",
    category: "خشب",
    calculation_type: "linear_meter",
    unit_price: 45,
    unit_label: "م طولي",
  },
  {
    name: "خشب طبيعي",
    category: "خشب",
    calculation_type: "linear_meter",
    unit_price: 55,
    unit_label: "م طولي",
  },
  {
    name: "MDF",
    category: "ألواح",
    calculation_type: "square_meter",
    unit_price: 85,
    unit_label: "م²",
  },
  {
    name: "ميلامين أبيض",
    category: "ألواح",
    calculation_type: "square_meter",
    unit_price: 95,
    unit_label: "م²",
  },
  {
    name: "ميلامين خشبي",
    category: "ألواح",
    calculation_type: "square_meter",
    unit_price: 110,
    unit_label: "م²",
  },
  {
    name: "ميلامين رمادي",
    category: "ألواح",
    calculation_type: "square_meter",
    unit_price: 105,
    unit_label: "م²",
  },
  {
    name: "هاي جلوس (High Gloss)",
    category: "ألواح",
    calculation_type: "square_meter",
    unit_price: 140,
    unit_label: "م²",
  },
  {
    name: "خشب مضغوط (Chipboard)",
    category: "ألواح",
    calculation_type: "square_meter",
    unit_price: 70,
    unit_label: "م²",
  },
  {
    name: "جبس مصري — فواصل",
    category: "جبس / فواصل",
    calculation_type: "square_meter",
    unit_price: 35,
    unit_label: "م²",
    stock_note: "فواصل",
  },
  {
    name: "جبس جزائري — فواصل",
    category: "جبس / فواصل",
    calculation_type: "square_meter",
    unit_price: 42,
    unit_label: "م²",
    stock_note: "فواصل",
  },
  {
    name: "جبس ليبي — فواصل",
    category: "جبس / فواصل",
    calculation_type: "square_meter",
    unit_price: 38,
    unit_label: "م²",
    stock_note: "فواصل",
  },
  {
    name: "جبس مصري — متر طولي",
    category: "جبس / متر طولي",
    calculation_type: "linear_meter",
    unit_price: 18,
    unit_label: "م طولي",
    stock_note: "متر طولي",
  },
  {
    name: "جبس جزائري — متر طولي",
    category: "جبس / متر طولي",
    calculation_type: "linear_meter",
    unit_price: 22,
    unit_label: "م طولي",
    stock_note: "متر طولي",
  },
  {
    name: "جبس ليبي — متر طولي",
    category: "جبس / متر طولي",
    calculation_type: "linear_meter",
    unit_price: 20,
    unit_label: "م طولي",
    stock_note: "متر طولي",
  },
  {
    name: "ديكورات",
    category: "ديكورات",
    calculation_type: "quantity",
    unit_price: 50,
    unit_label: "قطعة",
  },
  {
    name: "بديل خشب",
    category: "بدائل",
    calculation_type: "square_meter",
    unit_price: 120,
    unit_label: "م²",
  },
  {
    name: "بديل عجنة",
    category: "بدائل",
    calculation_type: "square_meter",
    unit_price: 95,
    unit_label: "م²",
  },
  {
    name: "بديل شمواه",
    category: "بدائل",
    calculation_type: "square_meter",
    unit_price: 100,
    unit_label: "م²",
  },
  {
    name: "فواصل",
    category: "فواصل",
    calculation_type: "linear_meter",
    unit_price: 25,
    unit_label: "م طولي",
  },
  {
    name: "زوايا بديل الخشب",
    category: "بدائل",
    calculation_type: "linear_meter",
    unit_price: 15,
    unit_label: "م طولي",
  },
  {
    name: "بديل رخام",
    category: "بدائل",
    calculation_type: "square_meter",
    unit_price: 150,
    unit_label: "م²",
  },
];

export function seedDatabase(db: Database.Database): void {
  const insert = db.prepare(`
    INSERT INTO items (name, category, calculation_type, unit_price, unit_label, stock_note)
    VALUES (@name, @category, @calculation_type, @unit_price, @unit_label, @stock_note)
  `);

  const insertMany = db.transaction((items: SeedItem[]) => {
    for (const item of items) {
      insert.run({
        name: item.name,
        category: item.category,
        calculation_type: item.calculation_type,
        unit_price: item.unit_price,
        unit_label: item.unit_label,
        stock_note: item.stock_note ?? null,
      });
    }
  });

  insertMany(SEED_ITEMS);

  // Sample cash-flow entries (company + personal + small revenue)
  db.prepare(`
    INSERT INTO cash_entries (title, entry_type, category, amount, entry_date, notes)
    VALUES
      ('دفعة عميل — تشطيب شقة', 'revenue', 'مبيعات فواتير', 5000, date('now', '-12 days'), 'دفعة جزئية'),
      ('شراء مواد جبس', 'company_expense', 'مواد خام', 2500, date('now', '-10 days'), 'شحنة أولية'),
      ('نقل بضاعة', 'company_expense', 'نقل وشحن', 350, date('now', '-5 days'), NULL),
      ('أجور تركيب', 'company_expense', 'أجور عمال', 800, date('now', '-2 days'), NULL),
      ('مصاريف منزل', 'personal_expense', 'معيشة', 900, date('now', '-3 days'), 'مصروف شخصي'),
      ('مواصلات شخصية', 'personal_expense', 'مواصلات', 150, date('now', '-1 days'), NULL)
  `).run();
}
