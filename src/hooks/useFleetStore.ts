import { useCallback, useEffect, useMemo, useState } from 'react';
import { createEmptyData, createSampleData } from '../data/seedData';
import {
  ClientPayment,
  DieselLog,
  Driver,
  DriverAttendance,
  DriverDailyExpense,
  DriverEntryType,
  DriverTransaction,
  FleetAppData,
  GstRate,
  KhatabookEntry,
  KhatabookPerson,
  Machine,
  MachineStatus,
  MaintenanceExpense,
  Party,
  WorkLog,
} from '../types';
import { generateId, round2 } from '../utils/format';

const STORAGE_KEY = 'bhoomifleet_erp_data_v1';
const LAST_PDF_BACKUP_KEY = 'bhoomifleet_last_pdf_backup_date';
const DAILY_REMINDER_SEEN_KEY = 'bhoomifleet_daily_reminder_seen_date';

function safeGetStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota issues safely
  }
}

function loadInitialData(): FleetAppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createEmptyData('APS construction');
    }
    const parsed = JSON.parse(raw) as Partial<FleetAppData>;
    if (!parsed || typeof parsed !== 'object') {
      return createEmptyData('APS construction');
    }
    return {
      companyName: typeof parsed.companyName === 'string' && parsed.companyName.trim() ? parsed.companyName : 'APS construction',
      isSampleDataLoaded: Boolean(parsed.isSampleDataLoaded),
      machines: Array.isArray(parsed.machines) ? parsed.machines : [],
      parties: Array.isArray(parsed.parties) ? parsed.parties : [],
      workLogs: Array.isArray(parsed.workLogs) ? parsed.workLogs : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      dieselLogs: Array.isArray(parsed.dieselLogs) ? parsed.dieselLogs : [],
      maintenanceExpenses: Array.isArray(parsed.maintenanceExpenses) ? parsed.maintenanceExpenses : [],
      drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
      driverTransactions: Array.isArray(parsed.driverTransactions) ? parsed.driverTransactions : [],
      driverAttendances: Array.isArray(parsed.driverAttendances) ? parsed.driverAttendances : [],
      driverDailyExpenses: Array.isArray(parsed.driverDailyExpenses) ? parsed.driverDailyExpenses : [],
      khatabookPersons: Array.isArray(parsed.khatabookPersons) ? parsed.khatabookPersons : [],
      khatabookEntries: Array.isArray(parsed.khatabookEntries) ? parsed.khatabookEntries : [],
    };
  } catch {
    return createEmptyData('APS construction');
  }
}

export interface PartyBalance {
  party: Party;
  billed: number;
  paid: number;
  pending: number;
  workLogCount: number;
  paymentCount: number;
}

export interface MachineSummary {
  machine: Machine;
  revenue: number;
  baseRevenue: number;
  dieselCost: number;
  dieselLiters: number;
  maintenanceCost: number;
  driverCost: number;
  totalExpenses: number;
  netProfit: number;
  workLogCount: number;
}

export interface DriverHisabSummary {
  driver: Driver;
  totalWages: number;
  totalBhatta: number;
  totalEarned: number;
  totalPaidAdvance: number;
  balanceDue: number;
  transactionCount: number;
}

export interface GstSlabSummary {
  rate: GstRate;
  count: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  totalGst: number;
  grossTotal: number;
}

