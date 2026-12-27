import { NONE } from "@/lib/empty";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Pencil, Trash2, Store, Package, Truck, User, QrCode } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLocations, useCreateLocation, useUpdateLocation, useDeleteLocation, useCustomers, useCreateCustomer, useUpdateCustomer, useDeleteCustomer, useSales, useCreateSale, useUpdateSale, useDeleteSale } from "@/hooks/useSales";
import { useEvents } from "@/hooks/useYield";
import { can } from "@/lib/permissions";
import { SALE_TYPES } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { fmtCurrency } from "@/lib/currency";
import { C } from "@/lib/tokens";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { SkeletonList } from "@/components/ui/Skeleton";
import { RowMenu } from "@/components/ui/RowMenu";
import { SortMenu, type SortValue } from "@/components/ui/SortMenu";
import { LocationForm } from "@/components/sales/LocationForm";
import { CustomerForm } from "@/components/sales/CustomerForm";
import { SaleForm } from "@/components/sales/SaleForm";
import { CustomerDebts } from "@/components/sales/CustomerDebts";
import { customerDebts, saleBalance } from "@/lib/debt";
import type { Customer, FarmSettings, Role, Sale, SaleLocation } from "@/types/domain";
import { useConfirm } from "@/components/ui/ConfirmDialog";

type SortKey = "recent" | "amount";
const SORT_OPTIONS: { key: SortKey; label: string; defaultDir?: "asc" | "desc" }[] = [{ key: "recent", label: "កាលបរិច្ឆេទ", defaultDir: "desc" }, { key: "amount", label: "ចំនួនទឹកប្រាក់", defaultDir: "desc" }];

