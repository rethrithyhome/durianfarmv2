import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { C } from "@/lib/tokens";

/** "Back", at a comfortable tap size. Goes to the previous page unless `to` is given. */
export function BackButton({ to, className = "" }: { to?: string; className?: string }) {
  const navigate = useNavigate();
  return (
    <button onClick={() => (to ? navigate(to) : navigate(-1))} className={`shrink-0 whitespace-nowrap min-h-11 pr-3 flex items-center gap-1 text-xs font-medium ${className}`} style={{ color: C.greenMid }}>
      <ArrowLeft size={15} /> ត្រឡប់ក្រោយ
    </button>
  );
}
