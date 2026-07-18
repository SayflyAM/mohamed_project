import type { CalculationType } from "./types";

export function calcLineTotal(params: {
  calculation_type: CalculationType;
  unit_price: number;
  quantity?: number;
  length?: number | null;
  width?: number | null;
}): number {
  const price = Number(params.unit_price) || 0;
  const qty = Number(params.quantity) || 0;
  const length = Number(params.length) || 0;
  const width = Number(params.width) || 0;

  switch (params.calculation_type) {
    case "square_meter": {
      // Length × Width × price per m²; quantity acts as number of pieces
      const area = length * width;
      const pieces = qty > 0 ? qty : 1;
      return roundMoney(area * pieces * price);
    }
    case "linear_meter":
      // Length is the linear meters; quantity = number of pieces/lines
      return roundMoney((length > 0 ? length : qty) * price);
    case "quantity":
    default:
      return roundMoney(qty * price);
  }
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: number, currency = "د.ل"): string {
  const n = Number(value) || 0;
  return `${n.toLocaleString("ar-LY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function formatDateAr(iso: string): string {
  try {
    const d = new Date(iso.includes("T") ? iso : iso + "T12:00:00");
    return d.toLocaleDateString("ar-LY", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}
