import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  tone: 'info' | 'success' | 'warn';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
}

export const Toast: React.FC<ToastProps> = ({ toast }) => {
  if (!toast) return null;

  const palette =
    toast.tone === 'success'
      ? 'border-emerald-500/40 bg-[#0D1A15]/95 text-emerald-200'
      : toast.tone === 'warn'
        ? 'border-amber-500/45 bg-[#1E170B]/95 text-amber-200'
        : 'border-white/15 bg-[#151922]/95 text-slate-100';

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'warn'
        ? AlertTriangle
        : Info;

  const iconColor =
    toast.tone === 'success'
      ? 'text-emerald-400'
      : toast.tone === 'warn'
        ? 'text-amber-400'
        : 'text-sky-400';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-14 z-50 w-[min(92vw,420px)] -translate-x-1/2"
    >
      <div
        key={toast.id}
        className={`toast-shell flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-2xl backdrop-blur-md ${palette}`}
      >
        <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
        <span className="leading-snug">{toast.text}</span>
      </div>
    </div>
  );
};
