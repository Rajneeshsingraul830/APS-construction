import React, { useEffect, useMemo, useState } from 'react';
import { Fuel, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { FleetStore } from '../hooks/useFleetStore';
import { DieselLog, ExpenseCategory, MaintenanceExpense, ScreenId } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';
import { formatDateIN, formatINR, formatNumberIN, round2, todayISO } from '../utils/format';

interface FleetExpensesScreenProps {
  store: FleetStore;
  initialTab: 'diesel' | 'expenses';
  onNavigate: (screen: ScreenId) => void;
  lang: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

interface DieselFormState {
  id?: string;
  machineId: string;
  date: string;
  liters: string;
  ratePerLiter: string;
  vendor: string;
  meterReading: string;
  notes: string;
}

interface MaintenanceFormState {
  id?: string;
  machineId: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: string;
  vendor: string;
}

const EXPENSE_CATEGORIES = Object.values(ExpenseCategory);

export function FleetExpensesScreen({
  store,
  initialTab,
  onNavigate,
  lang,
  onNotify,
}: FleetExpensesScreenProps) {
  const {
    data,
    saveDieselLog,
    deleteDieselLog,
    saveMaintenanceExpense,
    deleteMaintenanceExpense,
  } = store;

  const [activeTab, setActiveTab] = useState<'diesel' | 'expenses'>(initialTab);
  const [filterMachine, setFilterMachine] = useState('ALL');

  const [dieselModalOpen, setDieselModalOpen] = useState(false);
  const [maintModalOpen, setMaintModalOpen] = useState(false);

  const [dieselForm, setDieselForm] = useState<DieselFormState>({
    machineId: data.machines[0]?.id ?? '',
    date: todayISO(),
    liters: '50',
    ratePerLiter: '92',
    vendor: '',
    meterReading: '',
    notes: '',
  });

  const [maintForm, setMaintForm] = useState<MaintenanceFormState>({
    machineId: data.machines[0]?.id ?? '',
    date: todayISO(),
    category: ExpenseCategory.Spares,
    description: '',
    amount: '',
    vendor: '',
  });

  const [deleteDieselTarget, setDeleteDieselTarget] = useState<DieselLog | null>(null);
  const [deleteMaintTarget, setDeleteMaintTarget] = useState<MaintenanceExpense | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const machineMap = useMemo(() => new Map(data.machines.map((m) => [m.id, m])), [data.machines]);

  const filteredDiesel = useMemo(() => {
    return [...data.dieselLogs]
      .filter((d) => (filterMachine === 'ALL' ? true : d.machineId === filterMachine))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.dieselLogs, filterMachine]);

  const filteredMaint = useMemo(() => {
    return [...data.maintenanceExpenses]
      .filter((e) => (filterMachine === 'ALL' ? true : e.machineId === filterMachine))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.maintenanceExpenses, filterMachine]);

  const dieselTotals = useMemo(() => {
    const cost = filteredDiesel.reduce((acc, d) => acc + d.totalAmount, 0);
    const liters = filteredDiesel.reduce((acc, d) => acc + d.liters, 0);
    return { cost, liters };
  }, [filteredDiesel]);

  const maintTotals = useMemo(() => {
    return filteredMaint.reduce((acc, e) => acc + e.amount, 0);
  }, [filteredMaint]);

  const openAddDiesel = () => {
    setDieselForm({
      machineId: data.machines[0]?.id ?? '',
      date: todayISO(),
      liters: '50',
      ratePerLiter: '92',
      vendor: '',
      meterReading: '',
      notes: '',
    });
    setDieselModalOpen(true);
  };

  const openEditDiesel = (d: DieselLog) => {
    setDieselForm({
      id: d.id,
      machineId: d.machineId,
      date: d.date,
      liters: String(d.liters),
      ratePerLiter: String(d.ratePerLiter),
      vendor: d.vendor ?? '',
      meterReading: d.meterReading ? String(d.meterReading) : '',
      notes: d.notes ?? '',
    });
    setDieselModalOpen(true);
  };

  const openAddMaint = () => {
    setMaintForm({
      machineId: data.machines[0]?.id ?? '',
      date: todayISO(),
      category: ExpenseCategory.Spares,
      description: '',
      amount: '',
      vendor: '',
    });
    setMaintModalOpen(true);
  };

  const openEditMaint = (e: MaintenanceExpense) => {
    setMaintForm({
      id: e.id,
      machineId: e.machineId,
      date: e.date,
      category: e.category,
      description: e.description,
      amount: String(e.amount),
      vendor: e.vendor ?? '',
    });
    setMaintModalOpen(true);
  };

  const handleDieselSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const l = Number(dieselForm.liters);
    const r = Number(dieselForm.ratePerLiter);
    if (!dieselForm.machineId || !dieselForm.date || isNaN(l) || isNaN(r) || l <= 0 || r <= 0) {
      onNotify('Please enter valid liters and rate per liter.', 'info');
      return;
    }

    const total = round2(l * r);
    saveDieselLog({
      id: dieselForm.id,
      machineId: dieselForm.machineId,
      date: dieselForm.date,
      liters: l,
      ratePerLiter: r,
      totalAmount: total,
      vendor: dieselForm.vendor.trim() || undefined,
      meterReading: dieselForm.meterReading.trim() || undefined,
      notes: dieselForm.notes.trim() || undefined,
    });

    setDieselModalOpen(false);
    onNotify(dieselForm.id ? 'Diesel log updated' : 'Diesel fill recorded');
  };

  const handleMaintSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const amt = Number(maintForm.amount);
    if (!maintForm.machineId || !maintForm.date || !maintForm.description.trim() || isNaN(amt) || amt <= 0) {
      onNotify('Please enter a valid expense description and amount.', 'info');
      return;
    }

    saveMaintenanceExpense({
      id: maintForm.id,
      machineId: maintForm.machineId,
      date: maintForm.date,
      category: maintForm.category,
      description: maintForm.description.trim(),
      amount: amt,
      vendor: maintForm.vendor.trim() || undefined,
    });

    setMaintModalOpen(false);
    onNotify(maintForm.id ? 'Maintenance expense updated' : 'Repair / maintenance bill recorded');
  };

  const canLogExpenses = data.machines.length > 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{getTranslation(lang, 'dieselExpensesTitle')}</h2>
          <p className="text-xs text-slate-500">
            {getTranslation(lang, 'dieselExpensesSubtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === 'diesel' ? (
            <button
              type="button"
              onClick={openAddDiesel}
              disabled={!canLogExpenses}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{getTranslation(lang, 'addDiesel')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openAddMaint}
              disabled={!canLogExpenses}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{getTranslation(lang, 'addExpense')}</span>
            </button>
          )}
        </div>
      </div>

      {!canLogExpenses && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-900 font-medium">
            {getTranslation(lang, 'dieselNoMachineNote')}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('machines')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold whitespace-nowrap"
          >
            {getTranslation(lang, 'addMachine')}
          </button>
        </div>
      )}

      {/* Tabs & Machine Filter Bar */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('diesel')}
            className={`flex-1 sm:flex-none min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'diesel' ? 'bg-rose-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Fuel className="w-3.5 h-3.5" />
            <span>{getTranslation(lang, 'dieselLogTab')} ({filteredDiesel.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            className={`flex-1 sm:flex-none min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'expenses' ? 'bg-violet-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>{getTranslation(lang, 'maintenanceTab')} ({filteredMaint.length})</span>
          </button>
        </div>

        <select
          value={filterMachine}
          onChange={(e) => setFilterMachine(e.target.value)}
          aria-label="Filter by machine"
          className="w-full sm:w-64 min-h-[42px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
        >
          <option value="ALL">{getTranslation(lang, 'allMachines')} ({data.machines.length})</option>
          {data.machines.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {activeTab === 'diesel' ? (
          <>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
              <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'totalDiesel')}</p>
              <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-rose-600">
                {formatINR(dieselTotals.cost)}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
              <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'litersFilled')}</p>
              <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-slate-900">
                {formatNumberIN(dieselTotals.liters)} Ltrs
              </p>
            </div>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs col-span-2 sm:col-span-1">
              <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'billsCount')}</p>
              <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-indigo-700">
                {filteredDiesel.length} {getTranslation(lang, 'billsCount')}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
              <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'totalMaintenance')}</p>
              <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-violet-700">
                {formatINR(maintTotals)}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
              <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'billsCount')}</p>
              <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-slate-900">
                {filteredMaint.length} {getTranslation(lang, 'billsCount')}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs col-span-2 sm:col-span-1">
              <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'dieselPlusSpares')}</p>
              <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-rose-700">
                {formatINR(dieselTotals.cost + maintTotals)}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Content List */}
      {activeTab === 'diesel' ? (
        filteredDiesel.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 border border-slate-200/90 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Fuel className="w-6 h-6" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900">{getTranslation(lang, 'noDieselLogs')}</h3>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              Track fuel fills, liters, cost and vendor receipts for every machine in your fleet.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
            <div className="divide-y divide-slate-100">
              {filteredDiesel.map((d, index) => {
                const machine = machineMap.get(d.machineId);
                return (
                  <div key={d.id} className="p-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {index + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {machine?.name ?? 'Machine'}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-mono">
                            {formatNumberIN(d.liters)} Ltrs @ ₹{d.ratePerLiter}/L
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {formatDateIN(d.date)}
                          </span>
                        </div>
                        {(d.vendor || d.notes) && (
                          <p className="text-xs text-slate-500 mt-1 truncate">
                            {d.vendor ? `Vendor: ${d.vendor}` : ''} {d.notes ? `· ${d.notes}` : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-rose-600">
                        {formatINR(d.totalAmount)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditDiesel(d)}
                          aria-label="Edit diesel log"
                          className="p-2 rounded-xl text-slate-400 hover:text-navy-900 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteDieselTarget(d)}
                          aria-label="Delete diesel log"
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
        )
      ) : (
        filteredMaint.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 border border-slate-200/90 text-center">
            <div className="w-12 h-12 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center mx-auto">
              <Wrench className="w-6 h-6" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900">{getTranslation(lang, 'noMaintenance')}</h3>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              Track spare parts, engine oil, hydraulic repairs, tires, and mechanic labor bills for your fleet.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
            <div className="divide-y divide-slate-100">
              {filteredMaint.map((e, index) => {
                const machine = machineMap.get(e.machineId);
                return (
                  <div key={e.id} className="p-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {index + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {e.description}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-violet-50 text-violet-700">
                            {machine?.name ?? 'Machine'} ({e.category})
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {formatDateIN(e.date)}
                          </span>
                        </div>
                        {e.vendor && (
                          <p className="text-xs text-slate-500 mt-1 truncate">
                            Vendor: {e.vendor}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-violet-700">
                        {formatINR(e.amount)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditMaint(e)}
                          aria-label="Edit expense"
                          className="p-2 rounded-xl text-slate-400 hover:text-navy-900 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteMaintTarget(e)}
                          aria-label="Delete expense"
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
        )
      )}

      {/* Diesel Modal */}
      <Modal
        open={dieselModalOpen}
        onClose={() => setDieselModalOpen(false)}
        title={dieselForm.id ? 'Edit Diesel Log' : 'Record Diesel Fill'}
      >
        <form onSubmit={handleDieselSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Machine *</label>
            <select
              value={dieselForm.machineId}
              onChange={(e) => setDieselForm({ ...dieselForm, machineId: e.target.value })}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                value={dieselForm.date}
                onChange={(e) => setDieselForm({ ...dieselForm, date: e.target.value })}
                required
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Liters Filled *</label>
              <input
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                required
                value={dieselForm.liters}
                onChange={(e) => setDieselForm({ ...dieselForm, liters: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Rate per Liter (₹) *</label>
              <input
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                required
                value={dieselForm.ratePerLiter}
                onChange={(e) => setDieselForm({ ...dieselForm, ratePerLiter: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Amount (₹)</label>
              <div className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm font-mono font-bold text-slate-900">
                {formatINR((Number(dieselForm.liters) || 0) * (Number(dieselForm.ratePerLiter) || 0))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor / Petrol Pump</label>
              <input
                type="text"
                value={dieselForm.vendor}
                onChange={(e) => setDieselForm({ ...dieselForm, vendor: e.target.value })}
                placeholder="e.g., Indian Oil Pump"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Meter Reading / Hour Meter</label>
              <input
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                value={dieselForm.meterReading}
                onChange={(e) => setDieselForm({ ...dieselForm, meterReading: e.target.value })}
                placeholder="e.g., 4820 hrs"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes (Optional)</label>
            <input
              type="text"
              value={dieselForm.notes}
              onChange={(e) => setDieselForm({ ...dieselForm, notes: e.target.value })}
              placeholder="e.g., Drum fill at site"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDieselModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              {getTranslation(lang, 'cancel')}
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              {getTranslation(lang, 'save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Maintenance Modal */}
      <Modal
        open={maintModalOpen}
        onClose={() => setMaintModalOpen(false)}
        title={maintForm.id ? 'Edit Maintenance Expense' : 'Record Maintenance / Spare Bill'}
      >
        <form onSubmit={handleMaintSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Machine *</label>
            <select
              value={maintForm.machineId}
              onChange={(e) => setMaintForm({ ...maintForm, machineId: e.target.value })}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                value={maintForm.date}
                onChange={(e) => setMaintForm({ ...maintForm, date: e.target.value })}
                required
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={maintForm.category}
                onChange={(e) => setMaintForm({ ...maintForm, category: e.target.value as ExpenseCategory })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description / Part Name *</label>
            <input
              type="text"
              required
              value={maintForm.description}
              onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })}
              placeholder="e.g., Hydraulic pump repair & new oil"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹) *</label>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                required
                value={maintForm.amount}
                onChange={(e) => setMaintForm({ ...maintForm, amount: e.target.value })}
                placeholder="e.g., 4500"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor / Mechanic Name</label>
              <input
                type="text"
                value={maintForm.vendor}
                onChange={(e) => setMaintForm({ ...maintForm, vendor: e.target.value })}
                placeholder="e.g., Balaji Hydraulics workshop"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMaintModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              {getTranslation(lang, 'cancel')}
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              {getTranslation(lang, 'save')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteDieselTarget)}
        onClose={() => setDeleteDieselTarget(null)}
        onConfirm={() => {
          if (deleteDieselTarget) {
            deleteDieselLog(deleteDieselTarget.id);
            setDeleteDieselTarget(null);
            onNotify('Diesel log deleted', 'info');
          }
        }}
        title="Delete Diesel Log?"
        message="Are you sure you want to delete this diesel fill record?"
        confirmLabel="Delete"
        destructive
      />

      <ConfirmDialog
        open={Boolean(deleteMaintTarget)}
        onClose={() => setDeleteMaintTarget(null)}
        onConfirm={() => {
          if (deleteMaintTarget) {
            deleteMaintenanceExpense(deleteMaintTarget.id);
            setDeleteMaintTarget(null);
            onNotify('Maintenance bill deleted', 'info');
          }
        }}
        title="Delete Maintenance Bill?"
        message="Are you sure you want to delete this repair / maintenance record?"
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}
