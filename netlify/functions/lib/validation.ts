export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function text(value: unknown, label: string, max = 200): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new ApiError(400, `${label}: قيمة غير صالحة`);
  }
  return value.trim();
}

export function quantity(value: unknown, allowZero = false): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < (allowZero ? 0 : 1) || result > 1000000) {
    throw new ApiError(400, "الكمية يجب أن تكون عدداً صحيحاً صالحاً");
  }
  return result;
}

export function cents(value: unknown): number {
  const result = Number(value);
  const rounded = Math.round(result * 100);
  if (value === null || value === "" || !Number.isFinite(result) || result < 0 || rounded > 2000000000 || Math.abs(result * 100 - rounded) > 0.00001) {
    throw new ApiError(400, "السعر يجب أن يكون موجباً وبحد أقصى منزلتين عشريتين");
  }
  return rounded;
}

export function serialNumber(value: unknown): string {
  return text(value, "الرقم التسلسلي", 120).toUpperCase();
}

export function barcode(value: unknown): string {
  const result = value ? text(value, "الباركود", 100) : `INT-${crypto.randomUUID().replaceAll("-", "").toUpperCase()}`;
  if (!/^[\x20-\x7E]{1,100}$/.test(result)) throw new ApiError(400, "الباركود يجب أن يكون صالحاً لطباعة Code128");
  return result;
}

export function kind(value: unknown): "standard" | "camera_static" | "camera_wireless" | "dvr" {
  if (!["standard", "camera_static", "camera_wireless", "dvr"].includes(value as string)) throw new ApiError(400, "نوع المنتج غير صالح");
  return value as ReturnType<typeof kind>;
}

export function list(value: unknown, max = 500): any[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > max) throw new ApiError(400, "قائمة الأصناف غير صالحة");
  return value;
}
