import React, { useMemo, useState } from 'react';
import {
  Download,
  FileDown,
  Filter,
  MessageCircle,
  ReceiptText,
  RotateCcw,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import { FleetStore } from '../hooks/useFleetStore';
import { DriverEntryType } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';
import {
  buildPartyWhatsAppMessage,
  buildWhatsAppUrl,
  formatINR,
  formatNumberIN,
  round2,
  todayISO,
} from '../utils/format';
import { PdfAuditFilter } from '../utils/pdfReport';

interface ReportsScreenProps {
  store: FleetStore;
  onDownloadPdf: (filter?: PdfAuditFilter) => void;
  lang: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

type DatePreset = 'ALL' | '7D' | '30D' | 'THIS_MONTH';

function getDaysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMonthStartISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

export function ReportsScreen({ store, onDownloadPdf, lang, onNotify }: ReportsScreenProps) {
  const { data, partyBalances } = store;
  const isHi = lang === 'hi';

  const [preset, setPreset] = useState<DatePreset>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedMachineId, setSelectedMachineId] = useState<string>('ALL');

  const applyPreset = (next: DatePreset) => {
    setPreset(next);
    if (next === 'ALL') {
      setStartDate('');
      setEndDate('');
    } else if (next === '7D') {
      setStartDate(getDaysAgoISO(7));
      setEndDate(todayISO());
    } else if (next === '30D') {
      setStartDate(getDaysAgoISO(30));
      setEndDate(todayISO());
    } else if (next === 'THIS_MONTH') {
      setStartDate(getMonthStartISO());
      setEndDate(todayISO());
    }
  };

  const resetFilters = () => {
    setPreset('ALL');
    setStartDate('');
    setEndDate('');
    setSelectedMachineId('ALL');
  };

  const machineMap = useMemo(() => new Map(data.machines.map((m) => [m.id, m])), [data.machines]);
  const partyMap = useMemo(() => new Map(data.parties.map((p) => [p.id, p])), [data.parties]);

  // Filtered Audit Datasets
  const audit = useMemo(() => {
    const inRange = (iso: string) => {
      if (startDate && iso < startDate) return false;
      if (endDate && iso > endDate) return false;
      return true;
    };
    const matchMachine = (mId: string) => selectedMachineId === 'ALL' || mId === selectedMachineId;

    const workLogs = data.workLogs.filter((w) => inRange(w.date) && matchMachine(w.machineId));
    const payments = data.payments.filter((p) => inRange(p.date));
    const dieselLogs = data.dieselLogs.filter((d) => inRange(d.date) && matchMachine(d.machineId));
    const maintenanceExpenses = data.maintenanceExpenses.filter(
      (e) => inRange(e.date) && matchMachine(e.machineId)
    );

    const driverIdsForFilter =
      selectedMachineId && selectedMachineId !== 'ALL'
        ? new Set(data.drivers.filter((d) => d.machineId === selectedMachineId).map((d) => d.id))
        : null;

    const driverTransactions = data.driverTransactions.filter(
      (t) => inRange(t.date) && (!driverIdsForFilter || driverIdsForFilter.has(t.driverId))
    );

    const grossRevenue = round2(workLogs.reduce((acc, w) => acc + w.totalAmount, 0));
    const baseRevenue = round2(workLogs.reduce((acc, w) => acc + w.baseAmount, 0));
    const cgstTotal = round2(workLogs.reduce((acc, w) => acc + w.cgstAmount, 0));
    const sgstTotal = round2(workLogs.reduce((acc, w) => acc + w.sgstAmount, 0));
    const totalGst = round2(cgstTotal + sgstTotal);

    const totalCollected = round2(payments.reduce((acc, p) => acc + p.amount, 0));
    const totalDieselCost = round2(dieselLogs.reduce((acc, d) => acc + d.totalAmount, 0));
    const totalDieselLiters = round2(dieselLogs.reduce((acc, d) => acc + d.liters, 0));
    const totalMaintenanceCost = round2(maintenanceExpenses.reduce((acc, e) => acc + e.amount, 0));
    const totalDriverCost = round2(
      driverTransactions
        .filter((t) => t.type === DriverEntryType.Wage)
        .reduce((acc, t) => acc + t.wageAmount + t.bhattaAmount, 0)
    );

    const totalCosts = round2(totalDieselCost + totalMaintenanceCost + totalDriverCost);
    const netProfit = round2(baseRevenue - totalCosts);
    const profitMarginPct = baseRevenue > 0 ? round2((netProfit / baseRevenue) * 100) : 0;
    const costToIncomeRatio = baseRevenue > 0 ? round2((totalCosts / baseRevenue) * 100) : 0;

    // Machine Profitability Leaderboard
    const machineLeaderboard = data.machines
      .filter((m) => selectedMachineId === 'ALL' || m.id === selectedMachineId)
      .map((machine) => {
        const mLogs = workLogs.filter((w) => w.machineId === machine.id);
        const mDiesel = dieselLogs.filter((d) => d.machineId === machine.id);
        const mMaint = maintenanceExpenses.filter((e) => e.machineId === machine.id);
        const mDriverIds = new Set(data.drivers.filter((d) => d.machineId === machine.id).map((d) => d.id));
        const mDriverCost = round2(
          driverTransactions
            .filter((t) => mDriverIds.has(t.driverId) && t.type === DriverEntryType.Wage)
            .reduce((acc, t) => acc + t.wageAmount + t.bhattaAmount, 0)
        );

        const mRev = round2(mLogs.reduce((a, w) => a + w.baseAmount, 0));
        const mGross = round2(mLogs.reduce((a, w) => a + w.totalAmount, 0));
        const mDieselCost = round2(mDiesel.reduce((a, d) => a + d.totalAmount, 0));
        const mMaintCost = round2(mMaint.reduce((a, e) => a + e.amount, 0));
        const mTotalExp = round2(mDieselCost + mMaintCost + mDriverCost);
        const mNetProfit = round2(mRev - mTotalExp);

        return {
          machine,
          revenue: mGross,
          baseRevenue: mRev,
          dieselCost: mDieselCost,
          maintenanceCost: mMaintCost,
          driverCost: mDriverCost,
          totalExpenses: mTotalExp,
          netProfit: mNetProfit,
          workLogCount: mLogs.length,
        };
      })
      .sort((a, b) => b.netProfit - a.netProfit);

    return {
      workLogs,
      payments,
      dieselLogs,
      maintenanceExpenses,
      driverTransactions,
      grossRevenue,
      baseRevenue,
      cgstTotal,
      sgstTotal,
      totalGst,
      totalCollected,
      totalDieselCost,
      totalDieselLiters,
      totalMaintenanceCost,
      totalDriverCost,
      totalCosts,
      netProfit,
      profitMarginPct,
      costToIncomeRatio,
      machineLeaderboard,
    };
  }, [data, startDate, endDate, selectedMachineId]);

  const handleExportCsv = () => {
    const headers = ['Type', 'Date', 'Machine/Party', 'Details', 'Amount (INR)'];
    const rows: string[][] = [];

    audit.workLogs.forEach((w) => {
      const mName = machineMap.get(w.machineId)?.name ?? (isHi ? 'मशीन' : 'Machine');
      const pName = partyMap.get(w.partyId)?.name ?? (isHi ? 'पार्टी' : 'Party');
      rows.push([
        'Work Log',
        w.date,
        `"${pName} / ${mName}"`,
        `"${w.quantity} ${w.contractType} @ ₹${w.rate}"`,
        String(w.totalAmount),
      ]);
    });

    audit.payments.forEach((p) => {
      const pName = partyMap.get(p.partyId)?.name ?? (isHi ? 'पार्टी' : 'Party');
      rows.push([
        'Payment Received',
        p.date,
        `"${pName}"`,
        `"${p.mode} ${p.reference ? `- Ref: ${p.reference}` : ''}"`,
        String(p.amount),
      ]);
    });

    audit.dieselLogs.forEach((d) => {
      const mName = machineMap.get(d.machineId)?.name ?? (isHi ? 'मशीन' : 'Machine');
      rows.push([
        'Diesel Expense',
        d.date,
        `"${mName}"`,
        `"${d.liters} Ltrs @ ₹${d.ratePerLiter}"`,
        String(d.totalAmount),
      ]);
    });

    audit.maintenanceExpenses.forEach((e) => {
      const mName = machineMap.get(e.machineId)?.name ?? (isHi ? 'मशीन' : 'Machine');
      rows.push([
        'Maintenance',
        e.date,
        `"${mName}"`,
        `"${e.category}: ${e.description}"`,
        String(e.amount),
      ]);
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `APS_Construction_Audit_${todayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(isHi ? 'CSV ऑडिट लेज़र सफलतापूर्वक डाउनलोड हो गया' : 'CSV audit ledger exported successfully');
  };

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{getTranslation(lang, 'reportsTitle')}</h2>
          <p className="text-xs text-slate-500">
            {getTranslation(lang, 'reportsSubtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-2xs"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>{getTranslation(lang, 'exportCsv')}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onDownloadPdf({
                startDate: startDate || undefined,
                endDate: endDate || undefined,
                machineId: selectedMachineId,
              })
            }
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
          >
            <FileDown className="w-4 h-4" />
            <span>{getTranslation(lang, 'downloadPdf')}</span>
          </button>
        </div>
      </div>

      {/* Audit Filters Card (Date Range + Presets + Machine) */}
      <section className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 space-y-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Filter className="w-4 h-4 text-navy-900" />
            <span>{getTranslation(lang, 'machineFilter')}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'ALL', label: getTranslation(lang, 'allTime') },
                { id: '7D', label: getTranslation(lang, 'last7d') },
                { id: '30D', label: getTranslation(lang, 'last30d') },
                { id: 'THIS_MONTH', label: getTranslation(lang, 'thisMonth') },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPreset(item.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  preset === item.id ? 'bg-navy-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{getTranslation(lang, 'startDate')}</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPreset('ALL');
              }}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{getTranslation(lang, 'endDate')}</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPreset('ALL');
              }}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{getTranslation(lang, 'machineFilter')}</label>
            <select
              value={selectedMachineId}
              onChange={(e) => setSelectedMachineId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20"
            >
              <option value="ALL">{getTranslation(lang, 'allMachines')} ({data.machines.length})</option>
              {data.machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(startDate || endDate || selectedMachineId !== 'ALL' || preset !== 'ALL') && (
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{getTranslation(lang, 'resetFilters')}</span>
            </button>
          </div>
        )}
      </section>

      {/* Section 1: Master Profit & Loss (P&L) Audit */}
      <section className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 space-y-4 shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-navy-900 text-white flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{getTranslation(lang, 'masterPnl')}</h3>
            <p className="text-[11px] text-slate-500">
              {isHi
                ? `${audit.workLogs.length} काम लॉग · ${audit.dieselLogs.length} डीजल एंट्री · ${audit.maintenanceExpenses.length} मरम्मत बिल`
                : `${audit.workLogs.length} work logs · ${audit.dieselLogs.length} diesel fills · ${audit.maintenanceExpenses.length} repair bills`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100">
            <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'grossRevenue')}</p>
            <p className="mt-1 text-lg font-extrabold font-mono tabular-nums text-slate-900">
              {formatINR(audit.grossRevenue)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {isHi
                ? `मूल राशि: ${formatINR(audit.baseRevenue)} · GST: ${formatINR(audit.totalGst)}`
                : `Base: ${formatINR(audit.baseRevenue)} · GST: ${formatINR(audit.totalGst)}`}
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100">
            <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'totalCosts')}</p>
            <p className="mt-1 text-lg font-extrabold font-mono tabular-nums text-rose-600">
              {formatINR(audit.totalCosts)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {getTranslation(lang, 'dieselSparesDriver')}
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100">
            <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'netProfit')}</p>
            <p className={`mt-1 text-lg font-extrabold font-mono tabular-nums ${audit.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {formatINR(audit.netProfit)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {getTranslation(lang, 'excludingGst')}
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100">
            <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'profitMargin')}</p>
            <p className="mt-1 text-lg font-extrabold font-mono tabular-nums text-indigo-700">
              {audit.profitMarginPct}%
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {getTranslation(lang, 'costToIncomeRatio')}: {audit.costToIncomeRatio}%
            </p>
          </div>
        </div>

        {/* Expense Breakdown Progress Bars */}
        <div className="pt-2 space-y-2">
          <p className="text-xs font-bold text-slate-800">{getTranslation(lang, 'expenseBreakdown')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-rose-50/70 rounded-xl p-3 border border-rose-100">
              <div className="flex justify-between font-semibold text-rose-900 mb-1">
                <span>{getTranslation(lang, 'dieselAndFuel')}</span>
                <span className="font-mono">{formatINR(audit.totalDieselCost)}</span>
              </div>
              <p className="text-[10px] text-rose-700 font-mono">
                {isHi
                  ? `${formatNumberIN(audit.totalDieselLiters)} लीटर डीजल खपत`
                  : `${formatNumberIN(audit.totalDieselLiters)} Liters consumed`}
              </p>
            </div>

            <div className="bg-violet-50/70 rounded-xl p-3 border border-violet-100">
              <div className="flex justify-between font-semibold text-violet-900 mb-1">
                <span>{getTranslation(lang, 'maintenanceAndSpares')}</span>
                <span className="font-mono">{formatINR(audit.totalMaintenanceCost)}</span>
              </div>
              <p className="text-[10px] text-violet-700 font-mono">
                {isHi
                  ? `${audit.maintenanceExpenses.length} मरम्मत बिल`
                  : `${audit.maintenanceExpenses.length} repair bills`}
              </p>
            </div>

            <div className="bg-teal-50/70 rounded-xl p-3 border border-teal-100">
              <div className="flex justify-between font-semibold text-teal-900 mb-1">
                <span>{getTranslation(lang, 'driverWagesBhatta')}</span>
                <span className="font-mono">{formatINR(audit.totalDriverCost)}</span>
              </div>
              <p className="text-[10px] text-teal-700 font-mono">
                {isHi ? `${data.drivers.length} ड्राइवर / ऑपरेटर` : `${data.drivers.length} operators`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Machine Profitability Leaderboard */}
      <section className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 space-y-3.5 shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-500 text-navy-950 flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{getTranslation(lang, 'machineLeaderboard')}</h3>
            <p className="text-[11px] text-slate-500">
              {isHi
                ? 'शुद्ध लाभ (मूल आय − कुल खर्च) के अनुसार क्रमबद्ध'
                : 'Ranked by net operating profit (Base Revenue - Total Expenses)'}
            </p>
          </div>
        </div>

        {audit.machineLeaderboard.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-4 text-center">
            {isHi ? 'चुने गए फ़िल्टर के लिए कोई मशीन रिकॉर्ड नहीं मिला।' : 'No machine records found for selected filter.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {audit.machineLeaderboard.map((item, index) => (
              <div key={item.machine.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center shrink-0 ${
                      index === 0
                        ? 'bg-amber-100 text-amber-800'
                        : index === 1
                        ? 'bg-slate-200 text-slate-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    #{index + 1}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">{item.machine.name}</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {isHi
                        ? `${item.workLogCount} शिफ्ट · आय: ${formatINR(item.baseRevenue)} · खर्च: ${formatINR(item.totalExpenses)}`
                        : `${item.workLogCount} work shifts · Rev: ${formatINR(item.baseRevenue)} · Exp: ${formatINR(item.totalExpenses)}`}
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right font-mono">
                  <p className={`text-sm sm:text-base font-extrabold ${item.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {formatINR(item.netProfit)}
                  </p>
                  <p className="text-[10px] text-slate-400">{isHi ? 'शुद्ध लाभ' : 'Net Profit'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: GST Tax Ledger Summary */}
      <section className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 space-y-3.5 shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
            <ReceiptText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isHi ? 'GST टैक्स लेज़र (CGST और SGST सारांश)' : 'GST Tax Ledger (CGST & SGST Summary)'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isHi
                ? 'वर्क लॉग मूल राशि पर आधारित आउटपुट टैक्स देनदारी'
                : 'Output tax liability calculated on work log base amounts'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <p className="text-[11px] font-medium text-slate-500">
              {isHi ? 'कुल कर योग्य राशि' : 'Total Taxable'}
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900">
              {formatINR(audit.baseRevenue)}
            </p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <p className="text-[11px] font-medium text-slate-500">
              {isHi ? 'कुल CGST' : 'Total CGST'}
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-bold font-mono tabular-nums text-indigo-700">
              {formatINR(audit.cgstTotal)}
            </p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <p className="text-[11px] font-medium text-slate-500">
              {isHi ? 'कुल SGST' : 'Total SGST'}
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-bold font-mono tabular-nums text-indigo-700">
              {formatINR(audit.sgstTotal)}
            </p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <p className="text-[11px] font-medium text-slate-500">
              {isHi ? 'कुल आउटपुट GST' : 'Total Output GST'}
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700">
              {formatINR(audit.totalGst)}
            </p>
          </div>
        </div>
      </section>

      {/* Section 4: Party Receivables Balances Summary */}
      <section className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 space-y-3.5 shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isHi ? 'पार्टी बकाया लेज़र' : 'Party Receivables Ledger'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isHi
                ? '1-टैप WhatsApp रिमाइंडर के साथ ग्राहकों का बकाया हिसाब'
                : 'Outstanding client balances with 1-tap WhatsApp reminder'}
            </p>
          </div>
        </div>

        {partyBalances.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-4 text-center">
            {isHi ? 'अभी कोई पार्टी दर्ज नहीं है।' : 'No parties registered yet.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {partyBalances.map(({ party, billed, paid, pending }) => {
              const waMsg = buildPartyWhatsAppMessage({
                companyName: data.companyName,
                party,
                billed,
                paid,
                pending,
                recentLogs: data.workLogs.filter((w) => w.partyId === party.id),
              });
              const waUrl = buildWhatsAppUrl(party.phone, waMsg);

              return (
                <div key={party.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{party.name}</p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                      {isHi
                        ? `कुल बिल ${formatINR(billed)} · जमा ${formatINR(paid)}`
                        : `Billed ${formatINR(billed)} · Paid ${formatINR(paid)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-rose-600">
                      {formatINR(pending)}
                    </span>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={
                        isHi
                          ? `${party.name} को WhatsApp रिमाइंडर भेजें`
                          : `Share WhatsApp reminder with ${party.name}`
                      }
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <footer className="pt-6 pb-2 text-center text-xs text-slate-400 border-t border-slate-200/60">
        {getTranslation(lang, 'footerCopyright')}
      </footer>
    </div>
  );
}