import { createClient } from "@supabase/supabase-js";
import { ErpQuery } from "../erp";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const legacySupabase = createClient(supabaseUrl, supabaseKey);
export const supabase = {
  auth: legacySupabase.auth,
  from: (table: string) => new ErpQuery(table),
};

const PAGE_SIZE = 1000;

// Supabase/PostgREST caps unpaginated selects at 1000 rows, so tables that grow
// past that (e.g. sales_ after a few months of use) silently lose their oldest
// or newest rows depending on ordering. Page through with .range() to get everything.
export async function fetchAllRows<T = any>(
  table: string,
  select: string,
  options?: { orderColumn?: string; ascending?: boolean }
): Promise<T[]> {
  const rows: T[] = [];
  let from = 0;

  while (true) {
    let query = supabase.from(table).select(select).range(from, from + PAGE_SIZE - 1);
    if (options?.orderColumn) {
      query = query.order(options.orderColumn, { ascending: options.ascending ?? true });
    }
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...((data as T[]) || []));
    if (!data || data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return rows;
}
