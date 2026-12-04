import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { FleetStore } from '../hooks/useFleetStore';
import { KhatabookEntry, KhatabookEntryType, KhatabookPerson } from '../types';
import { LanguageCode, getTranslation } from '../utils/i18n';
import { formatDateIN, formatINR, formatNumberIN, round2, todayISO } from '../utils/format';

interface KhatabookScreenProps {
  store: FleetStore;
  lang: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'info') => void;
}

interface PersonFormState {
  id?: string;
  name: string;
  phone: string;
  notes: string;
}

interface EntryFormState {
  personId: string;
  date: string;
  type: KhatabookEntryType;
  amount: string;
  note: string;
}

export function KhatabookScreen({ store, lang, onNotify }: KhatabookScreenProps) {
  const { data, saveKhatabookPerson, deleteKhatabookPerson, saveKhatabookEntry, deleteKhatabookEntry } = store;

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'given' | 'taken'>('all');
  const [expandedPersonId, setExpandedPersonId] = useState<string | null>(null);

  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [deletePersonTarget, setDeletePersonTarget] = useState<KhatabookPerson | null>(null);

  const [personForm, setPersonForm] = useState<PersonFormState>({
    name: '',
    phone: '',
    notes: '',
  });

  const [entryForm, setEntryForm] = useState<EntryFormState>({
    personId: '',
    date: todayISO(),
    type: 'given', // 'given' = दिया (Given/Lent), 'taken' = लिया (Taken/Borrowed)
    amount: '',
    note: '',
  });

  const personSummaries = useMemo(() => {
    return data.khatabookPersons.map((person) => {
      const entries = data.khatabookEntries.filter((e) => e.personId === person.id);
      const totalGiven = round2(
        entries.filter((e) => e.type === 'given').reduce((acc, e) => acc + e.amount, 0)
      );
      const totalTaken = round2(
        entries.filter((e) => e.type === 'taken').reduce((acc, e) => acc + e.amount, 0)
      );
      const netBalance = round2(totalGiven - totalTaken); // positive = you will get (Given > Taken), negative = you have to give (Taken > Given)
      return {
        person,
        entries,
        totalGiven,
        totalTaken,
        netBalance,
      };
    });
  }, [data.khatabookPersons, data.khatabookEntries]);

  const filteredPersons = useMemo(() => {
    return personSummaries.filter(({ person }) => {
      const matchesSearch =
        person.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (person.phone && person.phone.includes(searchQuery)) ||
        (person.notes && person.notes.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;
      if (filterMode === 'given') return true; // Could filter active
      if (filterMode === 'taken') return true;
      return true;
    });
  }, [personSummaries, searchQuery, filterMode]);

  const totals = useMemo(() => {
    const totalGivenAll = round2(personSummaries.reduce((acc, p) => acc + p.totalGiven, 0));
    const totalTakenAll = round2(personSummaries.reduce((acc, p) => acc + p.totalTaken, 0));
    const netOverall = round2(totalGivenAll - totalTakenAll);
    return { totalGivenAll, totalTakenAll, netOverall };
  }, [personSummaries]);

  const openAddPerson = () => {
    setPersonForm({ name: '', phone: '', notes: '' });
    setPersonModalOpen(true);
  };

  const openEditPerson = (p: KhatabookPerson) => {
    setPersonForm({
      id: p.id,
      name: p.name,
      phone: p.phone ?? '',
      notes: p.notes ?? '',
    });
    setPersonModalOpen(true);
  };

  const handlePersonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!personForm.name.trim()) return;
    saveKhatabookPerson({
      id: personForm.id,
      name: personForm.name.trim(),
      phone: personForm.phone.trim() || undefined,
      notes: personForm.notes.trim() || undefined,
    });
    setPersonModalOpen(false);
    onNotify(personForm.id ? 'Person details updated' : 'Person added to Khatabook');
  };

  const openEntryModal = (personId: string, type: KhatabookEntryType) => {
    setEntryForm({
      personId,
      date: todayISO(),
      type,
      amount: '',
      note: '',
    });
    setEntryModalOpen(true);
  };

  const handleEntrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.max(0, Number(entryForm.amount) || 0);
    if (!entryForm.personId || amount <= 0) return;

    saveKhatabookEntry({
      personId: entryForm.personId,
      date: entryForm.date || todayISO(),
      type: entryForm.type,
      amount,
      note: entryForm.note.trim() || undefined,
    });
    setEntryModalOpen(false);
    onNotify(entryForm.type === 'given' ? 'Given / Lent entry recorded' : 'Taken / Borrowed entry recorded');
  };

  const shareWhatsApp = (personName: string, netBalance: number, phone?: string) => {
    const sign = netBalance >= 0 ? (lang === 'hi' ? 'लेना बाकी (Give)' : 'You will get') : (lang === 'hi' ? 'देना बाकी (Get)' : 'You will give');
    const msg = `*${data.companyName} - Khatabook Ledger*\n👤 ${personName}\n📊 Balance: ₹${formatNumberIN(Math.abs(netBalance))} (${sign})\n\nThank you!`;
    const url = `https://wa.me/${phone ? '91' + phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {lang === 'hi' ? 'खाताबुक (Khatabook)' : 'Khatabook Ledger'}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'hi'
              ? 'किसी भी व्यक्ति, सप्लायर या वर्कर का उधार / जमा हिसाब — लाइव नेट बैलेंस'
              : 'Track personal and supplier loans, credit (Given) and debit (Taken) with live balances'}
          </p>
        </div>
        <button
          type="button"
          onClick={openAddPerson}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shadow-sm"
        >
          <UserPlus className="w-4 h-4" />
          <span>{lang === 'hi' ? '+ व्यक्ति जोड़ें' : '+ Add Person'}</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 grid grid-cols-3 gap-3 divide-x divide-slate-100 shadow-2xs">
        <div>
          <p className="text-xs text-slate-500">{lang === 'hi' ? 'कुल दिया (Given)' : 'Total Given'}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700">
            {formatINR(totals.totalGivenAll)}
          </p>
        </div>
        <div className="pl-3">
          <p className="text-xs text-slate-500">{lang === 'hi' ? 'कुल लिया (Taken)' : 'Total Taken'}</p>
          <p className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-amber-700">
            {formatINR(totals.totalTakenAll)}
          </p>
        </div>
        <div className="pl-3">
          <p className="text-xs text-slate-500">{lang === 'hi' ? 'शुद्ध बैलेंस' : 'Net Balance'}</p>
          <p className={`mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums ${totals.netOverall >= 0 ? 'text-teal-700' : 'text-rose-700'}`}>
            {formatINR(Math.abs(totals.netOverall))} {totals.netOverall >= 0 ? (lang === 'hi' ? '(लेना है)' : '(Get)') : (lang === 'hi' ? '(देना है)' : '(Give)')}
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-2xl p-3 border border-slate-200/90 flex items-center gap-2">
        <Search className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={lang === 'hi' ? 'व्यक्ति का नाम या मोबाइल नंबर खोजें...' : 'Search person name or mobile...'}
          className="w-full bg-transparent border-none text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
      </div>

      {/* Person List */}
      {filteredPersons.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-slate-200/90 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">
            {lang === 'hi' ? 'कोई खाता दर्ज नहीं है' : 'No Khatabook Persons Found'}
          </h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            {lang === 'hi'
              ? 'लेन-देन शुरू करने के लिए ऊपर "+ व्यक्ति जोड़ें" पर क्लिक करें।'
              : 'Click "+ Add Person" above to start recording credit and debit ledger entries.'}
          </p>
          <button
            type="button"
            onClick={openAddPerson}
            className="mt-4 min-h-[40px] px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition-colors inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'पहला व्यक्ति जोड़ें' : 'Add First Person'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPersons.map(({ person, entries, totalGiven, totalTaken, netBalance }, idx) => {
            const isExpanded = expandedPersonId === person.id;
            const isGet = netBalance >= 0;

            return (
              <div key={person.id} className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setExpandedPersonId(isExpanded ? null : person.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedPersonId(isExpanded ? null : person.id);
                    }
                  }}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-xl bg-slate-100 text-slate-700 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 truncate">{person.name}</h3>
                      <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5 flex-wrap font-mono">
                        {person.phone && <span>📞 {person.phone}</span>}
                        {person.notes && <span className="truncate max-w-xs">📝 {person.notes}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="text-left sm:text-right font-mono">
                      <p className={`text-base sm:text-lg font-extrabold ${isGet ? 'text-teal-700' : 'text-rose-700'}`}>
                        {formatINR(Math.abs(netBalance))}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isGet ? (lang === 'hi' ? 'लेना है (Advance/Given)' : 'You will get') : (lang === 'hi' ? 'देना है (Due/Taken)' : 'You will give')}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEntryModal(person.id, 'given');
                        }}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'दिया' : 'Given'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEntryModal(person.id, 'taken');
                        }}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{lang === 'hi' ? 'लिया' : 'Taken'}</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Expand person history"
                        className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 transition-colors"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-2 border-t border-slate-100 bg-slate-50/60 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-xs text-slate-600 font-medium">
                        {lang === 'hi' ? 'कुल दिया:' : 'Total Given:'} <span className="font-mono font-bold text-emerald-700">{formatINR(totalGiven)}</span> · {lang === 'hi' ? 'कुल लिया:' : 'Total Taken:'} <span className="font-mono font-bold text-amber-700">{formatINR(totalTaken)}</span> ({entries.length} {lang === 'hi' ? 'प्रविष्टियां' : 'entries'})
                      </div>
                      <div className="flex items-center gap-2">
                        {person.phone && (
                          <button
                            type="button"
                            onClick={() => shareWhatsApp(person.name, netBalance, person.phone)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditPerson(person)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5 text-slate-400" />
                          <span>{lang === 'hi' ? 'बदलें' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletePersonTarget(person)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-semibold transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {entries.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">
                          {lang === 'hi' ? 'कोई लेन-देन प्रविष्टि दर्ज नहीं है।' : 'No transactions recorded yet.'}
                        </p>
                      ) : (
                        <div className="bg-white rounded-xl border border-slate-200/90 divide-y divide-slate-100 text-xs font-mono">
                          {entries.map((entry) => {
                            const isGiven = entry.type === 'given';
                            return (
                              <div key={entry.id} className="p-2.5 flex items-center justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${isGiven ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                      {isGiven ? (lang === 'hi' ? 'दिया (Given)' : 'Given') : (lang === 'hi' ? 'लिया (Taken)' : 'Taken')}
                                    </span>
                                    <span className="text-slate-500">{formatDateIN(entry.date)}</span>
                                  </div>
                                  {entry.note && (
                                    <p className="text-slate-600 font-sans mt-0.5 text-xs">{entry.note}</p>
                                  )}
                                </div>
                                <div className="text-right shrink-0">
                                  <span className={`font-bold ${isGiven ? 'text-emerald-700' : 'text-amber-700'}`}>
                                    {isGiven ? '+' : '-'}{formatINR(entry.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => deleteKhatabookEntry(entry.id)}
                                    aria-label="Delete entry"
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

      {/* Person Modal */}
      <Modal
        open={personModalOpen}
        onClose={() => setPersonModalOpen(false)}
        title={personForm.id ? (lang === 'hi' ? 'व्यक्ति विवरण बदलें' : 'Edit Person') : (lang === 'hi' ? 'नया व्यक्ति जोड़ें' : 'Add New Person')}
      >
        <form onSubmit={handlePersonSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'hi' ? 'व्यक्ति / पार्टी का नाम *' : 'Person Name *'}
            </label>
            <input
              type="text"
              required
              value={personForm.name}
              onChange={(e) => setPersonForm({ ...personForm, name: e.target.value })}
              placeholder={lang === 'hi' ? 'उदा., सुरेश कुमार' : 'e.g., Suresh Kumar'}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'hi' ? 'मोबाइल नंबर (WhatsApp)' : 'Mobile Number'}
            </label>
            <input
              type="tel"
              maxLength={10}
              value={personForm.phone}
              onChange={(e) => setPersonForm({ ...personForm, phone: e.target.value.replace(/\D/g, '') })}
              placeholder={lang === 'hi' ? 'उदा., 9823045612' : 'e.g., 9823045612'}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'hi' ? 'पता / विवरण (वैकल्पिक)' : 'Notes / Address (Optional)'}
            </label>
            <input
              type="text"
              value={personForm.notes}
              onChange={(e) => setPersonForm({ ...personForm, notes: e.target.value })}
              placeholder={lang === 'hi' ? 'उदा., डीजल सप्लायर' : 'e.g., Diesel vendor'}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPersonModalOpen(false)}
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

      {/* Entry Modal (Given / Taken) */}
      <Modal
        open={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        title={entryForm.type === 'given' ? (lang === 'hi' ? 'रुपये दिया (Given / Lent)' : 'Record Given Entry') : (lang === 'hi' ? 'रुपये लिया (Taken / Borrowed)' : 'Record Taken Entry')}
      >
        <form onSubmit={handleEntrySubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'hi' ? 'तारीख *' : 'Date *'}
              </label>
              <input
                type="date"
                required
                value={entryForm.date}
                onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'hi' ? 'राशि (₹) *' : 'Amount (₹) *'}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                required
                autoFocus
                value={entryForm.amount}
                onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })}
                placeholder="e.g., 5200"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'hi' ? 'विवरण / नोट (वैकल्पिक)' : 'Note / Reason (Optional)'}
            </label>
            <input
              type="text"
              value={entryForm.note}
              onChange={(e) => setEntryForm({ ...entryForm, note: e.target.value })}
              placeholder={lang === 'hi' ? 'उदा., नकद दिया / उधार लिया' : 'e.g., Cash given / Taken for parts'}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900/20 focus:border-navy-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEntryModalOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              {getTranslation(lang, 'cancel')}
            </button>
            <button
              type="submit"
              className={`min-h-[42px] px-5 py-2 rounded-xl text-white text-xs font-semibold transition-colors shadow-sm ${
                entryForm.type === 'given' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {getTranslation(lang, 'save')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletePersonTarget)}
        onClose={() => setDeletePersonTarget(null)}
        onConfirm={() => {
          if (deletePersonTarget) {
            deleteKhatabookPerson(deletePersonTarget.id);
            setDeletePersonTarget(null);
            onNotify('Person removed from Khatabook', 'info');
          }
        }}
        title={lang === 'hi' ? 'व्यक्ति हटाएं?' : 'Delete Person?'}
        message={lang === 'hi' ? 'क्या आप इस व्यक्ति और उनके सभी लेन-देन इतिहास को हटाना चाहते हैं?' : 'Are you sure you want to remove this person and their entire ledger history?'}
        confirmLabel={getTranslation(lang, 'delete')}
        destructive
      />
    </div>
  );
}
