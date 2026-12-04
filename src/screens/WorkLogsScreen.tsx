import React, { useMemo, useState } from 'react';
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { FleetStore } from '../hooks/useFleetStore';
import { ContractType, GstRate, ScreenId, WorkLog } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';
import {
  calculateWorkLogAmounts,
  formatDateIN,
  formatINR,
  formatNumberIN,
  getContractUnitLabel,
  getDefaultRateForContract,
  todayISO,
} from '../utils/format';

interface WorkLogsScreenProps {
  store: FleetStore;
  onNavigate: (screen: ScreenId) => void;
  lang: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

interface WorkLogFormState {
  id?: string;
  machineId: string;
  partyId: string;
  date: string;
  contractType: ContractType;
  quantity: string;
  rate: string;
  gstRate: GstRate;
  siteNote: string;
}

const GST_OPTIONS: GstRate[] = [0, 5, 12, 18];
const CONTRACT_OPTIONS: ContractType[] = [
  ContractType.Hourly,
  ContractType.Daily,
  ContractType.Trip,
  ContractType.Monthly,
];

export function WorkLogsScreen({ store, onNavigate, lang, onNotify }: WorkLogsScreenProps) {
  const { data, saveWorkLog, deleteWorkLog } = store;

  const [filterMachine, setFilterMachine] = useState('ALL');
  const [filterParty, setFilterParty] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WorkLog | null>(null);

  const buildInitialForm = (): WorkLogFormState => {
    const defaultMachine = data.machines[0];
    const defaultParty = data.parties[0];
    const defaultContract = ContractType.Hourly;
    return {
      machineId: defaultMachine?.id ?? '',
      partyId: defaultParty?.id ?? '',
      date: todayISO(),
      contractType: defaultContract,
      quantity: '8',
      rate: String(getDefaultRateForContract(defaultMachine, defaultContract)),
      gstRate: 18,
      siteNote: '',
    };
  };

  const [form, setForm] = useState<WorkLogFormState>(buildInitialForm);

  const machineMap = useMemo(() => new Map(data.machines.map((m) => [m.id, m])), [data.machines]);
  const partyMap = useMemo(() => new Map(data.parties.map((p) => [p.id, p])), [data.parties]);

  const filteredLogs = useMemo(() => {
    return [...data.workLogs]
      .filter((log) => {
        if (filterMachine !== 'ALL' && log.machineId !== filterMachine) return false;
        if (filterParty !== 'ALL' && log.partyId !== filterParty) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.workLogs, filterMachine, filterParty]);

  const filteredTotals = useMemo(() => {
    return filteredLogs.reduce(
      (acc, log) => ({
        base: acc.base + log.baseAmount,
        gst: acc.gst + log.cgstAmount + log.sgstAmount,
        total: acc.total + log.totalAmount,
      }),
      { base: 0, gst: 0, total: 0 }
    );
  }, [filteredLogs]);

  const liveCalc = useMemo(
    () => calculateWorkLogAmounts(Number(form.quantity) || 0, Number(form.rate) || 0, form.gstRate),
    [form.quantity, form.rate, form.gstRate]
  );

  const openAdd = () => {
    setForm(buildInitialForm());
    setModalOpen(true);
  };

  const openEdit = (log: WorkLog) => {
    setForm({
      id: log.id,
      machineId: log.machineId,
      partyId: log.partyId,
      date: log.date,
      contractType: log.contractType,
      quantity: String(log.quantity),
      rate: String(log.rate),
      gstRate: log.gstRate,
      siteNote: log.siteNote ?? '',
    });
    setModalOpen(true);
  };

  const handleMachineOrContractChange = (machineId: string, contractType: ContractType) => {
    const machine = machineMap.get(machineId);
    const suggestedRate = getDefaultRateForContract(machine, contractType);
    setForm((prev) => ({
      ...prev,
      machineId,
      contractType,
      rate: suggestedRate > 0 ? String(suggestedRate) : prev.rate,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(form.quantity);
    const rt = Number(form.rate);
    if (!form.machineId || !form.partyId || !form.date || isNaN(qty) || isNaN(rt)) {
      onNotify('Please fill in all required fields correctly.', 'info');
      return;
    }

    const amounts = calculateWorkLogAmounts(qty, rt, form.gstRate);
    saveWorkLog({
      id: form.id,
      machineId: form.machineId,
      partyId: form.partyId,
      date: form.date,
      contractType: form.contractType,
      quantity: qty,
      rate: rt,
      gstRate: form.gstRate,
      baseAmount: amounts.baseAmount,
      cgstAmount: amounts.cgstAmount,
      sgstAmount: amounts.sgstAmount,
      totalAmount: amounts.totalAmount,
      siteNote: form.siteNote.trim() || undefined,
    });

    setModalOpen(false);
    onNotify(form.id ? 'Work log updated' : 'Work shift logged successfully');
  };

  const canCreateLog = data.machines.length > 0 && data.parties.length > 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{getTranslation(lang, 'workLogsTitle')}</h2>
          <p className="text-xs text-slate-500">
            {getTranslation(lang, 'workLogsSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          disabled={!canCreateLog}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{getTranslation(lang, 'addWorkLog')}</span>
        </button>
      </div>

      {!canCreateLog && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-900 font-medium">
            {getTranslation(lang, 'workLogsEmptyNote')}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            {data.machines.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('machines')}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold whitespace-nowrap"
              >
                {getTranslation(lang, 'addMachine')}
              </button>
            )}
            {data.parties.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('parties')}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold whitespace-nowrap"
              >
                {getTranslation(lang, 'addParty')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Summary Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 grid grid-cols-3 gap-3 divide-x divide-slate-100">
        <div>
          <p className="text-xs text-slate-500">{getTranslation(lang, 'taxableAmount')}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900">
            {formatINR(filteredTotals.base)}
          </p>
        </div>
        <div className="pl-3">
          <p className="text-xs text-slate-500">{getTranslation(lang, 'totalGst')}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-indigo-700">
            {formatINR(filteredTotals.gst)}
          </p>
        </div>
        <div className="pl-3">
          <p className="text-xs text-slate-500">{getTranslation(lang, 'grossBilled')}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700">
            {formatINR(filteredTotals.total)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select
          value={filterMachine}
          onChange={(e) => setFilterMachine(e.target.value)}
          aria-label="Filter by machine"
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
        >
          <option value="ALL">{getTranslation(lang, 'allMachines')} ({data.machines.length})</option>
          {data.machines.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        <select
          value={filterParty}
          onChange={(e) => setFilterParty(e.target.value)}
          aria-label="Filter by party"
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
        >
          <option value="ALL">{getTranslation(lang, 'allParties')} ({data.parties.length})</option>
          {data.parties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Logs List */}
      {filteredLogs.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-slate-200/90 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <ClipboardList className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">No work logs found</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Log machine hours, shifts, trips or monthly rentals to start billing clients with GST.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
          <div className="divide-y divide-slate-100">
            {filteredLogs.map((log, index) => {
              const machine = machineMap.get(log.machineId);
              const party = partyMap.get(log.partyId);
              return (
                <div key={log.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {index + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {party?.name ?? 'Unknown Party'}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                          {machine?.name ?? 'Machine'}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {formatDateIN(log.date)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {formatNumberIN(log.quantity)} {getContractUnitLabel(log.contractType, log.quantity)} × ₹{formatNumberIN(log.rate)} / {log.contractType} · GST {log.gstRate}%
                      </p>
                      {log.siteNote && (
                        <p className="text-xs text-slate-500 italic mt-0.5 truncate">
                          Note: {log.siteNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="text-left sm:text-right font-mono">
                      <p className="text-sm sm:text-base font-extrabold text-slate-900">
                        {formatINR(log.totalAmount)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Base {formatINR(log.baseAmount)} + GST {formatINR(log.cgstAmount + log.sgstAmount)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(log)}
                        aria-label="Edit work log"
                        className="p-2 rounded-xl text-slate-400 hover:text-navy-900 hover:bg-slate-100 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(log)}
                        aria-label="Delete work log"
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Work Log' : 'Log New Work Shift'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Machine *</label>
            <select
              value={form.machineId}
              onChange={(e) => handleMachineOrContractChange(e.target.value, form.contractType)}
              required
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            >
              {data.machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Party / Client *</label>
            <select
              value={form.partyId}
              onChange={(e) => setForm({ ...form, partyId: e.target.value })}
              required
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            >
              {data.parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.site ? `(${p.site})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Billing Contract Type *</label>
              <select
                value={form.contractType}
                onChange={(e) => handleMachineOrContractChange(form.machineId, e.target.value as ContractType)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              >
                {CONTRACT_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quantity ({getContractUnitLabel(form.contractType, Number(form.quantity))}) *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                required
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Rate per Unit (₹) *</label>
              <input
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                value={form.rate}
                onChange={(e) => setForm({ ...form, rate: e.target.value })}
                required
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">GST Rate (%) *</label>
            <div className="grid grid-cols-4 gap-2">
              {GST_OPTIONS.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setForm({ ...form, gstRate: rate })}
                  className={`min-h-[40px] py-2 rounded-xl text-xs font-bold border transition-colors ${
                    form.gstRate === rate
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {rate}% GST
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Site / Work Description (Optional)</label>
            <input
              type="text"
              value={form.siteNote}
              onChange={(e) => setForm({ ...form, siteNote: e.target.value })}
              placeholder="e.g., Foundation digging at sector 4"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          {/* Live Calculation Preview */}
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/90 space-y-1 font-mono text-xs text-slate-700">
            <div className="flex justify-between">
              <span>Base Amount:</span>
              <span className="font-bold text-slate-900">{formatINR(liveCalc.baseAmount)}</span>
            </div>
            {liveCalc.cgstAmount + liveCalc.sgstAmount > 0 && (
              <div className="flex justify-between">
                <span>GST ({form.gstRate}%):</span>
                <span className="font-bold text-indigo-700">{formatINR(liveCalc.cgstAmount + liveCalc.sgstAmount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1.5 border-t border-slate-200 text-sm">
              <span className="font-bold text-slate-900">Total Billed:</span>
              <span className="font-extrabold text-emerald-700">{formatINR(liveCalc.totalAmount)}</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              {getTranslation(lang, 'cancel')}
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              {getTranslation(lang, 'save')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteWorkLog(deleteTarget.id);
            setDeleteTarget(null);
            onNotify('Work log deleted', 'info');
          }
        }}
        title="Delete Work Log?"
        message="Are you sure you want to delete this work shift record? This will adjust party receivables accordingly."
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}
