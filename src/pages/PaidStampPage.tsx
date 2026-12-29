import { BackButton } from "@/components/ui/BackButton";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ImagePlus, Share2, Download, X, Stamp, ImageDown, CloudCheck, CloudUpload } from "lucide-react";
import { zipSync } from "fflate";
import { useAuth } from "@/contexts/AuthContext";
import { useFarmSettings } from "@/hooks/useFarmSettings";
import { useExpenses } from "@/hooks/useExpenses";
import { useVendors } from "@/hooks/useVendors";
import { useCreatePaidStamp } from "@/hooks/usePaidStamps";
import { PaidStampHistory } from "@/components/expenses/PaidStampHistory";
import { fmtDate, uuid } from "@/lib/format";
import { saveFile } from "@/lib/saveFile";
import { todayISO } from "@/lib/format";
import { fmtCurrency } from "@/lib/currency";
import { photosOf, receiptsOf } from "@/lib/receipts";
import type { Expense, Receipt } from "@/types/domain";
import { errorMessage } from "@/lib/errors";
import { C, T, tint } from "@/lib/tokens";
import { inputCls, inputStyle } from "@/components/ui/primitives";
import {
  ensureStampFont, fileToImage, loadStampLogo, stampPhoto, khmerDigits, stampDateLabel,
  DEFAULT_STAMP_POS, STAMP_POSITIONS, type StampPos, type StampStyle,
} from "@/lib/paidStamp";

const MAX_PHOTOS = 30;

interface Item {
  id: number;
  img: HTMLImageElement;
  pos: StampPos;
  blob?: Blob;
  url?: string;
  /** style + position the current blob was made with */
  key?: string;
  /** the expense this receipt was attached to, and which page of it */
  expense?: Expense;
  page?: Page;
}

/** One receipt photo of an expense: page `n` of `of`. */
interface Page { e: Expense; r: Receipt; n: number; of: number }

/** The receipt as a picture a canvas may read. The extra query keeps it
 * apart from copies the phone cached for display only. */
