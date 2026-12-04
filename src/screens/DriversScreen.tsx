import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  HardHat,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { FleetStore } from '../hooks/useFleetStore';
import { Driver, DriverAttendanceStatus, DriverEntryType, PaymentMode, WageType } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';
import { formatDateIN, formatINR, formatNumberIN, round2, todayISO } from '../utils/format';

interface DriversScreenProps {
  store: FleetStore;
  lang: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

interface DriverFormState {
  id?: string;
  name: string;
  phone: string;
  machineId: string;
  wageType: WageType;
  baseRate: string;
  dailyBhatta: string;
}

interface WageFormState {
  driverId: string;
  date: string;
  units: string;
  wageAmount: string;
  bhattaDays: string;
  bhattaAmount: string;
  notes: string;
}

interface AdvanceFormState {
  driverId: string;
  date: string;
  amount: string;
  mode: PaymentMode;
  notes: string;
}

type DailyExpenseCategory = 'Kharchi' | 'Bhatta' | 'Advance' | 'Other';

interface DailyExpenseFormState {
  driverId: string;
  date: string;
  amount: string;
  category: DailyExpenseCategory;
  notes: string;
}

export function DriversScreen({ store, lang, onNotify }: DriversScreenProps) {
  const {
    data,
    driverHisabSummaries,
    metrics,
    saveDriver,
    deleteDriver,
    addDriverTransaction,
    deleteDriverTransaction,
    saveDriverAttendance,
    deleteDriverAttendance,
    saveDriverDailyExpense,
    deleteDriverDailyExpense,
  } = store;

  const isHi = lang === 'hi';

  const [expandedDriverId, setExpandedDriverId] = useState<string | null>(null);
  const [attendanceDate, setAttendanceDate] = useState<string>(todayISO());
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [wageModalOpen, setWageModalOpen] = useState(false);
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [dailyExpenseModalOpen, setDailyExpenseModalOpen] = useState(false);
  const [deleteDriverTarget, setDeleteDriverTarget] = useState<Driver | null>(null);

  const machineMap = useMemo(() => new Map(data.machines.map((m) => [m.id, m])), [data.machines]);

  const [driverForm, setDriverForm] = useState<DriverFormState>({
    name: '',
    phone: '',
    machineId: data.machines[0]?.id ?? '',
    wageType: WageType.Monthly,
    baseRate: '22000',
    dailyBhatta: '250',
  });

  const [wageForm, setWageForm] = useState<WageFormState>({
    driverId: '',
    date: todayISO(),
    units: '1',
    wageAmount: '0',
    bhattaDays: '0',
    bhattaAmount: '0',
    notes: '',
  });

  const [advanceForm, setAdvanceForm] = useState<AdvanceFormState>({
    driverId: '',
    date: todayISO(),
    amount: '',
    mode: PaymentMode.Cash,
    notes: '',
  });

  const [dailyExpenseForm, setDailyExpenseForm] = useState<DailyExpenseFormState>({
    driverId: '',
    date: todayISO(),
    amount: '',
    category: 'Kharchi',
    notes: '',
  });

  const activeWageDriver = useMemo(
    () => data.drivers.find((d) => d.id === wageForm.driverId),
    [data.drivers, wageForm.driverId]
  );

  const formatAttendanceLabel = (status: DriverAttendanceStatus) => {
    if (status === 'present') {
      return isHi ? 'उपस्थित' : 'Present';
    }
    return isHi ? 'अनुपस्थित' : 'Absent';
  };

  const formatCategoryLabel = (category: string) => {
    if (!isHi) return category;
    switch (category) {
      case 'Kharchi':
        return 'खर्ची';
      case 'Bhatta':
        return 'भत्ता';
      case 'Advance':
        return 'एडवांस';
      default:
        return 'अन्य खर्च';
    }
  };

  const openAddDriver = () => {
    setDriverForm({
      name: '',
      phone: '',
      machineId: data.machines[0]?.id ?? '',
      wageType: WageType.Monthly,
      baseRate: '22000',
      dailyBhatta: '250',
    });
    setDriverModalOpen(true);
  };

  const openEditDriver = (d: Driver) => {
    setDriverForm({
      id: d.id,
      name: d.name,
      phone: d.phone,
      machineId: d.machineId,
      wageType: d.wageType,
      baseRate: String(d.baseRate),
      dailyBhatta: String(d.dailyBhatta),
    });
    setDriverModalOpen(true);
  };

  const handleDriverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverForm.name.trim()) return;
    saveDriver({
      id: driverForm.id,
      name: driverForm.name.trim(),
      phone: driverForm.phone.trim(),
      machineId: driverForm.machineId,
      wageType: driverForm.wageType,
      baseRate: Math.max(0, Number(driverForm.baseRate) || 0),
      dailyBhatta: Math.max(0, Number(driverForm.dailyBhatta) || 0),
    });
    setDriverModalOpen(false);
    onNotify(
      driverForm.id
        ? isHi
          ? 'ड्राइवर विवरण अपडेट हुआ'
          : 'Driver details updated'
        : isHi
        ? 'ड्राइवर जोड़ा गया'
        : 'Driver added to Hisab'
    );
  };

  const openWageModal = (driver: Driver) => {
    const units = 1;
    const wage = driver.wageType === WageType.Monthly ? driver.baseRate : round2(driver.baseRate * units);
    const bhattaDays = 1;
    const bhatta = round2(driver.dailyBhatta * bhattaDays);

    setWageForm({
      driverId: driver.id,
      date: todayISO(),
      units: String(units),
      wageAmount: String(wage),
      bhattaDays: String(bhattaDays),
      bhattaAmount: String(bhatta),
      notes: '',
    });
    setWageModalOpen(true);
  };

  const handleWageTypeUnitsChange = (unitsStr: string) => {
    if (!activeWageDriver) return;
    const units = Number(unitsStr) || 0;
    const wage =
      activeWageDriver.wageType === WageType.Monthly
        ? activeWageDriver.baseRate
        : round2(activeWageDriver.baseRate * units);
    const bhattaDays = units;
    const bhatta = round2(activeWageDriver.dailyBhatta * bhattaDays);

    setWageForm((prev) => ({
      ...prev,
      units: unitsStr,
      wageAmount: String(wage),
      bhattaDays: String(bhattaDays),
      bhattaAmount: String(bhatta),
    }));
  };

  const handleWageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const wageAmount = Math.max(0, Number(wageForm.wageAmount) || 0);
    const bhattaAmount = Math.max(0, Number(wageForm.bhattaAmount) || 0);
    if (!wageForm.driverId) return;

    addDriverTransaction({
      driverId: wageForm.driverId,
      date: wageForm.date || todayISO(),
      type: DriverEntryType.Wage,
      wageAmount,
      bhattaAmount,
      advanceAmount: 0,
      mode: PaymentMode.Cash,
      notes: wageForm.notes.trim() || undefined,
    });
    setWageModalOpen(false);
    onNotify(isHi ? 'वेतन और भत्ता सफलतापूर्वक दर्ज हुआ' : 'Operator wage & bhatta logged successfully');
  };

  const openAdvanceModal = (driver: Driver) => {
    setAdvanceForm({
      driverId: driver.id,
      date: todayISO(),
      amount: '',
      mode: PaymentMode.Cash,
      notes: '',
    });
    setAdvanceModalOpen(true);
  };

  const handleAdvanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.max(0, Number(advanceForm.amount) || 0);
    if (!advanceForm.driverId || amount <= 0) return;

    addDriverTransaction({
      driverId: advanceForm.driverId,
      date: advanceForm.date || todayISO(),
      type: DriverEntryType.Advance,
      wageAmount: 0,
      bhattaAmount: 0,
      advanceAmount: amount,
      mode: advanceForm.mode,
      notes: advanceForm.notes.trim() || undefined,
    });
    setAdvanceModalOpen(false);
    onNotify(isHi ? 'एडवांस भुगतान दर्ज किया गया' : 'Advance / payout recorded');
  };

  const openDailyExpenseModal = (driver: Driver) => {
    setDailyExpenseForm({
      driverId: driver.id,
      date: todayISO(),
      amount: '',
      category: 'Kharchi',
      notes: '',
    });
    setDailyExpenseModalOpen(true);
  };

  const handleDailyExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.max(0, Number(dailyExpenseForm.amount) || 0);
    if (!dailyExpenseForm.driverId || amount <= 0) return;

    saveDriverDailyExpense({
      driverId: dailyExpenseForm.driverId,
      date: dailyExpenseForm.date || todayISO(),
      amount,
      category: dailyExpenseForm.category,
      notes: dailyExpenseForm.notes.trim() || undefined,
    });
    setDailyExpenseModalOpen(false);
    onNotify(isHi ? 'दैनिक खर्च सफलतापूर्वक दर्ज हुआ' : 'Daily driver expense recorded successfully');
  };

  const handleMarkAttendance = (driverId: string, status: DriverAttendanceStatus) => {
    const normalizedStatus: DriverAttendanceStatus = status === 'absent' ? 'absent' : 'present';
    saveDriverAttendance({
      driverId,
      date: attendanceDate || todayISO(),
      status: normalizedStatus,
    });
    onNotify(
      isHi
        ? `हाज़िरी दर्ज हुई: ${formatAttendanceLabel(normalizedStatus)}`
        : `Attendance marked: ${normalizedStatus}`
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{getTranslation(lang, 'driversTitle')}</h2>
          <p className="text-xs text-slate-500">
            {getTranslation(lang, 'driversSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={openAddDriver}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{getTranslation(lang, 'addDriver')}</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 grid grid-cols-3 gap-3 divide-x divide-slate-100 shadow-2xs">
        <div>
          <p className="text-xs text-slate-500">{getTranslation(lang, 'totalWagesBhatta')}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900">
            {formatINR(metrics.totalDriverEarned)}
          </p>
        </div>
        <div className="pl-3">
          <p className="text-xs text-slate-500">{getTranslation(lang, 'totalAdvance')}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700">
            {formatINR(metrics.totalDriverPaid)}
          </p>
        </div>
        <div className="pl-3">
          <p className="text-xs text-slate-500">{getTranslation(lang, 'netBalanceDue')}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-teal-700">
            {formatINR(metrics.totalDriverBalanceDue)}
          </p>
        </div>
      </div>

      {/* Drivers List */}
      {driverHisabSummaries.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-slate-200/90 text-center">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
            <HardHat className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">{getTranslation(lang, 'noDrivers')}</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            {getTranslation(lang, 'noDriversDesc')}
          </p>
          <button
            type="button"
            onClick={openAddDriver}
            className="mt-4 min-h-[40px] px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{getTranslation(lang, 'addFirstDriver')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {driverHisabSummaries.map(({ driver, totalEarned, totalPaidAdvance, balanceDue, transactionCount }) => {
            const isExpanded = expandedDriverId === driver.id;
            const machine = machineMap.get(driver.machineId);
            const driverTxs = data.driverTransactions.filter((t) => t.driverId === driver.id);
            const driverAttendances = data.driverAttendances.filter((a) => a.driverId === driver.id);
            const driverExpenses = data.driverDailyExpenses.filter((e) => e.driverId === driver.id);
            const todayAttStatus = driverAttendances.find((a) => a.date === attendanceDate)?.status;

            return (
              <div key={driver.id} className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setExpandedDriverId(isExpanded ? null : driver.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedDriverId(isExpanded ? null : driver.id);
                    }
                  }}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-slate-900 truncate">{driver.name}</h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 inline-flex items-center gap-1">
                        <Truck className="w-3 h-3 text-teal-600" />
                        {machine?.name ?? (isHi ? 'अनसाइंड मशीन' : 'Unassigned Machine')}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1 flex-wrap font-mono">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {driver.phone}
                      </span>
                      <span>
                        ₹{formatNumberIN(driver.baseRate)}/{driver.wageType === WageType.Monthly ? (isHi ? 'माह' : 'mo') : (isHi ? 'दिन' : 'day')} + ₹{driver.dailyBhatta}/{isHi ? 'दिन भत्ता' : 'day bhatta'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="text-left sm:text-right font-mono">
                      <p className={`text-base sm:text-lg font-extrabold ${balanceDue > 0 ? 'text-teal-700' : 'text-slate-900'}`}>
                        {formatINR(balanceDue)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isHi ? 'कमाई' : 'Earned'} {formatINR(totalEarned)} · {isHi ? 'भुगतान' : 'Paid'} {formatINR(totalPaidAdvance)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openWageModal(driver);
                        }}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-navy-900 text-white hover:bg-navy-800 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isHi ? 'वेतन' : 'Wage'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAdvanceModal(driver);
                        }}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>{isHi ? 'एडवांस' : 'Advance'}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={isHi ? 'ड्राइवर हिसाब विवरण खोलें या बंद करें' : 'Expand driver history'}
                        className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 transition-colors"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-2 border-t border-slate-100 bg-slate-50/60 space-y-4">
                    {/* Attendance Marking Section (Present / Absent only) */}
                    <div className="bg-white rounded-xl p-3 border border-slate-200/90 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-navy-900" />
                          <span>{isHi ? 'हाज़िरी (उपस्थित / अनुपस्थित)' : 'Attendance (Present / Absent)'}</span>
                        </span>
                        <input
                          type="date"
                          value={attendanceDate}
                          onChange={(e) => setAttendanceDate(e.target.value)}
                          className="min-h-[32px] px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleMarkAttendance(driver.id, 'present')}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors inline-flex items-center justify-center gap-1.5 ${
                            todayAttStatus === 'present'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isHi ? 'उपस्थित (Present)' : 'Present'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarkAttendance(driver.id, 'absent')}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors inline-flex items-center justify-center gap-1.5 ${
                            todayAttStatus === 'absent'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{isHi ? 'अनुपस्थित (Absent)' : 'Absent'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Daily Expense & Ledger Header */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-xs font-bold text-slate-800">
                        {isHi
                          ? `हिसाब इतिहास और दैनिक खर्च (${transactionCount + driverExpenses.length} एंट्रीज)`
                          : `Hisab Ledger & Daily Expenses (${transactionCount + driverExpenses.length} entries)`}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openDailyExpenseModal(driver)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isHi ? 'दैनिक खर्च' : 'Daily Expense'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDriver(driver)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5 text-slate-400" />
                          <span>{isHi ? 'बदलें' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteDriverTarget(driver)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-semibold transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Driver Transactions & Daily Expenses List */}
                    <div className="space-y-1.5">
                      {driverTxs.length === 0 && driverExpenses.length === 0 && driverAttendances.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">
                          {isHi ? 'अभी कोई लेन-देन या हाज़िरी दर्ज नहीं है।' : 'No transactions, attendance or expenses recorded yet.'}
                        </p>
                      ) : (
                        <div className="bg-white rounded-xl border border-slate-200/90 divide-y divide-slate-100 text-xs font-mono">
                          {/* Attendance logs */}
                          {driverAttendances.slice(0, 10).map((att) => (
                            <div key={att.id} className="p-2.5 flex items-center justify-between gap-2">
                              <div>
                                <span className="font-bold px-1.5 py-0.5 rounded text-[10px] bg-sky-50 text-sky-700">
                                  {isHi ? 'हाज़िरी' : 'Attendance'}
                                </span>
                                <span className="text-slate-500 ml-2">{formatDateIN(att.date)}</span>
                              </div>
                              <div className="text-right shrink-0">
                                <span
                                  className={`font-bold ${
                                    att.status === 'absent' ? 'text-rose-600' : 'text-emerald-700'
                                  }`}
                                >
                                  {formatAttendanceLabel(att.status)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => deleteDriverAttendance(att.id)}
                                  className="ml-2 text-slate-300 hover:text-rose-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5 inline" />
                                </button>
                              </div>
                            </div>
                          ))}

                          {/* Daily expenses */}
                          {driverExpenses.map((exp) => (
                            <div key={exp.id} className="p-2.5 flex items-center justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700">
                                    {formatCategoryLabel(exp.category)}
                                  </span>
                                  <span className="text-slate-500">{formatDateIN(exp.date)}</span>
                                </div>
                                {exp.notes && (
                                  <p className="text-slate-600 font-sans mt-0.5 text-xs">{exp.notes}</p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-bold text-emerald-700">
                                  -{formatINR(exp.amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => deleteDriverDailyExpense(exp.id)}
                                  className="ml-2 text-slate-300 hover:text-rose-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5 inline" />
                                </button>
                              </div>
                            </div>
                          ))}

                          {/* Wage & advance transactions */}
                          {driverTxs.map((tx) => {
                            const isWage = tx.type === DriverEntryType.Wage;
                            return (
                              <div key={tx.id} className="p-2.5 flex items-center justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                                        isWage ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'
                                      }`}
                                    >
                                      {isWage
                                        ? isHi
                                          ? 'वेतन'
                                          : 'Wage'
                                        : isHi
                                        ? 'एडवांस'
                                        : 'Advance'}
                                    </span>
                                    <span className="text-slate-500">{formatDateIN(tx.date)}</span>
                                  </div>
                                  <p className="text-slate-600 font-sans mt-0.5">
                                    {isWage
                                      ? isHi
                                        ? `वेतन: ₹${formatNumberIN(tx.wageAmount)} + भत्ता: ₹${formatNumberIN(tx.bhattaAmount)}`
                                        : `Wage: ₹${formatNumberIN(tx.wageAmount)} + Bhatta: ₹${formatNumberIN(tx.bhattaAmount)}`
                                      : isHi
                                      ? `एडवांस भुगतान (${tx.mode})`
                                      : `Advance Payout (${tx.mode})`}
                                    {tx.notes ? ` · ${tx.notes}` : ''}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className={`font-bold ${isWage ? 'text-slate-900' : 'text-emerald-700'}`}>
                                    {isWage ? `+${formatINR(tx.wageAmount + tx.bhattaAmount)}` : `-${formatINR(tx.advanceAmount)}`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => deleteDriverTransaction(tx.id)}
                                    aria-label={isHi ? 'लेन-देन हटाएं' : 'Delete transaction'}
                                    className="ml-2 text-slate-300 hover:text-rose-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 inline" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Driver Modal */}
      <Modal
        open={driverModalOpen}
        onClose={() => setDriverModalOpen(false)}
        title={driverForm.id ? (isHi ? 'ड्राइवर विवरण बदलें' : 'Edit Operator Details') : (isHi ? 'नया ड्राइवर जोड़ें' : 'Add New Operator / Driver')}
      >
        <form onSubmit={handleDriverSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isHi ? 'ऑपरेटर का नाम *' : 'Operator Name *'}
            </label>
            <input
              type="text"
              required
              value={driverForm.name}
              onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })}
              placeholder={isHi ? 'उदा., रमेश कुमार' : 'e.g., Ramesh Kumar'}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'मोबाइल नंबर *' : 'Mobile Number *'}
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={driverForm.phone}
                onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value.replace(/\D/g, '') })}
                placeholder={isHi ? 'उदा., 9823045612' : 'e.g., 9823045612'}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'असाइन मशीन' : 'Assigned Machine'}
              </label>
              <select
                value={driverForm.machineId}
                onChange={(e) => setDriverForm({ ...driverForm, machineId: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              >
                {data.machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.category})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'वेतन प्रकार' : 'Wage Type'}
              </label>
              <select
                value={driverForm.wageType}
                onChange={(e) => setDriverForm({ ...driverForm, wageType: e.target.value as WageType })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              >
                <option value={WageType.Monthly}>{isHi ? 'मासिक वेतन' : 'Monthly Salary'}</option>
                <option value={WageType.Daily}>{isHi ? 'दैनिक मजदूरी' : 'Daily Wage'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'बेसिक दर (₹)' : 'Base Rate (₹)'}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                required
                value={driverForm.baseRate}
                onChange={(e) => setDriverForm({ ...driverForm, baseRate: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'दैनिक भत्ता (₹/दिन)' : 'Daily Bhatta (₹/day)'}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                required
                value={driverForm.dailyBhatta}
                onChange={(e) => setDriverForm({ ...driverForm, dailyBhatta: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDriverModalOpen(false)}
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

      {/* Wage Modal */}
      <Modal
        open={wageModalOpen}
        onClose={() => setWageModalOpen(false)}
        title={`${isHi ? 'वेतन और भत्ता दर्ज करें' : 'Log Wage & Bhatta'} — ${activeWageDriver?.name ?? ''}`}
      >
        <form onSubmit={handleWageSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'तारीख *' : 'Date *'}
              </label>
              <input
                type="date"
                value={wageForm.date}
                onChange={(e) => setWageForm({ ...wageForm, date: e.target.value })}
                required
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {activeWageDriver?.wageType === WageType.Monthly
                  ? isHi
                    ? 'महीने / शिफ्ट फैक्टर'
                    : 'Months / Shift Factor'
                  : isHi
                  ? 'दिन काम किया'
                  : 'Days Worked'}{' '}
                *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                required
                value={wageForm.units}
                onChange={(e) => handleWageTypeUnitsChange(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'वेतन राशि (₹)' : 'Calculated Wage (₹)'}
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={wageForm.wageAmount}
                onChange={(e) => setWageForm({ ...wageForm, wageAmount: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'भत्ता राशि (₹)' : 'Bhatta Amount (₹)'}
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={wageForm.bhattaAmount}
                onChange={(e) => setWageForm({ ...wageForm, bhattaAmount: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isHi ? 'टिप्पणी / विवरण' : 'Notes / Remarks'}
            </label>
            <input
              type="text"
              value={wageForm.notes}
              onChange={(e) => setWageForm({ ...wageForm, notes: e.target.value })}
              placeholder={isHi ? 'उदा., इस महीने 26 दिन काम' : 'e.g., Worked 26 days this month'}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWageModalOpen(false)}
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

      {/* Advance Modal */}
      <Modal
        open={advanceModalOpen}
        onClose={() => setAdvanceModalOpen(false)}
        title={isHi ? 'खर्ची / एडवांस भुगतान दर्ज करें' : 'Record Kharchi / Advance Payout'}
      >
        <form onSubmit={handleAdvanceSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'तारीख *' : 'Date *'}
              </label>
              <input
                type="date"
                value={advanceForm.date}
                onChange={(e) => setAdvanceForm({ ...advanceForm, date: e.target.value })}
                required
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'एडवांस राशि (₹) *' : 'Advance Amount (₹) *'}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                required
                value={advanceForm.amount}
                onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })}
                placeholder="e.g., 2000"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isHi ? 'भुगतान माध्यम' : 'Payment Mode'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[PaymentMode.Cash, PaymentMode.UPI, PaymentMode.Bank].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setAdvanceForm({ ...advanceForm, mode })}
                  className={`min-h-[42px] py-2 rounded-xl text-xs font-bold border transition-colors ${
                    advanceForm.mode === mode
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isHi ? 'नोट / कारण (वैकल्पिक)' : 'Notes / Reason (Optional)'}
            </label>
            <input
              type="text"
              value={advanceForm.notes}
              onChange={(e) => setAdvanceForm({ ...advanceForm, notes: e.target.value })}
              placeholder={isHi ? 'उदा., साइट पर डीजल खर्ची' : 'e.g., Diesel kharchi given at site'}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdvanceModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              {getTranslation(lang, 'cancel')}
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              {getTranslation(lang, 'save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Daily Expense Modal */}
      <Modal
        open={dailyExpenseModalOpen}
        onClose={() => setDailyExpenseModalOpen(false)}
        title={isHi ? 'दैनिक खर्च / खर्ची दर्ज करें' : 'Record Daily Expense / Kharchi'}
      >
        <form onSubmit={handleDailyExpenseSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'तारीख *' : 'Date *'}
              </label>
              <input
                type="date"
                value={dailyExpenseForm.date}
                onChange={(e) => setDailyExpenseForm({ ...dailyExpenseForm, date: e.target.value })}
                required
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isHi ? 'खर्च राशि (₹) *' : 'Expense Amount (₹) *'}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                required
                autoFocus
                value={dailyExpenseForm.amount}
                onChange={(e) => setDailyExpenseForm({ ...dailyExpenseForm, amount: e.target.value })}
                placeholder="e.g., 300"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isHi ? 'खर्च श्रेणी' : 'Category'}
            </label>
            <select
              value={dailyExpenseForm.category}
              onChange={(e) =>
                setDailyExpenseForm({
                  ...dailyExpenseForm,
                  category: e.target.value as DailyExpenseCategory,
                })
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            >
              <option value="Kharchi">{isHi ? 'खर्ची / चाय-नाश्ता (Kharchi)' : 'Kharchi / Tea'}</option>
              <option value="Bhatta">{isHi ? 'दैनिक भत्ता (Bhatta)' : 'Daily Bhatta'}</option>
              <option value="Advance">{isHi ? 'अग्रिम (Advance)' : 'Advance'}</option>
              <option value="Other">{isHi ? 'अन्य खर्च (Other)' : 'Other'}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isHi ? 'नोट / विवरण (वैकल्पिक)' : 'Notes / Remarks (Optional)'}
            </label>
            <input
              type="text"
              value={dailyExpenseForm.notes}
              onChange={(e) => setDailyExpenseForm({ ...dailyExpenseForm, notes: e.target.value })}
              placeholder={isHi ? 'उदा., साइट पर चाय पानी' : 'e.g., Site tea / kharchi'}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDailyExpenseModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              {getTranslation(lang, 'cancel')}
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              {getTranslation(lang, 'save')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteDriverTarget)}
        onClose={() => setDeleteDriverTarget(null)}
        onConfirm={() => {
          if (deleteDriverTarget) {
            deleteDriver(deleteDriverTarget.id);
            setDeleteDriverTarget(null);
            onNotify(isHi ? 'ड्राइवर को हिसाब से हटा दिया गया' : 'Driver removed from Hisab', 'info');
          }
        }}
        title={isHi ? 'ड्राइवर हटाएं?' : 'Remove Driver?'}
        message={
          isHi
            ? 'क्या आप इस ड्राइवर और उनके सभी लेन-देन इतिहास को हटाना चाहते हैं?'
            : 'Are you sure you want to remove this driver and their transaction history?'
        }
        confirmLabel={getTranslation(lang, 'delete')}
        destructive
      />
    </div>
  );
}