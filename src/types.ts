export type ScreenId =
  | 'dashboard'
  | 'machines'
  | 'parties'
  | 'worklogs'
  | 'payments'
  | 'diesel'
  | 'expenses'
  | 'drivers'
  | 'khatabook'
  | 'reports';

export enum MachineStatus {
  Active = 'Active',
  Maintenance = 'Maintenance',
}

export enum ContractType {
  Hourly = 'Hourly',
  Daily = 'Daily',
  Trip = 'Trip',
  Monthly = 'Monthly',
}

export enum PaymentMode {
  Cash = 'Cash',
  UPI = 'UPI',
  Bank = 'Bank',
}

export type GstRate = 0 | 5 | 12 | 18;

export enum ExpenseCategory {
  Spares = 'Spares & Parts',
  HydraulicOil = 'Hydraulic Oil & Grease',
  Repair = 'Repair & Service',
  TyresTracks = 'Tyres & Tracks',
  PermitInsurance = 'Permit & Insurance',
  Other = 'Other',
}

export enum WageType {
  Monthly = 'Monthly Salary',
  Daily = 'Daily Wage',
}

export enum DriverEntryType {
  Wage = 'Wage',
  Advance = 'Advance',
}

export interface Machine {
  id: string;
  name: string;
  category: string;
  registrationNo: string;
  hourlyRate: number;
  dailyRate: number;
  tripRate: number;
  monthlyRate: number;
  status: MachineStatus;
  notes?: string;
}

export interface Party {
  id: string;
  name: string;
  contactPerson?: string;
  phone: string;
  gstin: string;
  site: string;
}

export interface WorkLog {
  id: string;
  machineId: string;
  partyId: string;
  date: string; // YYYY-MM-DD
  contractType: ContractType;
  quantity: number;
  rate: number;
  gstRate: GstRate;
  baseAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
  siteNote?: string;
}

export interface ClientPayment {
  id: string;
  partyId: string;
  date: string; // YYYY-MM-DD
  amount: number;
  mode: PaymentMode;
  reference?: string;
  notes?: string;
}

export interface DieselLog {
  id: string;
  machineId: string;
  date: string; // YYYY-MM-DD
  liters: number;
  ratePerLiter: number;
  totalAmount: number;
  vendor?: string;
  meterReading?: string;
  notes?: string;
}

export interface MaintenanceExpense {
  id: string;
  machineId: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  description: string;
  amount: number;
  vendor?: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  machineId: string;
  wageType: WageType;
  baseRate: number; // ₹ per month or ₹ per day
  dailyBhatta: number; // ₹ per day allowance
}

export interface DriverTransaction {
  id: string;
  driverId: string;
  date: string; // YYYY-MM-DD
  type: DriverEntryType;
  // For Wage entries:
  units?: number; // days or months worked
  wageAmount: number;
  bhattaDays?: number;
  bhattaAmount: number;
  // For Advance / Payout entries:
  advanceAmount: number;
  mode?: PaymentMode;
  notes?: string;
}

export type DriverAttendanceStatus = 'present' | 'absent' | 'half' | 'ot';

export interface DriverAttendance {
  id: string;
  driverId: string;
  date: string; // YYYY-MM-DD
  status: DriverAttendanceStatus;
  note?: string;
}

export interface DriverDailyExpense {
  id: string;
  driverId: string;
  date: string; // YYYY-MM-DD
  amount: number;
  category: 'Kharchi' | 'Bhatta' | 'Advance' | 'Other';
  notes?: string;
}

export interface KhatabookPerson {
  id: string;
  name: string;
  phone?: string;
  notes?: string;
}

export type KhatabookEntryType = 'given' | 'taken'; // 'given' = दिया / जमा (You gave / Lent), 'taken' = लिया / उधार (You took / Borrowed)

export interface KhatabookEntry {
  id: string;
  personId: string;
  date: string; // YYYY-MM-DD
  type: KhatabookEntryType;
  amount: number;
  note?: string;
}

export interface FleetAppData {
  companyName: string;
  isSampleDataLoaded: boolean;
  machines: Machine[];
  parties: Party[];
  workLogs: WorkLog[];
  payments: ClientPayment[];
  dieselLogs: DieselLog[];
  maintenanceExpenses: MaintenanceExpense[];
  drivers: Driver[];
  driverTransactions: DriverTransaction[];
  driverAttendances: DriverAttendance[];
  driverDailyExpenses: DriverDailyExpense[];
  khatabookPersons: KhatabookPerson[];
  khatabookEntries: KhatabookEntry[];
}
