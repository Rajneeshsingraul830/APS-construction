import { ContractType, GstRate, Machine, Party, WorkLog } from '../types';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrPreciseFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (showDecimals) {
    return inrPreciseFormatter.format(safe);
  }
  const hasPaise = Math.abs(safe % 1) > 0.004;
  return hasPaise ? inrPreciseFormatter.format(safe) : inrFormatter.format(Math.round(safe));
}

export function formatNumberIN(value: number): string {
  return numFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatDateIN(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateWorkLogAmounts(quantity: number, rate: number, gstRate: GstRate) {
  const safeQty = Math.max(0, Number.isFinite(quantity) ? quantity : 0);
  const safeRate = Math.max(0, Number.isFinite(rate) ? rate : 0);
  const baseAmount = round2(safeQty * safeRate);
  const halfGst = gstRate / 2;
  const cgstAmount = round2((baseAmount * halfGst) / 100);
  const sgstAmount = round2((baseAmount * halfGst) / 100);
  const totalAmount = round2(baseAmount + cgstAmount + sgstAmount);
  return { baseAmount, cgstAmount, sgstAmount, totalAmount };
}

export function getDefaultRateForContract(machine: Machine | undefined, contractType: ContractType): number {
  if (!machine) return 0;
  switch (contractType) {
    case ContractType.Hourly:
      return machine.hourlyRate;
    case ContractType.Daily:
      return machine.dailyRate;
    case ContractType.Trip:
      return machine.tripRate;
    case ContractType.Monthly:
      return machine.monthlyRate;
  }
}

export function getContractUnitLabel(contractType: ContractType, quantity = 2): string {
  const plural = quantity !== 1;
  switch (contractType) {
    case ContractType.Hourly:
      return plural ? 'hrs' : 'hr';
    case ContractType.Daily:
      return plural ? 'days' : 'day';
    case ContractType.Trip:
      return plural ? 'trips' : 'trip';
    case ContractType.Monthly:
      return plural ? 'months' : 'month';
  }
}

export function sanitizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function buildPartyWhatsAppMessage(params: {
  companyName: string;
  party: Party;
  billed: number;
  paid: number;
  pending: number;
  recentLogs: WorkLog[];
}): string {
  const { companyName, party, billed, paid, pending, recentLogs } = params;
  const lines = [
    `*${companyName}*`,
    `Account Statement — ${formatDateIN(todayISO())}`,
    ``,
    `Party: ${party.name}`,
    party.site ? `Site: ${party.site}` : '',
    party.gstin ? `GSTIN: ${party.gstin}` : '',
    ``,
    `Total Billed: ${formatINR(billed)}`,
    `Total Received: ${formatINR(paid)}`,
    `*Pending Balance: ${formatINR(pending)}*`,
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));

  if (recentLogs.length > 0) {
    lines.push('', 'Recent Work Entries:');
    recentLogs.slice(0, 3).forEach((log) => {
      lines.push(
        `• ${formatDateIN(log.date)}: ${formatNumberIN(log.quantity)} ${getContractUnitLabel(log.contractType, log.quantity)} @ ${formatINR(log.rate)} = ${formatINR(log.totalAmount)}`
      );
    });
  }

  lines.push('', 'Please clear the pending balance at your earliest convenience. Thank you!');
  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = sanitizeIndianPhone(phone);
  const encoded = encodeURIComponent(message);
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
