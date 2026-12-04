/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { BackupDataModal } from './components/BackupDataModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DailyPdfReminderModal } from './components/DailyPdfReminderModal';
import { Layout } from './components/Layout';
import { Toast, ToastMessage } from './components/Toast';
import { useFleetStore } from './hooks/useFleetStore';
import { DashboardScreen } from './screens/DashboardScreen';
import { DriversScreen } from './screens/DriversScreen';
import { FleetExpensesScreen } from './screens/FleetExpensesScreen';
import { KhatabookScreen } from './screens/KhatabookScreen';
import { MachinesScreen } from './screens/MachinesScreen';
import { PartiesScreen } from './screens/PartiesScreen';
import { PaymentsScreen } from './screens/PaymentsScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { WorkLogsScreen } from './screens/WorkLogsScreen';
import { ScreenId } from './types';
import { LanguageCode } from './utils/i18n';
import { todayISO } from './utils/format';
import { generateDailyFleetPdf, PdfAuditFilter } from './utils/pdfReport';

export default function App() {
  const store = useFleetStore();
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [dailyReminderOpen, setDailyReminderOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const [lang, setLang] = useState<LanguageCode>(() => {
    try {
      return (window.localStorage.getItem('bhoomifleet_lang_v1') as LanguageCode) || 'hi';
    } catch {
      return 'hi';
    }
  });

  const handleToggleLang = useCallback(() => {
    const next = lang === 'en' ? 'hi' : 'en';
    setLang(next);
    try {
      window.localStorage.setItem('bhoomifleet_lang_v1', next);
    } catch {}
  }, [lang]);

  const handleNotify = useCallback((text: string, tone: 'success' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Once-per-day PDF backup reminder popup
  useEffect(() => {
    const today = todayISO();
    if (!store.hasAnyData) return;
    if (store.lastPdfBackupDate === today || store.dailyReminderSeenDate === today) return;

    const timer = window.setTimeout(() => {
      setDailyReminderOpen(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [store.hasAnyData, store.lastPdfBackupDate, store.dailyReminderSeenDate]);

  const handleDownloadDailyPdf = useCallback(
    (filter?: PdfAuditFilter) => {
      const filename = generateDailyFleetPdf(store.data, filter);
      store.recordPdfBackup(todayISO());
      setDailyReminderOpen(false);
      handleNotify(`Saved ${filename}`);
    },
    [store, handleNotify]
  );

  const handleDismissDailyReminder = useCallback(() => {
    store.markDailyReminderSeen(todayISO());
    setDailyReminderOpen(false);
  }, [store]);

  const handleNavigate = useCallback((screen: ScreenId) => {
    setActiveScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <Layout
      activeScreen={activeScreen}
      onNavigate={handleNavigate}
      companyName={store.data.companyName}
      lang={lang}
      onToggleLang={handleToggleLang}
      onOpenBackupModal={() => setBackupModalOpen(true)}
      onClearData={() => setClearConfirmOpen(true)}
    >
      {activeScreen === 'dashboard' && (
        <DashboardScreen
          store={store}
          onNavigate={handleNavigate}
          lang={lang}
          onNotify={handleNotify}
        />
      )}
      {activeScreen === 'machines' && (
        <MachinesScreen store={store} lang={lang} onNotify={handleNotify} />
      )}
      {activeScreen === 'parties' && (
        <PartiesScreen store={store} lang={lang} onNotify={handleNotify} />
      )}
      {activeScreen === 'worklogs' && (
        <WorkLogsScreen store={store} onNavigate={handleNavigate} lang={lang} onNotify={handleNotify} />
      )}
      {activeScreen === 'payments' && (
        <PaymentsScreen store={store} onNavigate={handleNavigate} lang={lang} onNotify={handleNotify} />
      )}
      {(activeScreen === 'diesel' || activeScreen === 'expenses') && (
        <FleetExpensesScreen
          store={store}
          initialTab={activeScreen === 'diesel' ? 'diesel' : 'expenses'}
          onNavigate={handleNavigate}
          lang={lang}
          onNotify={handleNotify}
        />
      )}
      {activeScreen === 'drivers' && (
        <DriversScreen store={store} lang={lang} onNotify={handleNotify} />
      )}
      {activeScreen === 'khatabook' && (
        <KhatabookScreen store={store} lang={lang} onNotify={handleNotify} />
      )}
      {activeScreen === 'reports' && (
        <ReportsScreen
          store={store}
          onDownloadPdf={handleDownloadDailyPdf}
          lang={lang}
          onNotify={handleNotify}
        />
      )}

      <BackupDataModal
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        data={store.data}
        onImport={store.importData}
        onNotify={handleNotify}
      />

      <DailyPdfReminderModal
        open={dailyReminderOpen}
        companyName={store.data.companyName}
        onDownloadNow={() => handleDownloadDailyPdf()}
        onDismiss={handleDismissDailyReminder}
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          store.clearSampleData();
          setClearConfirmOpen(false);
          handleNotify(lang === 'hi' ? 'सभी डेटा साफ़ कर दिया गया है।' : 'All records cleared.', 'info');
        }}
        title={lang === 'hi' ? 'सभी डेटा साफ़ करें?' : 'Clear All Data?'}
        message={
          lang === 'hi'
            ? 'यह इस ब्राउज़र से सभी मशीनें, पार्टियां, काम लॉग, भुगतान, डीजल लॉग, रखरखाव खर्च और ड्राइवर हिसाब प्रविष्टियों को हटा देगा। आपकी कंपनी का नाम सुरक्षित रहेगा।'
            : 'This removes all machines, parties, work logs, payments, diesel logs, maintenance expenses, and driver hisab entries from this browser. Your company name will be kept.'
        }
        confirmLabel={lang === 'hi' ? 'डेटा साफ़ करें' : 'Clear Data'}
        destructive
      />

      <Toast toast={toast} />
    </Layout>
  );
}
