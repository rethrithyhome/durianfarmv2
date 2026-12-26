import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Share2, Trash2, Images, Store, FileText, ChevronLeft, ChevronRight } from "lucide-react";
import * as api from "@/api";
import type { PaidStamp } from "@/api";
import { usePaidStamps, useDeletePaidStamp } from "@/hooks/usePaidStamps";
import { useVendors } from "@/hooks/useVendors";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { SheetModal } from "@/components/ui/SheetModal";
import { useToast } from "@/components/ui/Toast";
import { inputCls, inputStyle } from "@/components/ui/primitives";
import { fmtDate } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import { saveFile } from "@/lib/saveFile";
import { C, tint } from "@/lib/tokens";
import { khmerDigits } from "@/lib/paidStamp";

/** Signed (private) links for a set of photo paths, refreshed hourly. */
function useSignedUrls(paths: string[]) {
  const key = paths.join("|");
  const q = useQuery({
    queryKey: ["paidStampUrls", key],
    queryFn: () => api.paidStampUrls(paths),
    enabled: paths.length > 0,
    staleTime: 50 * 60 * 1000,
  });
  return useMemo(() => {
    const m = new Map<string, string>();
    paths.forEach((p, i) => q.data?.[i] && m.set(p, q.data[i]));
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, q.data]);
}

const vendorLabel = (s: PaidStamp, names: Map<string, string>) =>
  (s.vendorId && names.get(s.vendorId)) || s.vendorName || "មិនបានជ្រើសដេប៉ូ";

