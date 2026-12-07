import { supabase, DEFAULT_FARM_ID } from "@/lib/supabaseClient";
import { must } from "./_shared";
import type { ExpenseCategoryDef, Vendor } from "@/types/domain";

/* ---------------- VENDORS / DEPOTS ---------------- */
interface VendorRow { id: string; name: string; phone: string | null; address: string | null; notes: string | null }
const vendorFromRow = (r: VendorRow): Vendor => ({ id: r.id, name: r.name, phone: r.phone, address: r.address, notes: r.notes });
const vendorToRow = (v: Partial<Vendor>, farmId: string) => ({
  farm_id: farmId, name: (v.name ?? "").trim(), phone: v.phone || null, address: v.address || null, notes: v.notes || null,
});

export async function listVendors(farmId: string = DEFAULT_FARM_ID): Promise<Vendor[]> {
  const rows = must(await supabase.from("vendors").select("*").eq("farm_id", farmId).order("name"));
  return (rows as VendorRow[]).map(vendorFromRow);
}
export async function createVendor(v: Partial<Vendor>, farmId: string = DEFAULT_FARM_ID): Promise<Vendor> {
  return vendorFromRow(must(await supabase.from("vendors").insert(vendorToRow(v, farmId)).select().single<VendorRow>()));
}
/** Renaming a vendor also rewrites the name copy stored on its expenses,
 * so older screens/exports that read the text column stay correct. */
export async function updateVendor(v: Vendor, farmId: string = DEFAULT_FARM_ID): Promise<Vendor> {
  const saved = vendorFromRow(must(await supabase.from("vendors").update(vendorToRow(v, farmId)).eq("id", v.id).select().single<VendorRow>()));
  must(await supabase.from("expenses").update({ vendor: saved.name }).eq("vendor_id", saved.id).select("id"));
  return saved;
}
export async function deleteVendor(id: string): Promise<void> {
  must(await supabase.from("vendors").delete().eq("id", id));
}

/* ---------------- EXPENSE CATEGORIES ---------------- */
interface CategoryRow { id: string; key: string; name: string; sort_order: number; monthly_budget?: number | null }
const catFromRow = (r: CategoryRow): ExpenseCategoryDef => ({
  id: r.id, key: r.key, name: r.name, sortOrder: r.sort_order,
  monthlyBudget: r.monthly_budget == null ? null : Number(r.monthly_budget),
});

export async function listExpenseCategories(farmId: string = DEFAULT_FARM_ID): Promise<ExpenseCategoryDef[]> {
  const rows = must(await supabase.from("expense_categories").select("*").eq("farm_id", farmId).order("sort_order").order("created_at"));
  return (rows as CategoryRow[]).map(catFromRow);
}
export async function createExpenseCategory(c: { name: string; key: string; sortOrder: number }, farmId: string = DEFAULT_FARM_ID): Promise<ExpenseCategoryDef> {
  return catFromRow(must(await supabase.from("expense_categories")
    .insert({ farm_id: farmId, key: c.key, name: c.name.trim(), sort_order: c.sortOrder }).select().single<CategoryRow>()));
}
export async function updateExpenseCategory(c: ExpenseCategoryDef): Promise<ExpenseCategoryDef> {
  return catFromRow(must(await supabase.from("expense_categories")
    .update({ name: c.name.trim(), sort_order: c.sortOrder }).eq("id", c.id).select().single<CategoryRow>()));
}
/** Sets the monthly budget (riel, or null for none) on one category. */
export async function setCategoryBudget(id: string, monthlyBudget: number | null): Promise<ExpenseCategoryDef> {
  return catFromRow(must(await supabase.from("expense_categories")
    .update({ monthly_budget: monthlyBudget }).eq("id", id).select().single<CategoryRow>()));
}
export async function deleteExpenseCategory(id: string): Promise<void> {
  must(await supabase.from("expense_categories").delete().eq("id", id));
}
