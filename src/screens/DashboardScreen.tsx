import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ClipboardList,
  Lock,
  Pencil,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FleetStore } from '../hooks/useFleetStore';
import { ScreenId } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';
import { formatDateIN, formatINR, formatNumberIN, getContractUnitLabel } from '../utils/format';

interface DashboardScreenProps {
  store: FleetStore;
  onNavigate: (screen: ScreenId) => void;
  lang: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

export function DashboardScreen({ store, onNavigate, lang, onNotify }: DashboardScreenProps) {
  const { data, metrics, hasAnyData, setCompanyName, clearSampleData } = store;

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(data.companyName);

  const QUICK_NAV_ITEMS: {
    id: ScreenId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconBg: string;
    iconColor: string;
  }[] = [
    { id: 'machines', label: getTranslation(lang, 'machines'), icon: Truck, iconBg: 'bg-amber-100', iconColor: 'text-amber-600' },
    { id: 'parties', label: getTranslation(lang, 'parties'), icon: Users, iconBg: 'bg-blue-100', iconColor: 'text-blue-600' },
    { id: 'worklogs', label: getTranslation(lang, 'workLogs'), icon: ClipboardList, iconBg: 'bg-indigo-100', iconColor: 'text-indigo-600' },
    { id: 'payments', label: getTranslation(lang, 'payments'), icon: ClipboardList, iconBg: 'bg-emerald-100', iconColor: 'text-emerald-600' },
    { id: 'diesel', label: getTranslation(lang, 'diesel'), icon: Truck, iconBg: 'bg-rose-100', iconColor: 'text-rose-600' },
    { id: 'expenses', label: getTranslation(lang, 'expenses'), icon: Truck, iconBg: 'bg-violet-100', iconColor: 'text-violet-600' },
    { id: 'drivers', label: getTranslation(lang, 'drivers'), icon: Users, iconBg: 'bg-teal-100', iconColor: 'text-teal-600' },
    { id: 'reports', label: getTranslation(lang, 'reports'), icon: ClipboardList, iconBg: 'bg-sky-100', iconColor: 'text-sky-700' },
    { id: 'khatabook', label: lang === 'hi' ? 'खाताबुक' : 'Khatabook', icon: BookOpen, iconBg: 'bg-purple-100', iconColor: 'text-purple-700' },
  ];

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    setCompanyName(nameDraft.trim());
    setEditingName(false);
    onNotify('Company name updated');
  };

  const recentWorkLogs = [...data.workLogs]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 2);

  const machineMap = new Map(data.machines.map((m) => [m.id, m]));
  const partyMap = new Map(data.parties.map((p) => [p.id, p]));

  return (
    <div className="space-y-3">
      {/* Dark Navy Company Hero Banner */}
      <section className="bg-navy-900 text-white rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-sky-300/90">{getTranslation(lang, 'subtitle')}</p>

            {editingName ? (
              <form onSubmit={handleSaveName} className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Enter company name"
                  autoFocus
                  maxLength={60}
                  className="flex-1 min-w-[180px] max-w-md min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder:text-slate-400 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-navy-950 font-bold text-xs inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  {getTranslation(lang, 'save')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(data.companyName);
                    setEditingName(false);
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-medium text-xs inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  {getTranslation(lang, 'cancel')}
                </button>
              </form>
            ) : (
              <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white break-words">
                  {data.companyName}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(data.companyName);
                    setEditingName(true);
                  }}
                  aria-label="Edit company name"
                  className="min-h-[32px] px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{getTranslation(lang, 'edit')}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
          </div>
        </div>

        {/* Highlight Receivables & Income Strip inside Navy Banner */}
        <div className="mt-3.5 pt-3 border-t border-white/10 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onNavigate('parties')}
            className="text-left group focus-visible:outline-none rounded-lg"
          >
            <p className="text-[11px] text-slate-300 font-medium">{getTranslation(lang, 'receivables')}</p>
            <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-amber-400 truncate">
              {formatINR(metrics.totalReceivables)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('worklogs')}
            className="text-left group focus-visible:outline-none rounded-lg"
          >
            <p className="text-[11px] text-slate-300 font-medium">{getTranslation(lang, 'totalIncome')}</p>
            <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-400 truncate">
              {formatINR(metrics.totalIncome)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('diesel')}
            className="text-left group focus-visible:outline-none rounded-lg"
          >
            <p className="text-[11px] text-slate-300 font-medium">{getTranslation(lang, 'fleetExpenses')}</p>
            <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-rose-300 truncate">
              {formatINR(metrics.totalFleetExpenses)}
            </p>
          </button>
        </div>
      </section>

      {/* Single Compact 2-Column Row for Total Machines and Total Parties */}
      <section className="grid grid-cols-2 gap-3" aria-label="Key counts">
        <button
          type="button"
          onClick={() => onNavigate('machines')}
          className="bg-white rounded-2xl p-3.5 border border-slate-200/90 text-left hover:border-slate-300 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'totalMachines')}</p>
            <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-slate-900">
              {metrics.totalMachines}
            </p>
            <p className="text-[10px] text-slate-400 truncate mt-0.5">
              {metrics.activeMachines} {getTranslation(lang, 'activeMachines')} · {metrics.maintenanceMachines} {getTranslation(lang, 'maintMachines')}
            </p>
          </div>
          <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('parties')}
          className="bg-white rounded-2xl p-3.5 border border-slate-200/90 text-left hover:border-slate-300 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'totalParties')}</p>
            <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-slate-900">
              {metrics.totalParties}
            </p>
            <p className="text-[10px] text-slate-400 truncate mt-0.5">
              {metrics.partiesWithDues} {getTranslation(lang, 'pendingDues')}
            </p>
          </div>
          <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </span>
        </button>
      </section>

      {/* Compact 9-Icon Quick Navigation (3x3 Grid) */}
      <section className="bg-white rounded-2xl p-3.5 border border-slate-200/90">
        <div className="grid grid-cols-3 gap-2">
          {QUICK_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="flex flex-col items-center justify-center p-2 rounded-xl hover:bg-slate-50 active:scale-[0.98] transition-all text-center min-h-[60px]"
              >
                <span className={`w-8 h-8 rounded-lg ${item.iconBg} ${item.iconColor} flex items-center justify-center shadow-2xs`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="mt-1 text-[11px] font-semibold text-slate-800 leading-tight truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Work Logs (At most 2 compact rows, hide empty box when 0 logs) */}
      {recentWorkLogs.length > 0 && (
        <section className="bg-white rounded-2xl p-3.5 border border-slate-200/90">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h3 className="text-xs font-bold text-slate-900">{getTranslation(lang, 'recentWorkLogs')}</h3>
            <button
              type="button"
              onClick={() => onNavigate('worklogs')}
              className="text-[11px] font-semibold text-navy-900 hover:underline whitespace-nowrap"
            >
              {getTranslation(lang, 'viewAll')}
            </button>
          </div>

          <div className="divide-y divide-slate-100 mt-1">
            {recentWorkLogs.map((log) => {
              const machine = machineMap.get(log.machineId);
              const party = partyMap.get(log.partyId);
              return (
                <div key={log.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {party?.name ?? 'Party'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {machine?.name ?? 'Machine'} · {formatDateIN(log.date)} ·{' '}
                      {formatNumberIN(log.quantity)} {getContractUnitLabel(log.contractType, log.quantity)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums font-bold text-slate-900">
                    {formatINR(log.totalAmount)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {recentWorkLogs.length === 0 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => onNavigate('worklogs')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition-colors inline-flex items-center gap-1.5"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>{getTranslation(lang, 'logFirstWork')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
