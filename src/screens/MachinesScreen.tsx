import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Truck, Wrench } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { FleetStore } from '../hooks/useFleetStore';
import { Machine, MachineStatus } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';
import { formatINR, formatNumberIN } from '../utils/format';

interface MachinesScreenProps {
  store: FleetStore;
  lang: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

const MACHINE_CATEGORIES = [
  'Backhoe Loader',
  'Excavator',
  'Bulldozer',
  'Wheel Loader',
  'Road Roller',
  'Motor Grader',
  'Tipper / Dumper',
  'Crane / Hydra',
  'Transit Mixer',
  'Other',
];

interface MachineFormState {
  id?: string;
  name: string;
  category: string;
  registrationNo: string;
  hourlyRate: string;
  dailyRate: string;
  tripRate: string;
  monthlyRate: string;
  status: MachineStatus;
  notes: string;
}

const EMPTY_FORM: MachineFormState = {
  name: '',
  category: 'Backhoe Loader',
  registrationNo: '',
  hourlyRate: '1100',
  dailyRate: '8500',
  tripRate: '1800',
  monthlyRate: '165000',
  status: MachineStatus.Active,
  notes: '',
};

export function MachinesScreen({ store, lang, onNotify }: MachinesScreenProps) {
  const { machineSummaries, saveMachine, deleteMachine, toggleMachineStatus } = store;

  const [filterStatus, setFilterStatus] = useState<'ALL' | MachineStatus>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<MachineFormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Machine | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return machineSummaries.filter(({ machine }) => {
      if (filterStatus !== 'ALL' && machine.status !== filterStatus) return false;
      if (!q) return true;
      return (
        machine.name.toLowerCase().includes(q) ||
        machine.registrationNo.toLowerCase().includes(q) ||
        machine.category.toLowerCase().includes(q)
      );
    });
  }, [machineSummaries, filterStatus, search]);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (m: Machine) => {
    setForm({
      id: m.id,
      name: m.name,
      category: m.category,
      registrationNo: m.registrationNo,
      hourlyRate: String(m.hourlyRate),
      dailyRate: String(m.dailyRate),
      tripRate: String(m.tripRate),
      monthlyRate: String(m.monthlyRate),
      status: m.status,
      notes: m.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    saveMachine({
      id: form.id,
      name: form.name.trim(),
      category: form.category,
      registrationNo: form.registrationNo.trim().toUpperCase(),
      hourlyRate: Math.max(0, Number(form.hourlyRate) || 0),
      dailyRate: Math.max(0, Number(form.dailyRate) || 0),
      tripRate: Math.max(0, Number(form.tripRate) || 0),
      monthlyRate: Math.max(0, Number(form.monthlyRate) || 0),
      status: form.status,
      notes: form.notes.trim() || undefined,
    });
    setModalOpen(false);
    onNotify(form.id ? 'Machine updated' : 'Machine added to fleet');
  };

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{getTranslation(lang, 'machinesTitle')}</h2>
          <p className="text-xs text-slate-500">
            {getTranslation(lang, 'machinesSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{getTranslation(lang, 'addMachine')}</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={getTranslation(lang, 'searchMachines')}
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
          {(['ALL', MachineStatus.Active, MachineStatus.Maintenance] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filterStatus === status
                  ? 'bg-navy-900 text-white'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {status === 'ALL'
                ? getTranslation(lang, 'filterAll')
                : status === MachineStatus.Active
                ? getTranslation(lang, 'filterActive')
                : getTranslation(lang, 'filterMaint')}
            </button>
          ))}
        </div>
      </div>

      {/* Machines List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-slate-200/90 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Truck className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">{getTranslation(lang, 'noMachines')}</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            {getTranslation(lang, 'noMachinesDesc')}
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="mt-4 min-h-[40px] px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{getTranslation(lang, 'addFirstMachine')}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map(({ machine, revenue, totalExpenses, netProfit, workLogCount }) => {
            const isActive = machine.status === MachineStatus.Active;
            return (
              <div
                key={machine.id}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700">
                        {machine.category}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 mt-1">{machine.name}</h3>
                      {machine.registrationNo && (
                        <p className="text-xs text-slate-500 font-mono mt-0.5">{machine.registrationNo}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleMachineStatus(machine.id)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1 ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>{getTranslation(lang, 'filterActive')}</span>
                        </>
                      ) : (
                        <>
                          <Wrench className="w-3 h-3" />
                          <span>{getTranslation(lang, 'filterMaint')}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Rates Grid */}
                  <div className="mt-3.5 grid grid-cols-4 gap-2 bg-slate-50 rounded-xl p-2.5 border border-slate-100 text-center font-mono">
                    <div>
                      <p className="text-[10px] text-slate-500 font-sans">Hourly</p>
                      <p className="text-xs font-bold text-slate-900">₹{formatNumberIN(machine.hourlyRate)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-sans">Daily</p>
                      <p className="text-xs font-bold text-slate-900">₹{formatNumberIN(machine.dailyRate)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-sans">Trip</p>
                      <p className="text-xs font-bold text-slate-900">₹{formatNumberIN(machine.tripRate)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-sans">Monthly</p>
                      <p className="text-xs font-bold text-slate-900">₹{formatNumberIN(machine.monthlyRate)}</p>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Net P&L: </span>
                    <span className={`font-bold font-mono ${netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {formatINR(netProfit)}
                    </span>
                    <span className="text-slate-400 text-[11px] ml-1.5">({workLogCount} logs)</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(machine)}
                      aria-label="Edit machine"
                      className="p-2 rounded-xl text-slate-400 hover:text-navy-900 hover:bg-slate-100 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(machine)}
                      aria-label="Delete machine"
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
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Machine & Rates' : 'Add New Machine'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Machine Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., JCB 3DX Backhoe"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              >
                {MACHINE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Registration / Fleet No.</label>
              <input
                type="text"
                value={form.registrationNo}
                onChange={(e) => setForm({ ...form, registrationNo: e.target.value })}
                placeholder="e.g., MP04AB1234"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          {/* Rental Rates Grid */}
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/90 space-y-3">
            <p className="text-xs font-bold text-slate-800">Default Rental Rates (₹)</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Hourly Rate (₹/hr)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={form.hourlyRate}
                  onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Daily Rate (₹/day)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={form.dailyRate}
                  onChange={(e) => setForm({ ...form, dailyRate: e.target.value })}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Trip Rate (₹/trip)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={form.tripRate}
                  onChange={(e) => setForm({ ...form, tripRate: e.target.value })}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Monthly Rate (₹/mo)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={form.monthlyRate}
                  onChange={(e) => setForm({ ...form, monthlyRate: e.target.value })}
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as MachineStatus })}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            >
              <option value={MachineStatus.Active}>Active (चालू)</option>
              <option value={MachineStatus.Maintenance}>Maintenance (मरम्मत)</option>
            </select>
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
            deleteMachine(deleteTarget.id);
            setDeleteTarget(null);
            onNotify('Machine removed from fleet', 'info');
          }
        }}
        title="Remove Machine?"
        message="Are you sure you want to remove this machine? Work logs associated with this machine will remain in records."
        confirmLabel="Remove"
        destructive
      />
    </div>
  );
}
