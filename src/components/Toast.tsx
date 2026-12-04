import { CheckCircle2, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'success' | 'info';
}

export function Toast({ toast }: { toast: ToastMessage | null }) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] sm:max-w-md pointer-events-none"
    >
      <div className="bg-navy-900 text-white px-4 py-3 rounded-xl shadow-xl border border-white/10 flex items-center gap-2.5 text-sm font-medium">
        {toast.tone === 'info' ? (
          <Info className="w-4 h-4 text-sky-400 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        )}
        <span className="truncate">{toast.text}</span>
      </div>
    </div>
  );
}