export function PaidStampHistory({ canDelete, initialVendor = "", initialStamp, initialPhoto = 0 }: { canDelete: boolean; initialVendor?: string; initialStamp?: string; initialPhoto?: number }) {
  const stampsQ = usePaidStamps();
  const vendorsQ = useVendors(true);
  const vendors = useMemo(() => vendorsQ.data ?? [], [vendorsQ.data]);
  const names = useMemo(() => new Map(vendors.map((v) => [v.id, v.name])), [vendors]);
  const [search, setSearch] = useState("");
  const [vendor, setVendor] = useState(initialVendor);
  const [month, setMonth] = useState("");
  const [openId, setOpenId] = useState<string | null>(initialStamp ?? null);

  const all = useMemo(() => stampsQ.data ?? [], [stampsQ.data]);
  const open = all.find((s) => s.id === openId);
  const months = useMemo(() => [...new Set(all.map((s) => s.stampDate.slice(0, 7)))].sort().reverse(), [all]);
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((s) =>
      (!vendor || s.vendorId === vendor) &&
      (!month || s.stampDate.startsWith(month)) &&
      (!q || [vendorLabel(s, names), s.invoiceNo, s.note].some((t) => t?.toLowerCase().includes(q))));
  }, [all, search, vendor, month, names]);

  const thumbs = useSignedUrls(useMemo(() => list.slice(0, 60).flatMap((s) => s.photos.slice(0, 3)), [list]));
  const photoCount = list.reduce((a, s) => a + s.photos.length, 0);

  if (stampsQ.isPending) return <div className="text-xs text-center py-10" style={{ color: C.inkSoft }}>កំពុងផ្ទុក...</div>;
  if (stampsQ.isError) return <div className="text-xs text-center py-10" style={{ color: C.red }}>ផ្ទុកមិនបាន — {errorMessage(stampsQ.error)}</div>;

  return (
    <div>
      <div className="relative mb-2">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" color={C.inkSoft} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ស្វែងរក ដេប៉ូ, លេខវិក្កយបត្រ, កំណត់ចំណាំ..." className={inputCls + " pl-9"} style={inputStyle} />
      </div>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <select value={vendor} onChange={(e) => setVendor(e.target.value)} className={inputCls} style={inputStyle}>
          <option value="">ដេប៉ូទាំងអស់</option>
          {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className={inputCls} style={inputStyle}>
          <option value="">គ្រប់ខែ</option>
          {months.map((m) => <option key={m} value={m}>{fmtDate(m + "-01").replace(/^\S+\s/, "")}</option>)}
        </select>
      </div>
      <div className="text-[0.6875rem] mb-2" style={{ color: C.inkSoft }}>
        {khmerDigits(String(list.length))} លើក · {khmerDigits(String(photoCount))} រូប
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl py-10 text-center text-xs" style={{ background: C.card, border: `1px dashed ${C.line}`, color: C.inkSoft }}>
          <Images size={22} className="mx-auto mb-2" color={C.inkSoft} />
          {all.length === 0 ? "មិនទាន់មានវិក្កយបត្របោះត្រារក្សាទុកនៅឡើយ" : "រកមិនឃើញ"}
        </div>
      ) : (
        <div className="space-y-2">
          {list.map((s) => (
            <button key={s.id} onClick={() => setOpenId(s.id)} className="w-full text-left rounded-2xl p-2.5 flex gap-3 items-center" style={{ background: C.card, border: `1px solid ${C.line}` }}>
              <div className="flex -space-x-5 shrink-0">
                {s.photos.slice(0, 3).map((p, i) => (
                  <div key={p} className="w-12 h-14 rounded-lg overflow-hidden border-2" style={{ borderColor: C.card, background: C.bgAlt, zIndex: 3 - i }}>
                    {thumbs.get(p) && <img src={thumbs.get(p)} alt="" className="w-full h-full object-cover" loading="lazy" />}
                  </div>
                ))}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold truncate flex items-center gap-1" style={{ color: C.ink }}><Store size={13} color={C.greenMid} /> {vendorLabel(s, names)}</div>
                <div className="text-[0.6875rem] truncate" style={{ color: C.inkSoft }}>
                  {fmtDate(s.stampDate)} · {khmerDigits(String(s.photos.length))} រូប{s.invoiceNo ? ` · #${s.invoiceNo}` : ""}
                </div>
                {s.note && <div className="text-[0.6875rem] truncate" style={{ color: C.inkSoft }}>{s.note}</div>}
              </div>
              <ChevronRight size={16} color={C.inkSoft} />
            </button>
          ))}
        </div>
      )}

      {open && <StampDetail stamp={open} initialPhoto={open.id === initialStamp ? initialPhoto : 0} vendorName={vendorLabel(open, names)} canDelete={canDelete} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function StampDetail({ stamp, initialPhoto, vendorName, canDelete, onClose }: { stamp: PaidStamp; initialPhoto: number; vendorName: string; canDelete: boolean; onClose: () => void }) {
  const urls = useSignedUrls(stamp.photos);
  const [idx, setIdx] = useState(initialPhoto);
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const toast = useToast();
  const del = useDeletePaidStamp();
  const name = (i: number) => `paid-${stamp.stampDate}-${String(i + 1).padStart(2, "0")}.jpg`;
  const cur = stamp.photos[idx];

  const share = async () => {
    setBusy(true);
    try {
      const blobs = await Promise.all(stamp.photos.map((p) => api.downloadPaidStampPhoto(p)));
      const files = blobs.map((b, i) => new File([b], name(i), { type: "image/jpeg" }));
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files, title: `វិក្កយបត្រទូទាត់រួច — ${vendorName}` }).catch((e) => { if (e?.name !== "AbortError") throw e; });
      } else {
        for (const [i, b] of blobs.entries()) { await saveFile(b, name(i)); await new Promise((r) => setTimeout(r, 400)); }
      }
    } catch (e) { toast.error("ផ្ញើមិនបាន៖ " + errorMessage(e)); } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!(await confirm({ title: "លុបវិក្កយបត្របោះត្រា?", message: `${vendorName} · ${fmtDate(stamp.stampDate)} · ${stamp.photos.length} រូប។ លុបហើយ យកមកវិញមិនបានទេ។`, danger: true, confirmLabel: "លុប" }))) return;
    try { await del.mutateAsync(stamp); toast.success("បានលុប"); onClose(); }
    catch (e) { toast.error("លុបមិនបាន៖ " + errorMessage(e)); }
  };

  return (
    <SheetModal title={vendorName} onClose={onClose}>
      <div className="text-[0.6875rem] mb-2 flex flex-wrap gap-x-3 gap-y-0.5" style={{ color: C.inkSoft }}>
        <span>ថ្ងៃបោះត្រា៖ <b style={{ color: C.ink }}>{fmtDate(stamp.stampDate)}</b></span>
        {stamp.invoiceNo && <span className="inline-flex items-center gap-0.5"><FileText size={11} /> #{stamp.invoiceNo}</span>}
        <span>រក្សាទុក៖ {fmtDate(stamp.createdAt.slice(0, 10))}</span>
      </div>
      {stamp.note && <div className="text-xs rounded-lg px-2.5 py-1.5 mb-2" style={{ background: C.bgAlt, color: C.ink }}>{stamp.note}</div>}

      <div className="relative rounded-xl overflow-hidden mb-2 flex items-center justify-center" style={{ background: C.bgAlt, minHeight: 260 }}>
        {cur && urls.get(cur)
          ? <a href={urls.get(cur)} target="_blank" rel="noreferrer"><img src={urls.get(cur)} alt="" className="max-h-[60vh] w-auto mx-auto" /></a>
          : <div className="text-xs" style={{ color: C.inkSoft }}>កំពុងផ្ទុករូប...</div>}
        {stamp.photos.length > 1 && (
          <>
            <button aria-label="មុន" disabled={idx === 0} onClick={() => setIdx(idx - 1)} className="absolute left-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center disabled:opacity-30" style={{ background: "rgba(0,0,0,0.5)" }}><ChevronLeft size={18} color="#fff" /></button>
            <button aria-label="បន្ទាប់" disabled={idx === stamp.photos.length - 1} onClick={() => setIdx(idx + 1)} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center disabled:opacity-30" style={{ background: "rgba(0,0,0,0.5)" }}><ChevronRight size={18} color="#fff" /></button>
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[0.6875rem] font-semibold rounded-full px-2 py-0.5" style={{ background: "rgba(0,0,0,0.55)", color: "#fff" }}>
              {khmerDigits(String(idx + 1))} / {khmerDigits(String(stamp.photos.length))}
            </div>
          </>
        )}
      </div>
      {stamp.photos.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 mb-2">
          {stamp.photos.map((p, i) => (
            <button key={p} onClick={() => setIdx(i)} className="w-11 h-14 rounded-md overflow-hidden shrink-0 border-2" style={{ borderColor: i === idx ? "#C62828" : "transparent", background: C.bgAlt }}>
              {urls.get(p) && <img src={urls.get(p)} alt="" className="w-full h-full object-cover" />}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <button onClick={share} disabled={busy} className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold disabled:opacity-60" style={{ background: "var(--grad-primary)", color: "#fff" }}>
          <Share2 size={15} /> {busy ? "កំពុងរៀបចំ..." : "ផ្ញើម្តងទៀត / Telegram"}
        </button>
        {canDelete && (
          <button onClick={remove} aria-label="លុប" className="rounded-xl px-3.5 flex items-center justify-center" style={{ background: tint(C.red, 10) }}><Trash2 size={16} color={C.red} /></button>
        )}
      </div>
    </SheetModal>
  );
}