export function useFleetStore() {
  const [data, setData] = useState<FleetAppData>(loadInitialData);
  const [lastPdfBackupDate, setLastPdfBackupDate] = useState<string | null>(() =>
    safeGetStorage(LAST_PDF_BACKUP_KEY)
  );
  const [dailyReminderSeenDate, setDailyReminderSeenDate] = useState<string | null>(() =>
    safeGetStorage(DAILY_REMINDER_SEEN_KEY)
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota issues safely
    }
  }, [data]);

  const setCompanyName = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setData((prev) => ({ ...prev, companyName: trimmed }));
  }, []);

  const clearSampleData = useCallback(() => {
    setData((prev) => createEmptyData(prev.companyName));
  }, []);

  const restoreSampleData = useCallback(() => {
    setData(createSampleData());
  }, []);

  const importData = useCallback((imported: FleetAppData) => {
    setData({ ...imported, isSampleDataLoaded: false });
  }, []);

  const recordPdfBackup = useCallback((isoDate: string) => {
    setLastPdfBackupDate(isoDate);
    setDailyReminderSeenDate(isoDate);
    safeSetStorage(LAST_PDF_BACKUP_KEY, isoDate);
    safeSetStorage(DAILY_REMINDER_SEEN_KEY, isoDate);
  }, []);

  const markDailyReminderSeen = useCallback((isoDate: string) => {
    setDailyReminderSeenDate(isoDate);
    safeSetStorage(DAILY_REMINDER_SEEN_KEY, isoDate);
  }, []);

  // Machines CRUD
  const saveMachine = useCallback((machine: Omit<Machine, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (machine.id) {
        return {
          ...prev,
          machines: prev.machines.map((m) => (m.id === machine.id ? ({ ...machine, id: machine.id } as Machine) : m)),
        };
      }
      const newMachine: Machine = { ...machine, id: generateId('m') };
      return { ...prev, machines: [newMachine, ...prev.machines] };
    });
  }, []);

  const deleteMachine = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      machines: prev.machines.filter((m) => m.id !== id),
    }));
  }, []);

  const toggleMachineStatus = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      machines: prev.machines.map((m) =>
        m.id === id
          ? {
              ...m,
              status: m.status === MachineStatus.Active ? MachineStatus.Maintenance : MachineStatus.Active,
            }
          : m
      ),
    }));
  }, []);

  // Parties CRUD
  const saveParty = useCallback((party: Omit<Party, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (party.id) {
        return {
          ...prev,
          parties: prev.parties.map((p) => (p.id === party.id ? ({ ...party, id: party.id } as Party) : p)),
        };
      }
      const newParty: Party = { ...party, id: generateId('p') };
      return { ...prev, parties: [newParty, ...prev.parties] };
    });
  }, []);

  const deleteParty = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      parties: prev.parties.filter((p) => p.id !== id),
    }));
  }, []);

  // Work Logs CRUD
  const saveWorkLog = useCallback((log: Omit<WorkLog, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (log.id) {
        return {
          ...prev,
          workLogs: prev.workLogs.map((w) => (w.id === log.id ? ({ ...log, id: log.id } as WorkLog) : w)),
        };
      }
      const newLog: WorkLog = { ...log, id: generateId('wl') };
      return { ...prev, workLogs: [newLog, ...prev.workLogs] };
    });
  }, []);

  const deleteWorkLog = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      workLogs: prev.workLogs.filter((w) => w.id !== id),
    }));
  }, []);

  // Client Payments CRUD
  const savePayment = useCallback((payment: Omit<ClientPayment, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (payment.id) {
        return {
          ...prev,
          payments: prev.payments.map((p) => (p.id === payment.id ? ({ ...payment, id: payment.id } as ClientPayment) : p)),
        };
      }
      const newPayment: ClientPayment = { ...payment, id: generateId('pay') };
      return { ...prev, payments: [newPayment, ...prev.payments] };
    });
  }, []);

  const deletePayment = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      payments: prev.payments.filter((p) => p.id !== id),
    }));
  }, []);

  // Diesel Logs CRUD
  const saveDieselLog = useCallback((diesel: Omit<DieselLog, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (diesel.id) {
        return {
          ...prev,
          dieselLogs: prev.dieselLogs.map((d) => (d.id === diesel.id ? ({ ...diesel, id: diesel.id } as DieselLog) : d)),
        };
      }
      const newDiesel: DieselLog = { ...diesel, id: generateId('dsl') };
      return { ...prev, dieselLogs: [newDiesel, ...prev.dieselLogs] };
    });
  }, []);

  const deleteDieselLog = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      dieselLogs: prev.dieselLogs.filter((d) => d.id !== id),
    }));
  }, []);

  // Maintenance Expenses CRUD
  const saveMaintenanceExpense = useCallback((expense: Omit<MaintenanceExpense, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (expense.id) {
        return {
          ...prev,
          maintenanceExpenses: prev.maintenanceExpenses.map((e) =>
            e.id === expense.id ? ({ ...expense, id: expense.id } as MaintenanceExpense) : e
          ),
        };
      }
      const newExpense: MaintenanceExpense = { ...expense, id: generateId('exp') };
      return { ...prev, maintenanceExpenses: [newExpense, ...prev.maintenanceExpenses] };
    });
  }, []);

  const deleteMaintenanceExpense = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      maintenanceExpenses: prev.maintenanceExpenses.filter((e) => e.id !== id),
    }));
  }, []);

  // Drivers & Driver Transactions CRUD
  const saveDriver = useCallback((driver: Omit<Driver, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (driver.id) {
        return {
          ...prev,
          drivers: prev.drivers.map((d) => (d.id === driver.id ? ({ ...driver, id: driver.id } as Driver) : d)),
        };
      }
      const newDriver: Driver = { ...driver, id: generateId('drv') };
      return { ...prev, drivers: [newDriver, ...prev.drivers] };
    });
  }, []);

  const deleteDriver = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      drivers: prev.drivers.filter((d) => d.id !== id),
      driverTransactions: prev.driverTransactions.filter((t) => t.driverId !== id),
    }));
  }, []);

  const addDriverTransaction = useCallback((tx: Omit<DriverTransaction, 'id'>) => {
    setData((prev) => ({
      ...prev,
      driverTransactions: [{ ...tx, id: generateId('dt') }, ...prev.driverTransactions],
    }));
  }, []);

  const deleteDriverTransaction = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      driverTransactions: prev.driverTransactions.filter((t) => t.id !== id),
    }));
  }, []);

  const saveDriverAttendance = useCallback((att: Omit<DriverAttendance, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (att.id) {
        return {
          ...prev,
          driverAttendances: prev.driverAttendances.map((a) => (a.id === att.id ? ({ ...att, id: att.id } as DriverAttendance) : a)),
        };
      }
      // If already attendance for same driver & date, update or add
      const existingIdx = prev.driverAttendances.findIndex(
        (a) => a.driverId === att.driverId && a.date === att.date
      );
      if (existingIdx >= 0) {
        const updated = [...prev.driverAttendances];
        updated[existingIdx] = { ...updated[existingIdx], status: att.status, note: att.note };
        return { ...prev, driverAttendances: updated };
      }
      const newAtt: DriverAttendance = { ...att, id: generateId('da') };
      return { ...prev, driverAttendances: [newAtt, ...prev.driverAttendances] };
    });
  }, []);

  const deleteDriverAttendance = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      driverAttendances: prev.driverAttendances.filter((a) => a.id !== id),
    }));
  }, []);

  const saveDriverDailyExpense = useCallback((exp: Omit<DriverDailyExpense, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (exp.id) {
        return {
          ...prev,
          driverDailyExpenses: prev.driverDailyExpenses.map((e) => (e.id === exp.id ? ({ ...exp, id: exp.id } as DriverDailyExpense) : e)),
        };
      }
      const newExp: DriverDailyExpense = { ...exp, id: generateId('dde') };
      return { ...prev, driverDailyExpenses: [newExp, ...prev.driverDailyExpenses] };
    });
  }, []);

  const deleteDriverDailyExpense = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      driverDailyExpenses: prev.driverDailyExpenses.filter((e) => e.id !== id),
    }));
  }, []);

  const saveKhatabookPerson = useCallback((person: Omit<KhatabookPerson, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (person.id) {
        return {
          ...prev,
          khatabookPersons: prev.khatabookPersons.map((p) => (p.id === person.id ? ({ ...person, id: person.id } as KhatabookPerson) : p)),
        };
      }
      const newPerson: KhatabookPerson = { ...person, id: generateId('kp') };
      return { ...prev, khatabookPersons: [newPerson, ...prev.khatabookPersons] };
    });
  }, []);

  const deleteKhatabookPerson = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      khatabookPersons: prev.khatabookPersons.filter((p) => p.id !== id),
      khatabookEntries: prev.khatabookEntries.filter((e) => e.personId !== id),
    }));
  }, []);

  const saveKhatabookEntry = useCallback((entry: Omit<KhatabookEntry, 'id'> & { id?: string }) => {
    setData((prev) => {
      if (entry.id) {
        return {
          ...prev,
          khatabookEntries: prev.khatabookEntries.map((e) => (e.id === entry.id ? ({ ...entry, id: entry.id } as KhatabookEntry) : e)),
        };
      }
      const newEntry: KhatabookEntry = { ...entry, id: generateId('ke') };
      return { ...prev, khatabookEntries: [newEntry, ...prev.khatabookEntries] };
    });
  }, []);

  const deleteKhatabookEntry = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      khatabookEntries: prev.khatabookEntries.filter((e) => e.id !== id),
    }));
  }, []);

  // Derived Financial Aggregations
  const partyBalances = useMemo<PartyBalance[]>(() => {
    return data.parties.map((party) => {
      const logs = data.workLogs.filter((w) => w.partyId === party.id);
      const pays = data.payments.filter((p) => p.partyId === party.id);
      const billed = round2(logs.reduce((acc, w) => acc + w.totalAmount, 0));
      const paid = round2(pays.reduce((acc, p) => acc + p.amount, 0));
      const pending = round2(billed - paid);
      return {
        party,
        billed,
        paid,
        pending,
        workLogCount: logs.length,
        paymentCount: pays.length,
      };
    });
  }, [data.parties, data.workLogs, data.payments]);

  const driverHisabSummaries = useMemo<DriverHisabSummary[]>(() => {
    return data.drivers.map((driver) => {
      const txs = data.driverTransactions.filter((t) => t.driverId === driver.id);
      const exps = data.driverDailyExpenses.filter((e) => e.driverId === driver.id);
      const totalWages = round2(
        txs.filter((t) => t.type === DriverEntryType.Wage).reduce((acc, t) => acc + t.wageAmount, 0)
      );
      const totalBhatta = round2(
        txs.filter((t) => t.type === DriverEntryType.Wage).reduce((acc, t) => acc + t.bhattaAmount, 0)
      );
      const totalEarned = round2(totalWages + totalBhatta);
      const totalPaidAdvance = round2(
        txs.filter((t) => t.type === DriverEntryType.Advance).reduce((acc, t) => acc + t.advanceAmount, 0) +
        exps.reduce((acc, e) => acc + e.amount, 0)
      );
      const balanceDue = round2(totalEarned - totalPaidAdvance);
      return {
        driver,
        totalWages,
        totalBhatta,
        totalEarned,
        totalPaidAdvance,
        balanceDue,
        transactionCount: txs.length + exps.length,
      };
    });
  }, [data.drivers, data.driverTransactions, data.driverDailyExpenses]);

  const machineSummaries = useMemo<MachineSummary[]>(() => {
    return data.machines.map((machine) => {
      const logs = data.workLogs.filter((w) => w.machineId === machine.id);
      const diesels = data.dieselLogs.filter((d) => d.machineId === machine.id);
      const maints = data.maintenanceExpenses.filter((e) => e.machineId === machine.id);
      const assignedDriverIds = new Set(
        data.drivers.filter((drv) => drv.machineId === machine.id).map((drv) => drv.id)
      );
      const driverCost = round2(
        data.driverTransactions
          .filter((t) => assignedDriverIds.has(t.driverId) && t.type === DriverEntryType.Wage)
          .reduce((acc, t) => acc + t.wageAmount + t.bhattaAmount, 0) +
        data.driverDailyExpenses
          .filter((e) => assignedDriverIds.has(e.driverId))
          .reduce((acc, e) => acc + e.amount, 0)
      );

      const revenue = round2(logs.reduce((acc, w) => acc + w.totalAmount, 0));
      const baseRevenue = round2(logs.reduce((acc, w) => acc + w.baseAmount, 0));
      const dieselCost = round2(diesels.reduce((acc, d) => acc + d.totalAmount, 0));
      const dieselLiters = round2(diesels.reduce((acc, d) => acc + d.liters, 0));
      const maintenanceCost = round2(maints.reduce((acc, e) => acc + e.amount, 0));
      const totalExpenses = round2(dieselCost + maintenanceCost + driverCost);
      const netProfit = round2(baseRevenue - totalExpenses);

      return {
        machine,
        revenue,
        baseRevenue,
        dieselCost,
        dieselLiters,
        maintenanceCost,
        driverCost,
        totalExpenses,
        netProfit,
        workLogCount: logs.length,
      };
    });
  }, [data.machines, data.workLogs, data.dieselLogs, data.maintenanceExpenses, data.drivers, data.driverTransactions, data.driverDailyExpenses]);

  const gstSummary = useMemo(() => {
    const rates: GstRate[] = [0, 5, 12, 18];
    const slabs: GstSlabSummary[] = rates.map((rate) => {
      const matching = data.workLogs.filter((w) => w.gstRate === rate);
      const taxableAmount = round2(matching.reduce((acc, w) => acc + w.baseAmount, 0));
      const cgst = round2(matching.reduce((acc, w) => acc + w.cgstAmount, 0));
      const sgst = round2(matching.reduce((acc, w) => acc + w.sgstAmount, 0));
      const totalGst = round2(cgst + sgst);
      const grossTotal = round2(matching.reduce((acc, w) => acc + w.totalAmount, 0));
      return { rate, count: matching.length, taxableAmount, cgst, sgst, totalGst, grossTotal };
    });

    const totalTaxable = round2(slabs.reduce((a, s) => a + s.taxableAmount, 0));
    const totalCgst = round2(slabs.reduce((a, s) => a + s.cgst, 0));
    const totalSgst = round2(slabs.reduce((a, s) => a + s.sgst, 0));
    const totalGst = round2(totalCgst + totalSgst);
    const grandBilled = round2(slabs.reduce((a, s) => a + s.grossTotal, 0));

    return { slabs, totalTaxable, totalCgst, totalSgst, totalGst, grandBilled };
  }, [data.workLogs]);

  const metrics = useMemo(() => {
    const activeMachines = data.machines.filter((m) => m.status === MachineStatus.Active).length;
    const maintenanceMachines = data.machines.length - activeMachines;
    const totalBilled = round2(data.workLogs.reduce((acc, w) => acc + w.totalAmount, 0));
    const totalCollected = round2(data.payments.reduce((acc, p) => acc + p.amount, 0));
    const totalReceivables = round2(Math.max(0, totalBilled - totalCollected));
    const totalDiesel = round2(data.dieselLogs.reduce((acc, d) => acc + d.totalAmount, 0));
    const totalDieselLiters = round2(data.dieselLogs.reduce((acc, d) => acc + d.liters, 0));
    const totalMaintenance = round2(data.maintenanceExpenses.reduce((acc, e) => acc + e.amount, 0));
    const totalDriverEarned = round2(driverHisabSummaries.reduce((acc, d) => acc + d.totalEarned, 0));
    const totalDriverPaid = round2(driverHisabSummaries.reduce((acc, d) => acc + d.totalPaidAdvance, 0));
    const totalDriverBalanceDue = round2(driverHisabSummaries.reduce((acc, d) => acc + d.balanceDue, 0));
    const totalDriverDailyExps = round2(data.driverDailyExpenses.reduce((acc, e) => acc + e.amount, 0));
    const totalFleetExpenses = round2(totalDiesel + totalMaintenance + totalDriverEarned + totalDriverDailyExps);
    const partiesWithDues = partyBalances.filter((pb) => pb.pending > 0).length;

    return {
      totalMachines: data.machines.length,
      activeMachines,
      maintenanceMachines,
      totalParties: data.parties.length,
      partiesWithDues,
      totalIncome: totalBilled,
      totalCollected,
      totalReceivables,
      totalDiesel,
      totalDieselLiters,
      totalMaintenance,
      totalDriverEarned,
      totalDriverPaid,
      totalDriverBalanceDue,
      totalFleetExpenses,
    };
  }, [
    data.machines,
    data.parties,
    data.workLogs,
    data.payments,
    data.dieselLogs,
    data.maintenanceExpenses,
    driverHisabSummaries,
    partyBalances,
  ]);

  const hasAnyData = useMemo(() => {
    return (
      data.machines.length > 0 ||
      data.parties.length > 0 ||
      data.workLogs.length > 0 ||
      data.payments.length > 0 ||
      data.dieselLogs.length > 0 ||
      data.maintenanceExpenses.length > 0 ||
      data.drivers.length > 0
    );
  }, [data]);

  return {
    data,
    hasAnyData,
    lastPdfBackupDate,
    dailyReminderSeenDate,
    metrics,
    gstSummary,
    partyBalances,
    machineSummaries,
    driverHisabSummaries,
    setCompanyName,
    clearSampleData,
    restoreSampleData,
    importData,
    recordPdfBackup,
    markDailyReminderSeen,
    saveMachine,
    deleteMachine,
    toggleMachineStatus,
    saveParty,
    deleteParty,
    saveWorkLog,
    deleteWorkLog,
    savePayment,
    deletePayment,
    saveDieselLog,
    deleteDieselLog,
    saveMaintenanceExpense,
    deleteMaintenanceExpense,
    saveDriver,
    deleteDriver,
    addDriverTransaction,
    deleteDriverTransaction,
    saveDriverAttendance,
    deleteDriverAttendance,
    saveDriverDailyExpense,
    deleteDriverDailyExpense,
    saveKhatabookPerson,
    deleteKhatabookPerson,
    saveKhatabookEntry,
    deleteKhatabookEntry,
  };
}

export type FleetStore = ReturnType<typeof useFleetStore>;