async function loadReceipt(url: string): Promise<HTMLImageElement> {
  const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}stamp=1`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return fileToImage(await res.blob());
}

/**
 * Stand-alone tool: pick receipt photos, they're resized and stamped
 * "ទូទាត់រួច / PAID" with the farm logo, then shared (Telegram…) or
 * saved. Stamping runs on the phone; whenever the stamped photos are sent
 * or saved they are also kept in the app (with the depot), so a depot
 * asking to be paid twice can be checked in the History tab.
 *
 * Opened with ?expenses=id,id (after settling, or from one expense) it
 * takes the receipts already attached to those expenses.
 */
export function PaidStampPage() {
  // A fresh start for every set of expenses.
  const [params] = useSearchParams();
  return <StampTool key={params.get("expenses") ?? ""} />;
}

function StampTool() {
  const { profile } = useAuth();
  const farmQ = useFarmSettings(!!profile?.farmId);
  const farm = farmQ.data;

  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "history" ? "history" : "new";
  const setTab = (t: "new" | "history") => setParams({ ...(t === "history" ? { tab: "history" } : {}), ...(params.get("expenses") ? { expenses: params.get("expenses")! } : {}) }, { replace: true });
  const canDelete = profile?.role === "owner";

  const wanted = params.get("expenses");
  const expensesQ = useExpenses(!!wanted);

  const vendorsQ = useVendors(true);
  const vendors = vendorsQ.data ?? [];
  const [vendorId, setVendorId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [note, setNote] = useState("");
  const createStamp = useCreatePaidStamp();
  // What was last kept in the app, so sending again doesn't save twice.
  const [savedSig, setSavedSig] = useState("");
  const [saveState, setSaveState] = useState<"" | "saving" | "saved" | "queued" | "error">("");

  const [date, setDate] = useState(todayISO());
  const [allPos, setAllPos] = useState<StampPos>(DEFAULT_STAMP_POS);
  const [items, setItems] = useState<Item[]>([]);
  const [logo, setLogo] = useState<HTMLImageElement | null | undefined>(undefined);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; }, [items]);

  // Logo + font, once the farm settings are known.
  useEffect(() => {
    if (farmQ.isPending && profile?.farmId) return;
    let alive = true;
    Promise.all([loadStampLogo(farm?.logo), ensureStampFont()]).then(([l]) => { if (alive) setLogo(l); });
    return () => { alive = false; };
  }, [farm?.logo, farmQ.isPending, profile?.farmId]);

  // Bring in the receipts of the expenses this page was opened for.
  const [source, setSource] = useState<{ total: number; vendor: string | null; skipped: { e: Expense; why: string; retry?: boolean }[]; rest: string[] } | null>(null);
  const [loadRound, setLoadRound] = useState(0);
  const expensesRef = useRef<Expense[] | undefined>(undefined);
  useEffect(() => { expensesRef.current = expensesQ.data; }, [expensesQ.data]);
  const expensesReady = !!expensesQ.data;
  useEffect(() => {
    if (!wanted || !expensesReady) return;
    let alive = true;
    (async () => {
      const byId = new Map((expensesRef.current ?? []).map((e) => [e.id, e]));
      const list = wanted.split(",").flatMap((id) => byId.get(id) ?? []).sort((a, b) => a.date.localeCompare(b.date));
      const usable = list.filter((e) => photosOf(e).length > 0);
      // Whole expenses only, so the pages of one invoice stay together.
      let count = 0;
      const batch = usable.filter((e) => (count += photosOf(e).length) <= MAX_PHOTOS);
      const pages: Page[] = batch.flatMap((e) => photosOf(e).map((r, i, all) => ({ e, r, n: i + 1, of: all.length })));
      const skipped: { e: Expense; why: string; retry?: boolean }[] = list.flatMap((e) => {
        const all = receiptsOf(e).length, pdfs = all - photosOf(e).length;
        if (!all) return [{ e, why: "គ្មានរូប" }];
        return pdfs ? [{ e, why: pdfs < all ? `${pdfs} សន្លឹកជា PDF` : "ជា PDF" }] : [];
      });
      const first = list[0];
      if (loadRound === 0) {
        if (first?.vendorId) setVendorId(first.vendorId);
        if (first?.paidDate) setDate(first.paidDate);
        setInvoiceNo([...new Set(batch.map((e) => e.invoiceNo?.trim()).filter(Boolean))].join(", "));
      }
      // Already on the page (a retry only fetches what is missing).
      const have = new Set(itemsRef.current.map((x) => x.page?.r.url));
      const todo = pages.filter((p) => !have.has(p.r.url));
      let done = 0;
      if (todo.length) setBusy(`កំពុងទាញរូប 0/${todo.length}...`);
      const imgs = new Map<string, HTMLImageElement>();
      const queue = [...todo];
      await Promise.all(Array.from({ length: 4 }, async () => {
        for (let p = queue.shift(); p && alive; p = queue.shift()) {
          try { imgs.set(p.r.url, await loadReceipt(p.r.url)); }
          catch { skipped.push({ e: p.e, why: p.of > 1 ? `ទាញសន្លឹក ${p.n} មិនបាន` : "ទាញរូបមិនបាន", retry: true }); }
          if (alive) setBusy(`កំពុងទាញរូប ${++done}/${todo.length}...`);
        }
      }));
      if (!alive) return;
      const added = todo.flatMap((p) => { const img = imgs.get(p.r.url); return img ? [{ id: nextId.current++, img, pos: DEFAULT_STAMP_POS, expense: p.e, page: p }] : []; });
      setItems((l) => [...l, ...added]);
      setSource({ total: list.length, vendor: first?.vendor ?? null, skipped, rest: usable.slice(batch.length).map((e) => e.id) });
      setBusy("");
    })();
    return () => { alive = false; };
  }, [wanted, expensesReady, loadRound]);

  const style: StampStyle | null = logo === undefined ? null : { date, farmName: farm?.farmName ?? "", logo };

  // Stamp every item whose result is missing or out of date. One at a
  // time, so a phone with 20 big photos doesn't run out of memory.
  const styleKey = style ? `${date}|${style.farmName}|${logo ? 1 : 0}` : "";
  const keyOf = (it: Item) => `${styleKey}|${it.pos}`;
  const stale = items.filter((it) => it.key !== keyOf(it));
  const staleKey = stale.map((it) => `${it.id}:${keyOf(it)}`).join(",");
  useEffect(() => {
    if (!style || !staleKey) return;
    let alive = true;
    (async () => {
      for (const it of itemsRef.current) {
        const want = `${styleKey}|${it.pos}`;
        if (it.key === want) continue;
        const blob = await stampPhoto(it.img, style, it.pos, { seed: it.id });
        if (!alive) return;
        const url = URL.createObjectURL(blob);
        setItems((list) => list.map((x) => {
          if (x.id !== it.id || x.pos !== it.pos) { return x; }
          if (x.url) URL.revokeObjectURL(x.url);
          return { ...x, blob, url, key: want };
        }));
      }
    })().catch((e) => setError(errorMessage(e)));
    return () => { alive = false; };
    // style is derived from styleKey's parts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleKey, staleKey]);

  // Free the preview URLs when leaving.
  useEffect(() => () => { itemsRef.current.forEach((i) => i.url && URL.revokeObjectURL(i.url)); }, []);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError("");
    setSaveHint(false);
    const room = MAX_PHOTOS - items.length;
    const picked = Array.from(files).filter((f) => f.type.startsWith("image/")).slice(0, room);
    if (files.length > room) setError(`អាចដាក់បានច្រើនបំផុត ${MAX_PHOTOS} រូបក្នុងមួយលើក`);
    setBusy("កំពុងអានរូប...");
    try {
      const added: Item[] = [];
      for (const f of picked) added.push({ id: nextId.current++, img: await fileToImage(f), pos: allPos });
      setItems((list) => [...list, ...added]);
    } catch (e) {
      setError("មានរូបខ្លះអានមិនបាន — " + errorMessage(e));
    } finally { setBusy(""); }
  };

  const setPos = (id: number, pos: StampPos) =>
    setItems((list) => list.map((x) => (x.id === id ? { ...x, pos } : x)));
  const setPosAll = (pos: StampPos) => {
    setAllPos(pos);
    setItems((list) => list.map((x) => (({ ...x, pos }))));
  };
  const remove = (id: number) => setItems((list) => {
    const gone = list.find((x) => x.id === id);
    if (gone?.url) URL.revokeObjectURL(gone.url);
    return list.filter((x) => x.id !== id);
  });

  const ready = items.length > 0 && stale.length === 0;
  const fileName = (i: number) => `paid-${date}-${String(i + 1).padStart(2, "0")}.jpg`;
  const files = () => items.map((it, i) => new File([it.blob!], fileName(i), { type: "image/jpeg" }));
  const canShare = typeof navigator !== "undefined" && !!navigator.canShare && ready && navigator.canShare({ files: files().slice(0, 1) });

  // Keep this batch in the app. Started without awaiting, so the share
  // sheet still opens straight from the tap (iPhone requires that).
  const sig = `${items.map((i) => i.key + "#" + i.id).join(",")}|${vendorId}|${invoiceNo.trim()}|${note.trim()}`;
  const needVendor = () => {
    // Expenses without a depot can still be stamped and kept.
    if (vendorId || wanted) return false;
    setError("សូមជ្រើសដេប៉ូជាមុនសិន ដើម្បីរក្សាទុកក្នុងប្រព័ន្ធ");
    document.getElementById("stamp-vendor")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return true;
  };
  const keepInApp = () => {
    if (!profile?.farmId || sig === savedSig) return;
    const thisSig = sig;
    setSaveState("saving");
    createStamp.mutateAsync({
      id: uuid(), farmId: profile.farmId, stampDate: date,
      vendorId, vendorName: vendors.find((v) => v.id === vendorId)?.name ?? source?.vendor ?? null,
      expenseIds: items.map((it) => it.expense?.id ?? null),
      invoiceNo, note, files: items.map((it) => it.blob!),
    }).then(({ queued }) => { setSavedSig(thisSig); setSaveState(queued ? "queued" : "saved"); })
      .catch((e) => { setSaveState("error"); setError("រក្សាទុកក្នុងប្រព័ន្ធមិនបាន — " + errorMessage(e)); });
  };

  const share = async () => {
    setError("");
    if (needVendor()) return;
    keepInApp();
    try {
      await navigator.share({ files: files(), title: "វិក្កយបត្រទូទាត់រួច" });
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setError("ចែករំលែកមិនបាន — សូមប្រើប៊ូតុងទាញយកជំនួស");
    }
  };

  const download = async () => {
    setError("");
    if (needVendor()) return;
    keepInApp();
    if (items.length === 1) { await saveFile(items[0].blob!, fileName(0)); return; }
    setBusy("កំពុងរៀបចំ ZIP...");
    try {
      const entries: Record<string, Uint8Array> = {};
      for (const [i, it] of items.entries()) entries[fileName(i)] = new Uint8Array(await it.blob!.arrayBuffer());
      const zip = zipSync(entries, { level: 0 }); // JPEGs don't compress further
      await saveFile(new Blob([zip as Uint8Array<ArrayBuffer>], { type: "application/zip" }), `paid-${date}.zip`);
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(""); }
  };

  // Save to the phone's photos. iPhone: a web page can't write to Photos
  // itself, so open the share sheet, which has "Save Images". Android and
  // computers: download each picture as its own JPG (shows up in Gallery).
  const isIOS = typeof navigator !== "undefined" &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  const [saveHint, setSaveHint] = useState(false);
  const save = async () => {
    setError("");
    if (needVendor()) return;
    keepInApp();
    if (isIOS && canShare) {
      setSaveHint(true);
      try { await navigator.share({ files: files() }); }
      catch (e) { if ((e as Error)?.name !== "AbortError") setError("រក្សាទុកមិនបាន — សូមប្រើប៊ូតុងទាញយកជំនួស"); }
      return;
    }
    setBusy("កំពុងរក្សាទុក...");
    try {
      for (const [i, it] of items.entries()) {
        await saveFile(it.blob!, fileName(i));
        await new Promise((r) => setTimeout(r, 400)); // browsers drop downloads fired all at once
      }
      setSaveHint(true);
    } finally { setBusy(""); }
  };

  const totalKb = Math.round(items.reduce((a, i) => a + (i.blob?.size ?? 0), 0) / 1024);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: C.bg }}>
      <div className={`max-w-2xl mx-auto px-4 pt-4 pb-40 ${tab === "new" && items.length > 2 ? "tablet:max-w-5xl" : ""}`}>
        <BackButton />
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: tint(T.red, 12) }}><Stamp size={18} color={T.red} /></div>
          <div>
            <div className="text-base font-bold" style={{ color: C.green }}>បោះត្រា «ទូទាត់រួច»</div>
            <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>ជ្រើសរូបវិក្កយបត្រ → បោះត្រា → ផ្ញើតាម Telegram ឬរក្សាទុក</div>
          </div>
        </div>

        <div className="flex rounded-xl p-1 mb-3" style={{ background: C.bgAlt }}>
          {([["new", "បោះត្រាថ្មី"], ["history", "ប្រវត្តិ (បានរក្សាទុក)"]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setTab(k)} className="flex-1 rounded-lg min-h-11 text-xs font-semibold"
              style={{ background: tab === k ? C.card : "transparent", color: tab === k ? C.green : C.inkSoft }}>{label}</button>
          ))}
        </div>

        {tab === "history" ? (
          <PaidStampHistory canDelete={canDelete} initialVendor={params.get("vendor") ?? ""} initialStamp={params.get("stamp") ?? undefined} initialPhoto={Number(params.get("photo")) || 0} />
        ) : (<>
        {wanted && (
          <div className="rounded-2xl p-3 mb-3 text-xs" style={{ background: tint(C.paid, 10), border: `1px solid ${tint(C.paid, 25)}`, color: C.ink }}>
            {expensesQ.isError ? <>ទាញចំណាយមិនបាន — {errorMessage(expensesQ.error)}</> : !source ? (busy || "កំពុងទាញរូបពីចំណាយ...") : (
              <>
                <b>{vendors.find((v) => v.id === vendorId)?.name ?? source.vendor ?? "ចំណាយ"}</b> · បង់ថ្ងៃ {stampDateLabel(date)} · {khmerDigits(String(source.total))} ចំណាយ · {khmerDigits(String(items.length))} រូប
                <div className="mt-0.5" style={{ color: C.inkSoft }}>សូមមើលថាត្រាមិនបាំងលេខ ឬចំនួនលុយ។ បើបាំង ចុចព្រួញក្រោមរូបនោះ។</div>
              </>
            )}
          </div>
        )}
        {source && source.skipped.length > 0 && (
          <div className="rounded-2xl p-3 mb-3 text-[0.6875rem]" style={{ background: tint(C.goldDeep, 10), border: `1px solid ${tint(C.goldDeep, 30)}`, color: C.ink }}>
            <b>មិនបានបោះត្រា៖</b>
            {source.skipped.map(({ e, why }) => <div key={e.id + why} className="mt-1">{fmtDate(e.date)} · {fmtCurrency(e.amount, e.currency)}{e.invoiceNo ? ` · #${e.invoiceNo}` : ""} — {why}</div>)}
            {source.skipped.some((s) => s.retry) && <button onClick={() => setLoadRound((n) => n + 1)} disabled={!!busy} className="mt-2 min-h-11 px-4 rounded-xl font-semibold" style={{ background: C.card, color: C.ink }}>ទាញម្តងទៀត</button>}
          </div>
        )}
        {source && source.rest.length > 0 && (
          <div className="rounded-2xl p-3 mb-3 text-[0.6875rem]" style={{ background: C.bgAlt, color: C.ink }}>
            នៅសល់ {khmerDigits(String(source.rest.length))} ចំណាយទៀត (ម្តងបាន {khmerDigits(String(MAX_PHOTOS))} រូប)។ ផ្ញើរូបខាងក្រោមជាមុនសិន។
            <button onClick={() => setParams({ expenses: source.rest.join(",") }, { replace: true })} disabled={!saveState || saveState === "error" || saveState === "saving"} className="mt-2 w-full min-h-11 rounded-xl font-semibold disabled:opacity-50" style={{ background: C.card, color: C.ink }}>បន្តទៅរូបដែលនៅសល់</button>
          </div>
        )}

        <details open={!wanted} className="rounded-2xl p-3 mb-3" style={{ background: C.card, border: `1px solid ${C.line}` }}>
          <summary className={wanted ? "text-xs font-semibold cursor-pointer" : "hidden"} style={{ color: C.greenMid }}>កែដេប៉ូ លេខវិក្កយបត្រ ថ្ងៃ ឬទីតាំងត្រាទាំងអស់</summary>
          <div className={wanted ? "space-y-3 mt-3" : "space-y-3"}>
          <label className="block" id="stamp-vendor">
            <span className="text-[0.6875rem] font-semibold" style={{ color: C.ink }}>ដេប៉ូ / អ្នកលក់ <span style={{ color: C.red }}>*</span></span>
            <select value={vendorId} onChange={(e) => { setVendorId(e.target.value); setError(""); }} className={inputCls + " mt-1"}
              style={{ ...inputStyle, ...(error && !vendorId ? { borderColor: C.red } : {}) }}>
              <option value="">— ជ្រើសដេប៉ូ —</option>
              {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </label>
          <div className="flex gap-2">
            <label className="block flex-1">
              <span className="text-[0.6875rem] font-semibold" style={{ color: C.ink }}>លេខវិក្កយបត្រ <span className="font-normal" style={{ color: C.inkSoft }}>(ស្រេចចិត្ត)</span></span>
              <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="ឧ. INV-00123" className={inputCls + " mt-1"} style={inputStyle} />
            </label>
            <label className="block flex-1">
              <span className="text-[0.6875rem] font-semibold" style={{ color: C.ink }}>កំណត់ចំណាំ <span className="font-normal" style={{ color: C.inkSoft }}>(ស្រេចចិត្ត)</span></span>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ឧ. ជី ខែ១២" className={inputCls + " mt-1"} style={inputStyle} />
            </label>
          </div>
          <label className="block">
            <span className="text-[0.6875rem] font-semibold" style={{ color: C.ink }}>កាលបរិច្ឆេទលើត្រា</span>
            <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className={inputCls + " mt-1"} style={inputStyle} />
          </label>
          <div>
            <div className="text-[0.6875rem] font-semibold mb-1" style={{ color: C.ink }}>ទីតាំងត្រា (រូបទាំងអស់)</div>
            <div className="flex gap-1.5">
              {STAMP_POSITIONS.map((p) => (
                <button key={p.key} onClick={() => setPosAll(p.key)} className="flex-1 rounded-lg min-h-11 text-sm font-bold"
                  style={{ background: allPos === p.key ? "#C62828" : C.bgAlt, color: allPos === p.key ? "#fff" : C.inkSoft }}>{p.label}</button>
              ))}
            </div>
          </div>
          </div>
        </details>

        <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        {items.length < MAX_PHOTOS && (!wanted || source) && (
          <button onClick={() => inputRef.current?.click()} disabled={!!busy || !style}
            className={`w-full flex items-center justify-center gap-2 rounded-2xl ${wanted ? "py-2.5" : "py-4"} mb-3 text-sm font-bold disabled:opacity-60`}
            style={{ background: C.card, border: `2px dashed ${C.line}`, color: C.green }}>
            <ImagePlus size={18} /> {items.length ? "បន្ថែមរូប" : `ជ្រើសរូបវិក្កយបត្រ (ដល់ ${khmerDigits(String(MAX_PHOTOS))} រូប)`}
          </button>
        )}

        {error && <div className="rounded-xl px-3 py-2 text-[0.6875rem] mb-3" style={{ background: tint(C.red, 10), color: C.red }}>{error}</div>}

        <div className="grid grid-cols-2 tablet:max-lg:grid-cols-3 lg:grid-cols-4 gap-3">
          {items.map((it, i) => (
            <div key={it.id} className="rounded-xl overflow-hidden" style={{ background: C.card, border: `1px solid ${C.line}` }}>
              <div className="relative aspect-[3/4] flex items-center justify-center" style={{ background: C.bgAlt }}>
                {it.url
                  ? <img src={it.url} alt={`វិក្កយបត្រ ${i + 1}`} className="w-full h-full object-contain" />
                  : <span className="text-[0.6875rem]" style={{ color: C.inkSoft }}>កំពុងបោះត្រា...</span>}
                {it.url && it.key !== keyOf(it) && <span className="absolute inset-0 flex items-center justify-center text-[0.6875rem] font-semibold" style={{ background: "rgba(255,255,255,0.55)", color: C.ink }}>កំពុងបោះត្រា...</span>}
                <button aria-label="ដកចេញ" onClick={() => remove(it.id)} className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.55)" }}><X size={14} color="#fff" /></button>
                <span className="absolute top-1.5 left-1.5 rounded-full px-2 py-0.5 text-[0.6875rem] font-bold" style={{ background: "rgba(0,0,0,0.55)", color: "#fff" }}>{khmerDigits(String(i + 1))}</span>
              </div>
              {it.expense && (
                <div className="px-2 pt-1.5 text-[0.6875rem] leading-snug" style={{ color: C.inkSoft }}>
                  <b style={{ color: C.ink }}>{fmtCurrency(it.expense.amount, it.expense.currency)}</b> · {fmtDate(it.expense.date)}
                  {it.expense.invoiceNo && <div className="truncate">#{it.expense.invoiceNo}</div>}
                  {it.page && it.page.of > 1 && <div>សន្លឹក {khmerDigits(`${it.page.n}/${it.page.of}`)}</div>}
                </div>
              )}
              <div className="flex">
                {STAMP_POSITIONS.map((p) => (
                  <button key={p.key} onClick={() => setPos(it.id, p.key)} aria-label={`ទីតាំង ${p.label}`} className="flex-1 min-h-11 text-sm font-bold"
                    style={{ color: it.pos === p.key ? "#C62828" : C.inkSoft, background: it.pos === p.key ? tint("#C62828", 10) : "transparent" }}>{p.label}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        </>)}
      </div>

      {tab === "new" && items.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-50 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]" style={{ background: C.card, borderTop: `1px solid ${C.line}` }}>
          <div className="max-w-2xl mx-auto">
            <div className="text-[0.65625rem] text-center mb-2" style={{ color: C.inkSoft }}>
              {busy || (ready ? `${khmerDigits(String(items.length))} រូប · ${totalKb >= 1024 ? (totalKb / 1024).toFixed(1) + " MB" : totalKb + " KB"}` : "កំពុងបោះត្រា...")}
            </div>
            {saveState && saveState !== "error" && (
              <div className="text-[0.6875rem] text-center mb-2 flex items-center justify-center gap-1 font-semibold" style={{ color: saveState === "queued" ? C.goldDeep : C.greenMid }}>
                {saveState === "saving" && <><CloudUpload size={13} /> កំពុងរក្សាទុកក្នុងប្រព័ន្ធ...</>}
                {saveState === "saved" && <><CloudCheck size={13} /> បានរក្សាទុកក្នុងប្រព័ន្ធ — មើលបានក្នុង «ប្រវត្តិ»</>}
                {saveState === "queued" && <><CloudUpload size={13} /> គ្មានអ៊ីនធឺណិត — នឹងរក្សាទុកក្នុងប្រព័ន្ធ ពេលមានអ៊ីនធឺណិតវិញ</>}
              </div>
            )}
            {saveHint && (
              <div className="text-[0.6875rem] text-center mb-2 rounded-lg px-2 py-1.5" style={{ background: tint(C.greenMid, 10), color: C.green }}>
                {isIOS && canShare
                  ? "ក្នុងផ្ទាំងដែលបើកឡើង ចុច «រក្សាទុករូបភាព / Save Images» ដើម្បីដាក់ចូលអាល់ប៊ុម"
                  : "បានរក្សាទុក — រកមើលក្នុង Gallery ឬថត Downloads"}
              </div>
            )}
            <div className="flex gap-2">
              {canShare && (
                <button onClick={share} disabled={!ready || !!busy} className="flex-1 min-h-12 flex items-center justify-center gap-1.5 rounded-2xl px-2 text-xs font-bold disabled:opacity-60" style={{ background: "var(--grad-primary)", color: "#fff" }}>
                  <Share2 size={16} /> Telegram / ចែករំលែក
                </button>
              )}
              <button onClick={save} disabled={!ready || !!busy} className="flex-1 min-h-12 flex items-center justify-center gap-1.5 rounded-2xl px-2 text-xs font-bold disabled:opacity-60" style={canShare ? { background: C.bgAlt, color: C.green } : { background: "var(--grad-primary)", color: "#fff" }}>
                <ImageDown size={16} /> រក្សាទុកក្នុងទូរស័ព្ទ
              </button>
            </div>
            {items.length > 1 && (
              <button onClick={download} disabled={!ready || !!busy} className="w-full flex items-center justify-center gap-1.5 pt-2 text-[0.6875rem] font-semibold disabled:opacity-60" style={{ color: C.greenMid }}>
                <Download size={13} /> ទាញយកជាឯកសារ ZIP តែមួយ
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
