import { CalendarCheck2, FileDown, ShieldCheck } from 'lucide-react';
import { formatDateIN, todayISO } from '../utils/format';
import { Modal } from './Modal';

interface DailyPdfReminderModalProps {
  open: boolean;
  companyName: string;
  onDownloadNow: () => void;
  onDismiss: () => void;
}

export function DailyPdfReminderModal({
  open,
  companyName,
  onDownloadNow,
  onDismiss,
}: DailyPdfReminderModalProps) {
  const today = todayISO();

  return (
    <Modal
      open={open}
      onClose={onDismiss}
      title="Daily PDF Backup Reminder"
      subtitle={`${companyName} · ${formatDateIN(today)}`}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-sky-100 text-navy-900 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-slate-900 leading-snug">
              Keep today's fleet ledger safe on your device.
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Because all entries are stored locally in your browser, saving your daily formatted PDF report (
              <span className="font-mono font-semibold text-slate-800">Fleet_Ledger_{today}.pdf</span>) ensures you always have an offline copy of your receivables, P&amp;L, GST, and driver hisab.
            </p>
          </div>
        </div>

        <div className="bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200/80 flex items-center gap-2 text-xs text-slate-600">
          <CalendarCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Shown once per day until today's PDF backup is saved.</span>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors whitespace-nowrap"
          >
            Remind Tomorrow
          </button>
          <button
            type="button"
            onClick={onDownloadNow}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            <span>Download Daily PDF</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
