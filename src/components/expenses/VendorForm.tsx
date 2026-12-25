import { useState } from "react";
import type { Vendor } from "@/types/domain";
import { SheetModal } from "@/components/ui/SheetModal";
import { Field, PrimaryButton, inputCls, inputStyle } from "@/components/ui/primitives";
import { useSaveVendor } from "@/hooks/useVendors";
import { errorMessage } from "@/lib/errors";
import { C } from "@/lib/tokens";

interface Props {
  initial?: Vendor;
  existing: Vendor[];
  onClose: () => void;
  onSaved?: (v: Vendor) => void;
}

export function VendorForm({ initial, existing, onClose, onSaved }: Props) {
  const saveM = useSaveVendor();
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) { setError("សូមបញ្ចូលឈ្មោះ"); return; }
    const dup = existing.find((v) => v.id !== initial?.id && v.name.trim().toLowerCase() === trimmed.toLowerCase());
    if (dup) { setError(`ឈ្មោះ "${dup.name}" មានរួចហើយ`); return; }
    setError("");
    try {
      const saved = await saveM.mutateAsync({ ...(initial ?? {}), name: trimmed, phone: phone.trim(), address: address.trim(), notes: notes.trim() });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(!navigator.onLine ? "ត្រូវការអ៊ីនធឺណិត ដើម្បីរក្សាទុកអ្នកលក់/ដេប៉ូ" : errorMessage(err));
    }
  };

  return (
    <SheetModal title={initial ? "កែសម្រួលអ្នកលក់/ដេប៉ូ" : "បន្ថែមអ្នកលក់/ដេប៉ូថ្មី"} onClose={onClose} guard>
      <Field label="ឈ្មោះហាង/ដេប៉ូ *"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="ឧ. ដេប៉ូប្រេង សុខា" className={inputCls} style={inputStyle} autoFocus /></Field>
      <Field label="លេខទូរស័ព្ទ"><input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className={inputCls} style={inputStyle} /></Field>
      <Field label="អាសយដ្ឋាន"><input value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} style={inputStyle} /></Field>
      <Field label="កំណត់ចំណាំ"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputCls} style={inputStyle} /></Field>
      {error && <div className="text-[0.6875rem] mb-3" style={{ color: C.red }}>{error}</div>}
      <PrimaryButton full onClick={submit} disabled={saveM.isPending}>{saveM.isPending ? "កំពុងរក្សាទុក..." : initial ? "រក្សាទុកការផ្លាស់ប្តូរ" : "បន្ថែម"}</PrimaryButton>
    </SheetModal>
  );
}
