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
      ? 'bg-[#EAF5EF] text-[#0F5C3D]'
      : toast.tone === 'warn'
        ? 'bg-[#FDF5E6] text-[#874B06]'
        : 'bg-[#FFFFFF] text-[#151D26]';

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'warn'
        ? AlertTriangle
        : Info;

  const iconColor =
    toast.tone === 'success'
      ? 'text-[#147A52]'
      : toast.tone === 'warn'
        ? 'text-[#A85E08]'
        : 'text-[#17324D]';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-16 z-50 w-[min(92vw,440px)] -translate-x-1/2"
    >
      <div
        key={toast.id}
        className={`toast-shell flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-medium shadow-[0_10px_28px_rgba(23,30,42,0.14)] ${palette}`}
      >
        <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
        <span className="leading-snug">{toast.text}</span>
      </div>
    </div>
  );
};
