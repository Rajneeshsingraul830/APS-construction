import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileJson, Upload } from 'lucide-react';
import { FleetAppData } from '../types';
import { exportFleetDataJson, validateImportedFleetJson } from '../utils/pdfReport';
import { Modal } from './Modal';

interface BackupDataModalProps {
  open: boolean;
  onClose: () => void;
  data: FleetAppData;
  onImport: (imported: FleetAppData) => void;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

export function BackupDataModal({
  open,
  onClose,
  data,
  onImport,
  onNotify,
}: BackupDataModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<FleetAppData | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');

  const resetImportState = () => {
    setPendingImport(null);
    setImportError(null);
    setFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    resetImportState();
    onClose();
  };

  const handleExport = () => {
    const exportedName = exportFleetDataJson(data);
    onNotify(`Downloaded ${exportedName}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setImportError(null);
    setPendingImport(null);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = validateImportedFleetJson(text);
      if (result.ok) {
        setPendingImport(result.data);
      } else {
        setImportError(result.error);
      }
    };
    reader.onerror = () => {
      setImportError('Failed to read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;
    onImport(pendingImport);
    onNotify(`Restored backup for ${pendingImport.companyName}`);
    handleClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Export / Import Data (.json)"
      subtitle="Save a complete local backup or restore records from a previous .json file"
    >
      <div className="space-y-5">
        {/* Export Section */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-navy-900 text-white flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-slate-900">Export Full Backup (.json)</h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Downloads all machines, parties, work logs, payments, diesel, spares, and driver hisab stored in this browser.
              </p>
              <button
                type="button"
                onClick={handleExport}
                className="mt-3 min-h-[42px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <FileJson className="w-4 h-4" />
                <span>Download Backup (.json)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Import Section */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-slate-900">Import Backup (.json)</h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Select a previously exported `.json` file to restore your business records on this device.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
                id="fleet-json-upload"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label
                  htmlFor="fleet-json-upload"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Upload className="w-4 h-4" />
                  <span>Choose .json File</span>
                </label>
                {fileName && <span className="text-xs text-slate-500 truncate max-w-[180px]">{fileName}</span>}
              </div>

              {importError && (
                <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{importError}</span>
                </div>
              )}

              {pendingImport && (
                <div className="mt-3 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Valid Backup Ready: {pendingImport.companyName}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 text-xs text-slate-700 font-mono tabular-nums">
                    <span>{pendingImport.machines.length} Machines</span>
                    <span>{pendingImport.parties.length} Parties</span>
                    <span>{pendingImport.workLogs.length} Work Logs</span>
                    <span>{pendingImport.payments.length} Payments</span>
                    <span>{pendingImport.dieselLogs.length} Diesel Logs</span>
                    <span>{pendingImport.drivers.length} Drivers</span>
                  </div>
                  <p className="text-[11px] text-amber-800">
                    Importing will replace the current data stored in this browser.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleConfirmImport}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Restore & Replace Data
                    </button>
                    <button
                      type="button"
                      onClick={resetImportState}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
