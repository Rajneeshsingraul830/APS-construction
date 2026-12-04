import React, { useMemo, useState } from 'react';
import { Banknote, Building2, IndianRupee, Pencil, Plus, Smartphone, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { FleetStore } from '../hooks/useFleetStore';
import { ClientPayment, PaymentMode, ScreenId } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';
import { formatDateIN, formatINR, todayISO } from '../utils/format';

interface PaymentsScreenProps {
  store: FleetStore;
  onNavigate: (screen: ScreenId) => void;
  lang: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

interface PaymentFormState {
  id?: string;
  partyId: string;
  date: string;
  amount: string;
  mode: PaymentMode;
  reference: string;
  notes: string;
}

export function PaymentsScreen({ store, onNavigate, lang, onNotify }: PaymentsScreenProps) {
  const { data, partyBalances, savePayment, deletePayment } = store;

  const [filterMode, setFilterMode] = useState<'ALL' | PaymentMode>('ALL');
  const [filterParty, setFilterParty] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ClientPayment | null>(null);

  const partyBalanceMap = useMemo(
    () => new Map(partyBalances.map((pb) => [pb.party.id, pb])),
    [partyBalances]
  );

  const buildInitialForm = (): PaymentFormState => ({
    partyId: data.parties[0]?.id ?? '',
    date: todayISO(),
    amount: '',
    mode: PaymentMode.UPI,
    reference: '',
    notes: '',
  });

  const [form, setForm] = useState<PaymentFormState>(buildInitialForm);

  const partyMap = useMemo(() => new Map(data.parties.map((p) => [p.id, p])), [data.parties]);

  const filteredPayments = useMemo(() => {
    return [...data.payments]
      .filter((p) => {
        if (filterMode !== 'ALL' && p.mode !== filterMode) return false;
        if (filterParty !== 'ALL' && p.partyId !== filterParty) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.payments, filterMode, filterParty]);

  const paymentTotals = useMemo(() => {
    const total = filteredPayments.reduce((acc, p) => acc + p.amount, 0);
    const upi = filteredPayments.filter((p) => p.mode === PaymentMode.UPI).reduce((acc, p) => acc + p.amount, 0);
    const bank = filteredPayments.filter((p) => p.mode === PaymentMode.Bank).reduce((acc, p) => acc + p.amount, 0);
    const cash = filteredPayments.filter((p) => p.mode === PaymentMode.Cash).reduce((acc, p) => acc + p.amount, 0);
    return { total, upi, bank, cash };
  }, [filteredPayments]);

  const openAdd = () => {
    setForm(buildInitialForm());
    setModalOpen(true);
  };

  const openEdit = (p: ClientPayment) => {
    setForm({
      id: p.id,
      partyId: p.partyId,
      date: p.date,
      amount: String(p.amount),
      mode: p.mode,
      reference: p.reference ?? '',
      notes: p.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(form.amount);
    if (!form.partyId || !form.date || isNaN(amt) || amt <= 0) {
      onNotify(lang === 'hi' ? 'कृपया वैध भुगतान राशि दर्ज करें और पार्टी चुनें।' : 'Please enter a valid payment amount and select a party.', 'info');
      return;
    }

    savePayment({
      id: form.id,
      partyId: form.partyId,
      date: form.date,
      amount: amt,
      mode: form.mode,
      reference: form.mode === PaymentMode.Cash ? undefined : (form.reference.trim() || undefined),
      notes: form.notes.trim() || undefined,
    });

    setModalOpen(false);
    onNotify(form.id ? (lang === 'hi' ? 'भुगतान अपडेट हुआ' : 'Payment updated') : (lang === 'hi' ? 'ग्राहक भुगतान सफलताપૂર્વक दर्ज हुआ' : 'Client payment recorded successfully'));
  };

  const canRecordPayment = data.parties.length > 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{getTranslation(lang, 'paymentsTitle')}</h2>
          <p className="text-xs text-slate-500">
            {getTranslation(lang, 'paymentsSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          disabled={!canRecordPayment}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{getTranslation(lang, 'recordPayment')}</span>
        </button>
      </div>

      {!canRecordPayment && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-900 font-medium">
            {getTranslation(lang, 'paymentNoPartyNote')}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('parties')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold whitespace-nowrap"
          >
            {getTranslation(lang, 'addParty')}
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'totalCollected')}</p>
          <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-emerald-700">
            {formatINR(paymentTotals.total)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'upi')}</p>
          <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-indigo-700">
            {formatINR(paymentTotals.upi)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'bank')}</p>
          <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-blue-700">
            {formatINR(paymentTotals.bank)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-medium text-slate-500">{getTranslation(lang, 'cash')}</p>
          <p className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-slate-900">
            {formatINR(paymentTotals.cash)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select
          value={filterParty}
          onChange={(e) => setFilterParty(e.target.value)}
          aria-label="Filter by party"
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
        >
          <option value="ALL">{getTranslation(lang, 'allParties')} ({data.parties.length})</option>
          {data.parties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
          {(['ALL', PaymentMode.UPI, PaymentMode.Bank, PaymentMode.Cash] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterMode(mode)}
              className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                filterMode === mode ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {mode === 'ALL' ? getTranslation(lang, 'allModes') : mode}
            </button>
          ))}
        </div>
      </div>

      {/* Payments List */}
      {filteredPayments.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-slate-200/90 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <IndianRupee className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">
            {lang === 'hi' ? 'कोई भुगतान दर्ज नहीं है' : 'No client payments recorded'}
          </h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            {lang === 'hi'
              ? 'पार्टी के बकाया को अपने आप अपडेट करने के लिए UPI, बैंक ट्रांसफर या नकद भुगतान दर्ज करें।'
              : 'Record client remittances received via UPI, Bank transfer or Cash to automatically update party balances.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
          <div className="divide-y divide-slate-100">
            {filteredPayments.map((pay, index) => {
              const party = partyMap.get(pay.partyId);
              return (
                <div key={pay.id} className="p-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {index + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {party?.name ?? 'Unknown Party'}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono">
                          {pay.mode}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {formatDateIN(pay.date)}
                        </span>
                      </div>
                      {(pay.reference || pay.notes) && (
                        <p className="text-xs text-slate-500 mt-1 truncate">
                          {pay.reference ? `Ref: ${pay.reference}` : ''} {pay.notes ? `· ${pay.notes}` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-emerald-700">
                      +{formatINR(pay.amount)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(pay)}
                        aria-label="Edit payment"
                        className="p-2 rounded-xl text-slate-400 hover:text-navy-900 hover:bg-slate-100 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(pay)}
                        aria-label="Delete payment"
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? (lang === 'hi' ? 'ग्राहक भुगतान बदलें' : 'Edit Client Payment') : (lang === 'hi' ? 'ग्राहक भुगतान दर्ज करें' : 'Record Client Payment')}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'hi' ? 'पार्टी / ग्राहक चुनें *' : 'Select Party / Client *'}
            </label>
            <select
              value={form.partyId}
              onChange={(e) => setForm({ ...form, partyId: e.target.value })}
              required
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            >
              {data.parties.map((p) => {
                const pb = partyBalanceMap.get(p.id);
                return (
                  <option key={p.id} value={p.id}>
                    {p.name} {pb ? `(Due: ₹${pb.pending})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'hi' ? 'भुगतान तारीख *' : 'Payment Date *'}
              </label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'hi' ? 'प्राप्त राशि (₹) *' : 'Amount Received (₹) *'}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="e.g., 25000"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'hi' ? 'भुगतान का तरीका *' : 'Payment Mode *'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[PaymentMode.UPI, PaymentMode.Bank, PaymentMode.Cash].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setForm({ ...form, mode })}
                  className={`min-h-[42px] py-2 rounded-xl text-xs font-bold border transition-colors ${
                    form.mode === mode
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {form.mode !== PaymentMode.Cash && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'hi' ? 'संदर्भ / ट्रांजेक्शन ID / चेक नंबर' : 'Reference / Transaction ID / Cheque No.'}
              </label>
              <input
                type="text"
                value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                placeholder={lang === 'hi' ? 'उदा., UPI/432198765412' : 'e.g., UPI/432198765412'}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'hi' ? 'नोट्स (वैकल्पिक)' : 'Notes (Optional)'}
            </label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={lang === 'hi' ? 'उदा., रनिंग बिल #4 के विरुद्ध प्राप्त' : 'e.g., Received against running bill #4'}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deletePayment(deleteTarget.id);
            setDeleteTarget(null);
            onNotify(lang === 'hi' ? 'भुगतान प्रविष्टि हटाई गई' : 'Payment entry deleted', 'info');
          }
        }}
        title={lang === 'hi' ? 'भुगतान रिकॉर्ड हटाएं?' : 'Delete Payment Record?'}
        message={lang === 'hi' ? 'क्या आप इस भुगतान रिकॉर्ड को हटाना चाहते हैं? पार्टी बकाया अपडेट हो जाएगा।' : 'Are you sure you want to delete this payment record? Party receivables will be updated.'}
        confirmLabel={getTranslation(lang, 'delete')}
        destructive
      />
    </div>
  );
}
