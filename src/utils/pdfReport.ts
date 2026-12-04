import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DriverEntryType,
  FleetAppData,
  GstRate,
} from '../types';
import { formatDateIN, formatNumberIN, round2, todayISO } from './format';

const pdfNumFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

function formatRsPdf(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}Rs. ${pdfNumFormatter.format(Math.abs(round2(safe)))}`;
}

export interface PdfAuditFilter {
  startDate?: string;
  endDate?: string;
  machineId?: string;
}

export function generateDailyFleetPdf(data: FleetAppData, filter?: PdfAuditFilter): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const today = todayISO();
  const filename = `Fleet_Ledger_${today}.pdf`;

  const inDateRange = (date: string) => {
    if (filter?.startDate && date < filter.startDate) return false;
    if (filter?.endDate && date > filter.endDate) return false;
    return true;
  };
  const matchesMachine = (mId: string) => {
    if (filter?.machineId && filter.machineId !== 'ALL') return mId === filter.machineId;
    return true;
  };

  const workLogs = data.workLogs.filter((w) => inDateRange(w.date) && matchesMachine(w.machineId));
  const payments = data.payments.filter((p) => inDateRange(p.date));
  const dieselLogs = data.dieselLogs.filter((d) => inDateRange(d.date) && matchesMachine(d.machineId));
  const maintExpenses = data.maintenanceExpenses.filter(
    (e) => inDateRange(e.date) && matchesMachine(e.machineId)
  );
  const driverIdsForFilter =
    filter?.machineId && filter.machineId !== 'ALL'
      ? new Set(data.drivers.filter((d) => d.machineId === filter.machineId).map((d) => d.id))
      : null;
  const driverTxs = data.driverTransactions.filter(
    (t) => inDateRange(t.date) && (!driverIdsForFilter || driverIdsForFilter.has(t.driverId))
  );

  const machineMap = new Map(data.machines.map((m) => [m.id, m]));
  const partyMap = new Map(data.parties.map((p) => [p.id, p]));

  // Aggregations
  const grossRevenue = round2(workLogs.reduce((s, w) => s + w.totalAmount, 0));
  const taxableRevenue = round2(workLogs.reduce((s, w) => s + w.baseAmount, 0));
  const totalCgst = round2(workLogs.reduce((s, w) => s + w.cgstAmount, 0));
  const totalSgst = round2(workLogs.reduce((s, w) => s + w.sgstAmount, 0));
  const totalGst = round2(totalCgst + totalSgst);

  const totalCollected = round2(payments.reduce((s, p) => s + p.amount, 0));
  const allBilled = round2(data.workLogs.reduce((s, w) => s + w.totalAmount, 0));
  const allPaid = round2(data.payments.reduce((s, p) => s + p.amount, 0));
  const totalReceivables = round2(Math.max(0, allBilled - allPaid));

  const totalDiesel = round2(dieselLogs.reduce((s, d) => s + d.totalAmount, 0));
  const totalDieselLiters = round2(dieselLogs.reduce((s, d) => s + d.liters, 0));
  const totalMaint = round2(maintExpenses.reduce((s, e) => s + e.amount, 0));
  const totalDriverCost = round2(
    driverTxs
      .filter((t) => t.type === DriverEntryType.Wage)
      .reduce((s, t) => s + t.wageAmount + t.bhattaAmount, 0)
  );
  const totalCosts = round2(totalDiesel + totalMaint + totalDriverCost);
  const netProfit = round2(taxableRevenue - totalCosts);
  const profitMarginPct = taxableRevenue > 0 ? round2((netProfit / taxableRevenue) * 100) : 0;

  // Header Banner (Dark Navy)
  doc.setFillColor(13, 27, 54);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(data.companyName || 'Fleet & Earthmoving Ledger', marginX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(186, 230, 253);
  doc.text('Daily Fleet Ledger & Master P&L Audit Report (INR)', marginX, 21);

  const scopeParts: string[] = [`Generated: ${formatDateIN(today)}`];
  if (filter?.startDate || filter?.endDate) {
    scopeParts.push(
      `Period: ${filter.startDate ? formatDateIN(filter.startDate) : 'Start'} to ${
        filter.endDate ? formatDateIN(filter.endDate) : 'Today'
      }`
    );
  }
  if (filter?.machineId && filter.machineId !== 'ALL') {
    scopeParts.push(`Machine: ${machineMap.get(filter.machineId)?.name ?? 'Selected'}`);
  }
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(scopeParts.join('   |   '), marginX, 28);

  let cursorY = 42;

  // Section 1: Master P&L Summary
  doc.setTextColor(13, 27, 54);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Master Profit & Loss Summary', marginX, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Metric', 'Amount (INR)', 'Notes / Breakdown']],
    body: [
      ['Gross Revenue (Incl. GST)', formatRsPdf(grossRevenue), `${workLogs.length} work log entries`],
      ['Taxable Base Revenue', formatRsPdf(taxableRevenue), `Output GST: ${formatRsPdf(totalGst)}`],
      ['Diesel & Fuel Cost', formatRsPdf(totalDiesel), `${formatNumberIN(totalDieselLiters)} Liters across ${dieselLogs.length} fills`],
      ['Maintenance & Spares', formatRsPdf(totalMaint), `${maintExpenses.length} repair & parts bills`],
      ['Driver Wages & Bhatta', formatRsPdf(totalDriverCost), `${data.drivers.length} active operators`],
      ['Total Operating Costs', formatRsPdf(totalCosts), 'Diesel + Spares + Driver Wages'],
      ['Net Operating Profit', formatRsPdf(netProfit), `Profit Margin: ${profitMarginPct}% (on Taxable Rev.)`],
      ['Payments Collected / Receivables', formatRsPdf(totalCollected), `All-time Pending Receivables: ${formatRsPdf(totalReceivables)}`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [13, 27, 54], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 58 },
      1: { halign: 'right', fontStyle: 'bold', cellWidth: 42 },
      2: { textColor: [71, 85, 105] },
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Section 2: Machine Profitability Leaderboard
  const machineRows = data.machines
    .filter((m) => matchesMachine(m.id))
    .map((m) => {
      const mLogs = workLogs.filter((w) => w.machineId === m.id);
      const mBase = round2(mLogs.reduce((s, w) => s + w.baseAmount, 0));
      const mGross = round2(mLogs.reduce((s, w) => s + w.totalAmount, 0));
      const mDiesel = round2(dieselLogs.filter((d) => d.machineId === m.id).reduce((s, d) => s + d.totalAmount, 0));
      const mLiters = round2(dieselLogs.filter((d) => d.machineId === m.id).reduce((s, d) => s + d.liters, 0));
      const mMaint = round2(maintExpenses.filter((e) => e.machineId === m.id).reduce((s, e) => s + e.amount, 0));
      const mDrvIds = new Set(data.drivers.filter((d) => d.machineId === m.id).map((d) => d.id));
      const mDriver = round2(
        driverTxs
          .filter((t) => mDrvIds.has(t.driverId) && t.type === DriverEntryType.Wage)
          .reduce((s, t) => s + t.wageAmount + t.bhattaAmount, 0)
      );
      const mProfit = round2(mBase - (mDiesel + mMaint + mDriver));
      const mMargin = mBase > 0 ? round2((mProfit / mBase) * 100) : 0;
      return {
        machine: m,
        mGross,
        mBase,
        mDiesel,
        mLiters,
        mMaint,
        mDriver,
        mProfit,
        mMargin,
      };
    })
    .sort((a, b) => b.mProfit - a.mProfit);

  doc.setTextColor(13, 27, 54);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Machine Profitability Leaderboard', marginX, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Machine', 'Base Rev.', 'Diesel', 'Spares', 'Driver', 'Net Profit', 'Margin']],
    body:
      machineRows.length > 0
        ? machineRows.map((r, i) => [
            String(i + 1),
            `${r.machine.name}${r.machine.registrationNo ? `\n${r.machine.registrationNo}` : ''}`,
            formatRsPdf(r.mBase),
            `${formatRsPdf(r.mDiesel)}\n(${formatNumberIN(r.mLiters)} L)`,
            formatRsPdf(r.mMaint),
            formatRsPdf(r.mDriver),
            formatRsPdf(r.mProfit),
            `${r.mMargin}%`,
          ])
        : [['-', 'No machines available', '-', '-', '-', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [20, 39, 74], textColor: 255, fontSize: 8.2 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
      7: { halign: 'right', cellWidth: 15 },
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  if (cursorY > 235) {
    doc.addPage();
    cursorY = 18;
  }

  // Section 3: GST Tax Ledger Summary
  doc.setTextColor(13, 27, 54);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('3. GST Tax Ledger (Slab Summary)', marginX, cursorY);
  cursorY += 3;

  const gstRates: GstRate[] = [0, 5, 12, 18];
  const gstBody = gstRates.map((rate) => {
    const matching = workLogs.filter((w) => w.gstRate === rate);
    const taxable = round2(matching.reduce((s, w) => s + w.baseAmount, 0));
    const cgst = round2(matching.reduce((s, w) => s + w.cgstAmount, 0));
    const sgst = round2(matching.reduce((s, w) => s + w.sgstAmount, 0));
    const gross = round2(matching.reduce((s, w) => s + w.totalAmount, 0));
    return [
      `${rate}% GST`,
      String(matching.length),
      formatRsPdf(taxable),
      formatRsPdf(cgst),
      formatRsPdf(sgst),
      formatRsPdf(round2(cgst + sgst)),
      formatRsPdf(gross),
    ];
  });
  gstBody.push([
    'TOTAL',
    String(workLogs.length),
    formatRsPdf(taxableRevenue),
    formatRsPdf(totalCgst),
    formatRsPdf(totalSgst),
    formatRsPdf(totalGst),
    formatRsPdf(grossRevenue),
  ]);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Slab', 'Logs', 'Taxable Value', 'CGST', 'SGST', 'Total Tax', 'Gross Total']],
    body: gstBody,
    theme: 'grid',
    headStyles: { fillColor: [49, 46, 129], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold' },
      1: { halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.row.index === gstBody.length - 1) {
        hookData.cell.styles.fillColor = [241, 245, 249];
        hookData.cell.styles.fontStyle = 'bold';
      }
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  if (cursorY > 235) {
    doc.addPage();
    cursorY = 18;
  }

  // Section 4: Party Receivables Ledger
  doc.setTextColor(13, 27, 54);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('4. Party Balances & Pending Receivables', marginX, cursorY);
  cursorY += 3;

  const partyRows = data.parties.map((party) => {
    const pBilled = round2(
      data.workLogs.filter((w) => w.partyId === party.id).reduce((s, w) => s + w.totalAmount, 0)
    );
    const pPaid = round2(
      data.payments.filter((p) => p.partyId === party.id).reduce((s, p) => s + p.amount, 0)
    );
    const pPending = round2(pBilled - pPaid);
    return [
      `${party.name}${party.gstin ? `\nGSTIN: ${party.gstin}` : ''}`,
      party.phone || '-',
      party.site || '-',
      formatRsPdf(pBilled),
      formatRsPdf(pPaid),
      formatRsPdf(pPending),
    ];
  });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Party / GSTIN', 'Phone', 'Site', 'Billed', 'Paid', 'Pending']],
    body: partyRows.length > 0 ? partyRows : [['No parties recorded', '-', '-', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [13, 27, 54], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  if (cursorY > 235) {
    doc.addPage();
    cursorY = 18;
  }

  // Section 5: Driver Hisab Balances
  doc.setTextColor(13, 27, 54);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('5. Driver Hisab Summary', marginX, cursorY);
  cursorY += 3;

  const driverRows = data.drivers.map((drv) => {
    const txs = data.driverTransactions.filter((t) => t.driverId === drv.id);
    const earned = round2(
      txs.filter((t) => t.type === DriverEntryType.Wage).reduce((s, t) => s + t.wageAmount + t.bhattaAmount, 0)
    );
    const paid = round2(
      txs.filter((t) => t.type === DriverEntryType.Advance).reduce((s, t) => s + t.advanceAmount, 0)
    );
    const due = round2(earned - paid);
    return [
      drv.name,
      machineMap.get(drv.machineId)?.name ?? 'Unassigned',
      drv.wageType,
      formatRsPdf(earned),
      formatRsPdf(paid),
      formatRsPdf(due),
    ];
  });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Driver', 'Assigned Machine', 'Wage Type', 'Earned', 'Advances', 'Balance Due']],
    body: driverRows.length > 0 ? driverRows : [['No drivers recorded', '-', '-', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // Section 6: Itemized Work Logs (if any)
  if (workLogs.length > 0) {
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
    if (cursorY > 235) {
      doc.addPage();
      cursorY = 18;
    }

    doc.setTextColor(13, 27, 54);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('6. Work Logs & GST Billing Register', marginX, cursorY);
    cursorY += 3;

    const sortedLogs = [...workLogs].sort((a, b) => b.date.localeCompare(a.date));
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Date', 'Party', 'Machine', 'Qty x Rate', 'Base', 'GST', 'Total']],
      body: sortedLogs.map((w) => [
        formatDateIN(w.date),
        partyMap.get(w.partyId)?.name ?? 'Party',
        machineMap.get(w.machineId)?.name ?? 'Machine',
        `${formatNumberIN(w.quantity)} ${w.contractType}\n@ ${formatRsPdf(w.rate)}`,
        formatRsPdf(w.baseAmount),
        w.gstRate > 0 ? `${w.gstRate}%\n${formatRsPdf(round2(w.cgstAmount + w.sgstAmount))}` : '0%',
        formatRsPdf(w.totalAmount),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [20, 39, 74], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
      columnStyles: {
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right', fontStyle: 'bold' },
      },
    });
  }

  // Page Footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `${data.companyName || 'APS construction'} — Fleet Ledger (${today})`,
      marginX,
      pageHeight - 8
    );
    doc.text(
      `Software by Rajneesh Singraul • © 2026   |   Page ${i} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8,
      { align: 'right' }
    );
  }

  doc.save(filename);
  return filename;
}

export function exportFleetDataJson(data: FleetAppData): string {
  const filename = `Fleet_Backup_${todayISO()}.json`;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

export function validateImportedFleetJson(rawText: string): { ok: true; data: FleetAppData } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawText) as Partial<FleetAppData>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Invalid backup file: root must be a JSON object.' };
    }

    const arrayFields = [
      'machines',
      'parties',
      'workLogs',
      'payments',
      'dieselLogs',
      'maintenanceExpenses',
      'drivers',
      'driverTransactions',
      'driverAttendances',
      'driverDailyExpenses',
      'khatabookPersons',
      'khatabookEntries',
    ] as const;

    const hasRecognizedField =
      typeof parsed.companyName === 'string' ||
      arrayFields.some((key) => Array.isArray(parsed[key]));

    if (!hasRecognizedField) {
      return {
        ok: false,
        error: 'This JSON file does not appear to be a valid fleet backup.',
      };
    }

    const normalized: FleetAppData = {
      companyName:
        typeof parsed.companyName === 'string' && parsed.companyName.trim()
          ? parsed.companyName.trim()
          : 'APS construction',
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

    return { ok: true, data: normalized };
  } catch {
    return { ok: false, error: 'Could not parse JSON. Please select a valid .json backup file.' };
  }
}
