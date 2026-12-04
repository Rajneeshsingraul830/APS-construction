import { FleetAppData } from '../types';

export function createEmptyData(companyName = 'APS construction'): FleetAppData {
  return {
    companyName,
    isSampleDataLoaded: false,
    machines: [],
    parties: [],
    workLogs: [],
    payments: [],
    dieselLogs: [],
    maintenanceExpenses: [],
    drivers: [],
    driverTransactions: [],
    driverAttendances: [],
    driverDailyExpenses: [],
    khatabookPersons: [],
    khatabookEntries: [],
  };
}

export function createSampleData(): FleetAppData {
  return createEmptyData('APS construction');
}
