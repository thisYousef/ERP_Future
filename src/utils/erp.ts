import { legacySupabase } from "./supabase/info";

export async function erp<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data: { session } } = await legacySupabase.auth.getSession();
  if (!session) throw new Error("يرجى تسجيل الدخول");
  const response = await fetch("/api/erp", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({ error: "تعذر الاتصال بالخادم" }));
  if (!response.ok) throw Object.assign(new Error(result.error || "تعذر حفظ العملية"), { status: response.status });
  return result.data;
}

export class ErpQuery<Result = any[]> implements PromiseLike<{ data: Result; error: any }> {
  private body: Record<string, any>;
  constructor(table: string) { this.body = { action: "query", table, operation: "select", filters: [] }; }
  select(columns = "*") { this.body.select = columns; return this; }
  insert(values: any) { this.body.operation = "insert"; this.body.values = values; return this; }
  update(values: any) { this.body.operation = "update"; this.body.values = values; return this; }
  delete() { this.body.operation = "delete"; return this; }
  eq(column: string, value: any) { return this.filter("eq", column, value); }
  neq(column: string, value: any) { return this.filter("neq", column, value); }
  gt(column: string, value: any) { return this.filter("gt", column, value); }
  gte(column: string, value: any) { return this.filter("gte", column, value); }
  lt(column: string, value: any) { return this.filter("lt", column, value); }
  lte(column: string, value: any) { return this.filter("lte", column, value); }
  private filter(op: string, column: string, value: any) { this.body.filters.push({ op, column, value }); return this; }
  order(column: string, options?: { ascending?: boolean }) { this.body.order = { column, ascending: options?.ascending ?? true }; return this; }
  limit(limit: number) { this.body.limit = limit; return this; }
  range(from: number, to: number) { this.body.offset = from; this.body.limit = to - from + 1; return this; }
  single() { this.body.single = "required"; return this as unknown as ErpQuery<any>; }
  maybeSingle() { this.body.single = "optional"; return this as unknown as ErpQuery<any>; }
  then<TResult1 = { data: Result; error: any }, TResult2 = never>(
    onfulfilled?: ((value: { data: Result; error: any }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return erp<any[]>(this.body).then((rows) => {
      if (this.body.single === "required" && rows.length !== 1) throw new Error("السجل غير موجود أو غير فريد");
      if (this.body.single === "optional" && rows.length > 1) throw new Error("السجل غير فريد");
      return { data: (this.body.single ? rows[0] || null : rows) as Result, error: null };
    }).catch((error) => ({ data: null as Result, error })).then(onfulfilled, onrejected);
  }
}

export const kindLabels: Record<string, string> = {
  standard: "منتج عادي", camera_static: "كاميرا ثابتة", camera_wireless: "كاميرا لاسلكية", dvr: "DVR / NVR",
};
export const statusLabels: Record<string, string> = { in_stock: "في المخزون", sold: "مباع", returned: "مرتجع قيد الفحص" };
export const parseSerials = (value: string) => value.split(/[\n,]+/).map((part) => part.trim().toUpperCase()).filter(Boolean);

export function printDocument(title: string, content: HTMLElement | SVGElement) {
  const popup = window.open("", "_blank");
  if (!popup) throw new Error("اسمح بالنوافذ المنبثقة للطباعة");
  popup.document.title = title;
  popup.document.documentElement.dir = "rtl";
  const style = popup.document.createElement("style");
  style.textContent = "body{font-family:Tahoma,sans-serif;padding:24px;color:#172033}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:10px;text-align:right}svg{max-width:100%;height:auto}button{display:none}h1{font-size:22px}";
  popup.document.head.append(style);
  popup.document.body.append(content.cloneNode(true));
  popup.document.close();
  popup.focus();
  popup.print();
}
