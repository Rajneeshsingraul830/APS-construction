import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { FleetStore } from '../hooks/useFleetStore';
import { Party } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';
import {
  buildPartyWhatsAppMessage,
  buildWhatsAppUrl,
  formatDateIN,
  formatINR,
  formatNumberIN,
  getContractUnitLabel,
} from '../utils/format';

interface PartiesScreenProps {
  store: FleetStore;
  lang: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

interface PartyFormState {
  id?: string;
  name: string;
  contactPerson: string;
  phone: string;
  gstin: string;
  site: string;
}

const EMPTY_FORM: PartyFormState = {
  name: '',
  contactPerson: '',
  phone: '',
  gstin: '',
  site: '',
};

export function PartiesScreen({ store, lang, onNotify }: PartiesScreenProps) {
  const { data, partyBalances, metrics, saveParty, deleteParty } = store;

  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'PENDING' | 'SETTLED'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<PartyFormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Party | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return partyBalances.filter((pb) => {
      if (filterMode === 'PENDING' && pb.pending <= 0) return false;
      if (filterMode === 'SETTLED' && pb.pending > 0) return false;
      if (!q) return true;
      return (
        pb.party.name.toLowerCase().includes(q) ||
        pb.party.site.toLowerCase().includes(q) ||
        pb.party.phone.includes(q) ||
        pb.party.gstin.toLowerCase().includes(q)
      );
    });
  }, [partyBalances, filterMode, search]);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p: Party) => {
    setForm({
      id: p.id,
      name: p.name,
      contactPerson: p.contactPerson ?? '',
      phone: p.phone,
      gstin: p.gstin,
      site: p.site,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    saveParty({
      id: form.id,
      name: form.name.trim(),
      contactPerson: form.contactPerson.trim() || undefined,
      phone: form.phone.trim(),
      gstin: form.gstin.trim().toUpperCase(),
      site: form.site.trim(),
    });
    setModalOpen(false);
    onNotify(form.id ? 'Party details updated' : 'New party added');
  };

  const handleCopyStatement = async (message: string, partyName: string) => {
    try {
      await navigator.clipboard.writeText(message);
      onNotify(`Balance statement copied for ${partyName}`);
    } catch {
      onNotify('Ready to share via WhatsApp button', 'info');
    }
  };

  const machineMap = useMemo(() => new Map(data.machines.map((m) => [m.id, m.name])), [data.machines]);

  return (
    <div className="space-y-4">
      {/* Header & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{getTranslation(lang, 'partiesTitle')}</h2>
          <p className="text-xs text-slate-500">
            {getTranslation(lang, 'partiesSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{getTranslation(lang, 'addParty')}</span>
        </button>
      </div>

      {/* Top Financial Strip */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 grid grid-cols-3 gap-3 divide-x divide-slate-100">
        <div>
          <p className="text-xs text-slate-500">{getTranslation(lang, 'totalBilled')}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900">
            {formatINR(metrics.totalIncome)}
          </p>
        </div>
        <div className="pl-3">
          <p className="text-xs text-slate-500">{getTranslation(lang, 'totalPaid')}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700">
            {formatINR(metrics.totalCollected)}
          </p>
        </div>
        <div className="pl-3">
          <p className="text-xs text-slate-500">{getTranslation(lang, 'balanceDue')}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-orange-700">
            {formatINR(metrics.totalReceivables)}
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={getTranslation(lang, 'searchParties')}
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
          {(['ALL', 'PENDING', 'SETTLED'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterMode(mode)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filterMode === mode ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {mode === 'ALL'
                ? getTranslation(lang, 'filterAll')
                : mode === 'PENDING'
                ? getTranslation(lang, 'filterPendingDues')
                : getTranslation(lang, 'filterSettled')}
            </button>
          ))}
        </div>
      </div>

      {/* Parties List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-slate-200/90 text-center">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">{getTranslation(lang, 'noParties')}</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            {getTranslation(lang, 'noPartiesDesc')}
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="mt-4 min-h-[40px] px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{getTranslation(lang, 'addFirstParty')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(({ party, billed, paid, pending, workLogCount, paymentCount }) => {
            const isExpanded = expandedId === party.id;
            const partyLogs = data.workLogs.filter((w) => w.partyId === party.id);
            const partyPays = data.payments.filter((p) => p.partyId === party.id);
            const waMsg = buildPartyWhatsAppMessage({
              companyName: data.companyName,
              party,
              billed,
              paid,
              pending,
              recentLogs: partyLogs,
            });
            const waUrl = buildWhatsAppUrl(party.phone, waMsg);

            return (
              <div
                key={party.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden transition-all"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setExpandedId(isExpanded ? null : party.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedId(isExpanded ? null : party.id);
                    }
                  }}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-slate-900 truncate">{party.name}</h3>
                      {party.site && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          {party.site}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1 flex-wrap font-mono">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {party.phone}
                      </span>
                      {party.gstin && <span>GSTIN: {party.gstin}</span>}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="text-left sm:text-right font-mono">
                      <p className={`text-base sm:text-lg font-extrabold ${pending > 0 ? 'text-orange-700' : 'text-emerald-700'}`}>
                        {formatINR(pending)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Billed {formatINR(billed)} · Paid {formatINR(paid)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label="WhatsApp Reminder"
                        title="WhatsApp Reminder"
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition-colors shadow-2xs"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        aria-label="Expand statement"
                        className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 transition-colors"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expanded Ledger Details */}
                {isExpanded && (
                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-2 border-t border-slate-100 bg-slate-50/60 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800">
                        Ledger Activity ({workLogCount} work shifts, {paymentCount} payments)
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyStatement(waMsg, party.name)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                          <span>Copy WhatsApp Text</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(party)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-navy-900 text-white hover:bg-navy-800 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(party)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-semibold transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Work Logs Preview */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Recent Work Shifts</p>
                      {partyLogs.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No work logs recorded for this party yet.</p>
                      ) : (
                        <div className="bg-white rounded-xl border border-slate-200/90 divide-y divide-slate-100 text-xs font-mono">
                          {partyLogs.slice(0, 5).map((log) => (
                            <div key={log.id} className="p-2.5 flex items-center justify-between gap-2">
                              <div>
                                <span className="font-bold text-slate-900">{machineMap.get(log.machineId) ?? 'Machine'}</span>
                                <span className="text-slate-500 ml-2">{formatDateIN(log.date)}</span>
                                <span className="text-slate-500 ml-2">
                                  ({formatNumberIN(log.quantity)} {getContractUnitLabel(log.contractType, log.quantity)})
                                </span>
                              </div>
                              <span className="font-bold text-slate-900">{formatINR(log.totalAmount)}</span>
                            </div>
                          ))}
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

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Edit Party Details' : 'Add New Party / Client'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Party / Contractor Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Sharma Infrastructure Ltd"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
              <input
                type="tel"
                required
                maxLength={10}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })}
                placeholder="e.g., 9876543210"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Site / Location</label>
              <input
                type="text"
                value={form.site}
                onChange={(e) => setForm({ ...form, site: e.target.value })}
                placeholder="e.g., Sector 12 Highway Project"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person</label>
              <input
                type="text"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                placeholder="e.g., Mr. Rajesh Sharma"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN (Optional)</label>
              <input
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                placeholder="23AAAAA0000A1Z5"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono uppercase text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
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
              className="min-h-[42px] px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors shadow-sm"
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
            deleteParty(deleteTarget.id);
            setDeleteTarget(null);
            onNotify('Party removed', 'info');
          }
        }}
        title="Delete Party?"
        message="Are you sure you want to remove this party? All associated work logs and payments will also be removed."
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}