export function SalesPage({ role, farm }: { role: Role; farm: FarmSettings }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { profile } = useAuth();
  const enabled = !!profile?.farmId;
  const [params] = useSearchParams();
  const [sub, setSub] = useState<"locations" | "customers" | "revenue" | "debts">(params.get("tab") === "debts" ? "debts" : "locations");

  const locationsQ = useLocations(enabled);
  const customersQ = useCustomers(enabled);
  const salesQ = useSales(enabled);
  const eventsQ = useEvents(enabled);

  const createLoc = useCreateLocation(); const updateLoc = useUpdateLocation(); const deleteLoc = useDeleteLocation();
  const createCust = useCreateCustomer(); const updateCust = useUpdateCustomer(); const deleteCust = useDeleteCustomer();
  const createSale = useCreateSale(); const updateSale = useUpdateSale(); const deleteSale = useDeleteSale();

  const [locModal, setLocModal] = useState<{ mode: "add" | "edit"; loc?: SaleLocation } | null>(null);
  const [custModal, setCustModal] = useState<{ mode: "add" | "edit"; cust?: Customer } | null>(null);
  const [saleModal, setSaleModal] = useState<{ mode: "add" | "edit"; sale?: Sale } | null>(null);
  const [sort, setSort] = useState<SortValue<SortKey>>({ key: "recent", dir: "desc" });

  const locations = locationsQ.data ?? NONE;
  const customers = customersQ.data ?? NONE;
  const sales = salesQ.data ?? NONE;
  const events = eventsQ.data ?? NONE;
  const totalRevenue = sales.reduce((s, r) => s + r.totalRevenueKhr, 0);
  const debtors = useMemo(() => customerDebts(sales, customers), [sales, customers]);
  const debtorsOverdue = debtors.some((g) => g.state === "overdue");

  const sortedSales = useMemo(() => {
    const list = [...sales];
    const dirMul = sort.dir === "asc" ? 1 : -1;
    if (sort.key === "recent") list.sort((a, b) => (new Date(a.date).getTime() - new Date(b.date).getTime()) * dirMul);
    else list.sort((a, b) => (a.totalRevenueKhr - b.totalRevenueKhr) * dirMul);
    return list;
  }, [sales, sort]);

  return (
    <div className="pt-1 pb-4">
      {can(role, "viewReports") && (
        <button onClick={() => navigate("/batches")} className="w-full tablet:w-auto tablet:px-6 flex items-center justify-center gap-2 rounded-2xl min-h-11 mb-3 text-xs font-semibold" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.green }}>
          <QrCode size={15} /> តាមដានប្រភពដើម (បាច់ប្រមូលផល)
        </button>
      )}
      <div className="flex rounded-xl p-1 mb-3" style={{ background: C.bgAlt }}>
        <button onClick={() => setSub("locations")} className="flex-1 rounded-lg min-h-11 text-[0.6875rem] font-semibold" style={{ background: sub === "locations" ? C.card : "transparent", color: sub === "locations" ? C.green : C.inkSoft }}>ទីតាំង</button>
        <button onClick={() => setSub("customers")} className="flex-1 rounded-lg min-h-11 text-[0.6875rem] font-semibold" style={{ background: sub === "customers" ? C.card : "transparent", color: sub === "customers" ? C.green : C.inkSoft }}>អតិថិជន</button>
        <button onClick={() => setSub("revenue")} className="flex-1 rounded-lg min-h-11 text-[0.6875rem] font-semibold" style={{ background: sub === "revenue" ? C.card : "transparent", color: sub === "revenue" ? C.green : C.inkSoft }}>ចំណូល</button>
        <button onClick={() => setSub("debts")} className="flex-1 rounded-lg min-h-11 text-[0.6875rem] font-semibold" style={{ background: sub === "debts" ? C.card : "transparent", color: sub === "debts" ? C.red : debtorsOverdue ? C.red : C.inkSoft }}>ជំពាក់{debtors.length ? ` (${debtors.length})` : ""}</button>
      </div>

      {sub === "locations" && (
        <>
          <div className="flex justify-end mb-3">{can(role, "addLocation") && <button onClick={() => setLocModal({ mode: "add" })} className="flex items-center gap-1 rounded-full px-4 min-h-11 text-xs font-semibold" style={{ background: "var(--grad-primary)", color: "#fff" }}><Plus size={13} /> ទីតាំងថ្មី</button>}</div>
          {locationsQ.isPending ? (
            <SkeletonList count={3} avatar={false} />
          ) : locations.length === 0 ? (
            <EmptyState icon={Store} title="មិនទាន់មានទីតាំងលក់" hint="បន្ថែមទីតាំងលក់ (ផ្សារ, ហាង ។ល។)" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {locations.map((l) => {
                const delivered = events.filter((e) => e.type === "harvested" && e.destination === l.id);
                const qty = delivered.reduce((s, e) => s + e.quantity, 0);
                const wt = delivered.reduce((s, e) => s + (e.weightKg || 0), 0);
                return (
                  <div key={l.id} className="rounded-2xl p-3" style={{ background: C.card, border: `1px solid ${C.line}` }}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2"><Store size={15} color={C.greenMid} /><div className="text-sm font-semibold" style={{ color: C.ink }}>{l.name}</div></div>
                      <RowMenu title={l.name} actions={[can(role, "editLocation") && { label: "កែសម្រួល", icon: Pencil, onClick: () => setLocModal({ mode: "edit", loc: l }) }, can(role, "deleteLocation") && { label: "លុប", icon: Trash2, danger: true, onClick: async () => { if (await confirm({ title: "លុបទីតាំងលក់?", message: `លុប "${l.name}" ចេញពីប្រព័ន្ធ?`, confirmLabel: "លុប", danger: true })) deleteLoc.mutate(l.id); } }]} />
                    </div>
                    {l.area && <div className="text-[0.6875rem] mb-1.5" style={{ color: C.inkSoft }}>{l.area}</div>}
                    <div className="flex items-center gap-1.5 text-[0.6875rem]" style={{ color: C.inkSoft }}><Truck size={12} /> បានទទួល៖ {qty} ផ្លែ · {wt.toFixed(0)} kg</div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {sub === "customers" && (
        <>
          <div className="flex justify-end mb-3">{can(role, "addCustomer") && <button onClick={() => setCustModal({ mode: "add" })} className="flex items-center gap-1 rounded-full px-4 min-h-11 text-xs font-semibold" style={{ background: "var(--grad-primary)", color: "#fff" }}><Plus size={13} /> អតិថិជនថ្មី</button>}</div>
          {customersQ.isPending ? (
            <SkeletonList count={3} avatar={false} />
          ) : customers.length === 0 ? (
            <EmptyState icon={User} title="មិនទាន់មានអតិថិជន" hint="កត់ត្រាអតិថិជនលក់រាយ និងលក់ដុំ ដើម្បីជាទិន្នន័យសម្រាប់ឆ្នាំក្រោយៗ" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {customers.map((cu) => {
                const purchases = sales.filter((s) => s.customerId === cu.id);
                const totalQty = purchases.reduce((s, p) => s + p.quantity, 0);
                const totalSpent = purchases.reduce((s, p) => s + p.totalRevenueKhr, 0);
                return (
                  <div key={cu.id} className="rounded-2xl p-3" style={{ background: C.card, border: `1px solid ${C.line}` }}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <User size={15} color={C.greenMid} />
                        <div className="text-sm font-semibold" style={{ color: C.ink }}>{cu.name}</div>
                        <Badge label={SALE_TYPES.find((t) => t.key === cu.type)?.label} color={cu.type === "wholesale" ? C.blue : C.goldDeep} />
                      </div>
                      <RowMenu title={cu.name} actions={[can(role, "editCustomer") && { label: "កែសម្រួល", icon: Pencil, onClick: () => setCustModal({ mode: "edit", cust: cu }) }, can(role, "deleteCustomer") && { label: "លុប", icon: Trash2, danger: true, onClick: async () => { if (await confirm({ title: "លុបអតិថិជន?", message: `លុប "${cu.name}" ចេញពីប្រព័ន្ធ? ប្រវត្តិការទិញនឹងលែងភ្ជាប់នឹងឈ្មោះនេះទៀត។`, confirmLabel: "លុប", danger: true })) deleteCust.mutate(cu.id); } }]} />
                    </div>
                    {(cu.phone || cu.address) && <div className="text-[0.6875rem] mb-1.5" style={{ color: C.inkSoft }}>{cu.phone}{cu.phone && cu.address ? " · " : ""}{cu.address}</div>}
                    <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>បានទិញ៖ {totalQty} ផ្លែ ក្នុង {purchases.length} ដង · សរុប <b style={{ color: C.greenMid }}>{fmtCurrency(totalSpent, "KHR")}</b></div>
                    {cu.notes && <div className="text-[0.6875rem] mt-1" style={{ color: C.ink }}>{cu.notes}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {sub === "debts" && (
        salesQ.isPending ? <SkeletonList count={3} avatar={false} /> : (
          <CustomerDebts sales={sales} customers={customers} canEdit={can(role, "editSale")} onSave={(s) => updateSale.mutateAsync(s)} />
        )
      )}

      {sub === "revenue" && (
        <div className="rounded-2xl px-3 py-2 mb-3 text-[0.6875rem]" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.inkSoft }}>
          ចំណូលសរុប <b style={{ color: C.greenMid }}>{fmtCurrency(totalRevenue, "KHR")}</b>
        </div>
      )}
      {sub === "revenue" && (
        <>
          <div className="flex items-stretch justify-end gap-2 mb-3">
            {can(role, "addSale") && <button onClick={() => setSaleModal({ mode: "add" })} className="flex-1 flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold lg:flex-none lg:px-10" style={{ background: "var(--grad-primary)", color: "#fff", boxShadow: "var(--shadow-float)" }}><Plus size={18} strokeWidth={2.5} /> ការលក់ថ្មី</button>}
            <SortMenu value={sort} options={SORT_OPTIONS} onChange={setSort} />
          </div>
          {salesQ.isPending ? (
            <SkeletonList count={4} avatar={false} />
          ) : sortedSales.length === 0 ? (
            <EmptyState icon={Package} title="មិនទាន់មានកំណត់ត្រាលក់" hint="កត់ត្រាការលក់ដើម្បីតាមដានចំណូល" />
          ) : (
            <div className="grid gap-2 tablet:grid-cols-2 tablet:gap-3">
              {sortedSales.map((s) => {
                const loc = locations.find((l) => l.id === s.locationId);
                const cust = customers.find((c) => c.id === s.customerId);
                return (
                  <div key={s.id} className="rounded-2xl p-3" style={{ background: C.card, border: `1px solid ${C.line}` }}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="text-xs font-semibold" style={{ color: C.ink }}>{cust ? cust.name : (loc ? loc.name : "—")} <Badge label={SALE_TYPES.find((t) => t.key === s.saleType)?.label} color={s.saleType === "wholesale" ? C.blue : C.goldDeep} /></div>
                      <RowMenu title={`ការលក់ ${fmtDate(s.date)}`} actions={[can(role, "editSale") && { label: "កែសម្រួល", icon: Pencil, onClick: () => setSaleModal({ mode: "edit", sale: s }) }, can(role, "deleteSale") && { label: "លុប", icon: Trash2, danger: true, onClick: async () => { if (await confirm({ title: "លុបកំណត់ត្រាលក់?", message: "លុបការលក់នេះចេញពីប្រព័ន្ធ? ចំណូលនឹងត្រូវកាត់ចេញពីរបាយការណ៍។", confirmLabel: "លុប", danger: true })) deleteSale.mutate(s.id); } }]} />
                    </div>
                    <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{fmtDate(s.date)}{loc && cust ? ` · ${loc.name}` : ""} · {s.quantity} ផ្លែ · {s.weightKg || 0}kg · {fmtCurrency(s.unitPrice, s.currency)}/kg</div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="text-sm font-bold" style={{ color: C.greenMid }}>{fmtCurrency(s.totalRevenue, s.currency)}</div>
                      {saleBalance(s) > 0 && <Badge label={`ជំពាក់ ${fmtCurrency(saleBalance(s), s.currency)}`} color={C.owed} />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {locModal && (
        <LocationForm initial={locModal.loc} onClose={() => setLocModal(null)} onSubmit={async (l) => { if (locModal.mode === "add") await createLoc.mutateAsync(l); else await updateLoc.mutateAsync(l as SaleLocation); }} />
      )}
      {custModal && (
        <CustomerForm initial={custModal.cust} onClose={() => setCustModal(null)} onSubmit={async (c) => { if (custModal.mode === "add") await createCust.mutateAsync(c); else await updateCust.mutateAsync(c as Customer); }} />
      )}
      {saleModal && (
        <SaleForm
          initial={saleModal.sale}
          locations={locations}
          customers={customers}
          exchangeRate={farm.exchangeRate}
          onAddCustomer={async (c) => createCust.mutateAsync(c)}
          onClose={() => setSaleModal(null)}
          onSubmit={async (s) => { if (saleModal.mode === "add") await createSale.mutateAsync(s); else await updateSale.mutateAsync(s as Sale); }}
        />
      )}
    </div>
  );
}
