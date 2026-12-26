import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Mail, Pencil, Plus, Search, Target, Trash2, X } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { JobApplication, JobApplicationStatus } from '../../types/wemantche';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

const STATUS_META: Record<
  JobApplicationStatus,
  { label: string; style: string }
> = {
  todo: {
    label: 'À postuler',
    style: 'bg-[#F4F8FF] text-[#64748B] border-[#E1EAF8]',
  },
  applied: {
    label: 'Envoyée',
    style: 'bg-[#E7F0FF] text-[#0B56A4] border-[#BFDBFE]',
  },
  interview: {
    label: 'Entretien',
    style: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]',
  },
  offer: {
    label: 'Offre reçue',
    style: 'bg-[#0B56A4] text-white border-[#0B56A4]',
  },
  rejected: {
    label: 'Refusée',
    style: 'bg-red-50 text-red-700 border-red-200',
  },
};

export function DashboardApplicationsTab({
  searchQuery = '',
  onClearGlobalSearch,
  highlightedApplicationId,
}: {
  searchQuery?: string;
  onClearGlobalSearch?: () => void;
  highlightedApplicationId?: string | null;
}) {
  const {
    applications,
    addApplication,
    updateApplication,
    updateApplicationStatus,
    deleteApplication,
    cvList,
    activeCv,
    openCoverLetterForCv,
    openAtsForApplication,
  } = useWemantche();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | JobApplicationStatus>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  const [cvId, setCvId] = useState(activeCv?.id || cvList[0]?.id || '');
  const [status, setStatus] = useState<JobApplicationStatus>('applied');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!editingId && !cvList.some((c) => c.id === cvId)) {
      setCvId(activeCv?.id || cvList[0]?.id || '');
    }
  }, [cvList, cvId, activeCv?.id, editingId]);

  useEffect(() => {
    if (!highlightedApplicationId) return;
    setStatusFilter('all');
    const el = document.getElementById(`application-row-${highlightedApplicationId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedApplicationId]);

  const counts = useMemo(() => {
    const map: Record<JobApplicationStatus, number> = {
      todo: 0,
      applied: 0,
      interview: 0,
      offer: 0,
      rejected: 0,
    };
    applications.forEach((a) => {
      map[a.status] += 1;
    });
    return map;
  }, [applications]);

  const filtered = useMemo(() => {
    const q = (query.trim() || searchQuery.trim()).toLowerCase();
    return applications.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.company} ${a.role} ${a.location || ''} ${a.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [applications, query, searchQuery, statusFilter]);

  const resetForm = () => {
    setEditingId(null);
    setCompany('');
    setRole('');
    setLocation('');
    setCvId(activeCv?.id || cvList[0]?.id || '');
    setStatus('applied');
    setNotes('');
  };

  const openEditForm = (app: JobApplication) => {
    setEditingId(app.id);
    setCompany(app.company);
    setRole(app.role);
    setLocation(app.location || '');
    setCvId(app.cvId || '');
    setStatus(app.status);
    setNotes(app.notes || '');
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    if (editingId) {
      updateApplication(editingId, {
        company: company.trim(),
        role: role.trim(),
        location: location.trim(),
        cvId: cvId || undefined,
        status,
        notes: notes.trim(),
      });
    } else {
      addApplication({
        company: company.trim(),
        role: role.trim(),
        location: location.trim(),
        cvId: cvId || activeCv?.id || '',
        status,
        appliedAt: new Date().toISOString().slice(0, 10),
        notes: notes.trim(),
      });
    }
    resetForm();
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Single Clean Pipeline Segmented Bar + Add Button */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrer les candidatures par statut"
          className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E1EAF8] rounded-xl"
          onKeyDown={(e) => {
            const order: Array<'all' | JobApplicationStatus> = [
              'all',
              'todo',
              'applied',
              'interview',
              'offer',
              'rejected',
            ];
            const idx = order.indexOf(statusFilter);
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              setStatusFilter(order[(idx + 1) % order.length]);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              setStatusFilter(order[(idx - 1 + order.length) % order.length]);
            }
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === 'all'}
            tabIndex={statusFilter === 'all' ? 0 : -1}
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
              statusFilter === 'all'
                ? 'bg-[#E7F0FF] text-[#0B56A4]'
                : 'text-[#64748B] hover:text-[#050A38]'
            }`}
          >
            Toutes ({applications.length})
          </button>
          {(['todo', 'applied', 'interview', 'offer', 'rejected'] as JobApplicationStatus[]).map(
            (st) => (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={statusFilter === st}
                tabIndex={statusFilter === st ? 0 : -1}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                  statusFilter === st
                    ? 'bg-[#E7F0FF] text-[#0B56A4]'
                    : 'text-[#64748B] hover:text-[#050A38]'
                }`}
              >
                {STATUS_META[st].label}{' '}
                <span className="font-mono tabular-nums opacity-80">({counts[st]})</span>
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:w-56">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer…"
              aria-label="Filtrer les candidatures"
              className={`w-full h-9.5 pl-8.5 pr-3 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-xl text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (showAddForm) {
                resetForm();
                setShowAddForm(false);
              } else {
                resetForm();
                setShowAddForm(true);
              }
            }}
            className={`h-9.5 px-4 bg-[#050A38] hover:bg-[#0B56A4] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            {showAddForm ? <X size={14} /> : <Plus size={14} />}
            <span>{showAddForm ? 'Fermer' : 'Ajouter'}</span>
          </button>
        </div>
      </div>

      {searchQuery.trim() && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-[#E7F0FF]/70 border border-[#BFDBFE] text-xs text-[#0B56A4]">
          <span>
            Recherche globale active : <strong className="font-semibold">« {searchQuery.trim()} »</strong>
          </span>
          {onClearGlobalSearch && (
            <button
              type="button"
              onClick={onClearGlobalSearch}
              className="font-semibold underline hover:text-[#082A73] cursor-pointer"
            >
              Effacer la recherche globale
            </button>
          )}
        </div>
      )}

      {/* Expandable Accessible Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-2xl border border-[#E1EAF8] space-y-4"
        >
          <div className="text-sm font-semibold text-[#050A38]">
            {editingId ? 'Modifier la candidature' : 'Nouvelle candidature'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="app-company" className="block text-xs font-medium text-[#475569] mb-1">
                Entreprise *
              </label>
              <input
                id="app-company"
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Ex. AfriTech Solutions"
                className={`w-full h-9 px-3 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-lg focus:border-[#0B56A4] ${FOCUS_RING}`}
              />
            </div>

            <div>
              <label htmlFor="app-role" className="block text-xs font-medium text-[#475569] mb-1">
                Intitulé du poste *
              </label>
              <input
                id="app-role"
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Ex. Développeur Full-Stack"
                className={`w-full h-9 px-3 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-lg focus:border-[#0B56A4] ${FOCUS_RING}`}
              />
            </div>

            <div>
              <label htmlFor="app-location" className="block text-xs font-medium text-[#475569] mb-1">
                Ville / Télétravail
              </label>
              <input
                id="app-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ex. Cotonou / Hybride"
                className={`w-full h-9 px-3 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-lg focus:border-[#0B56A4] ${FOCUS_RING}`}
              />
            </div>

            <div>
              <label htmlFor="app-cv" className="block text-xs font-medium text-[#475569] mb-1">
                CV associé
              </label>
              <select
                id="app-cv"
                value={cvId}
                onChange={(e) => setCvId(e.target.value)}
                className={`w-full h-9 px-2.5 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-lg cursor-pointer ${FOCUS_RING}`}
              >
                {cvList.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.docTitle || doc.personal.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="app-status" className="block text-xs font-medium text-[#475569] mb-1">
                Statut initial
              </label>
              <select
                id="app-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as JobApplicationStatus)}
                className={`w-full h-9 px-2.5 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-lg cursor-pointer ${FOCUS_RING}`}
              >
                {(Object.keys(STATUS_META) as JobApplicationStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="app-notes" className="block text-xs font-medium text-[#475569] mb-1">
                Notes / prochaine étape
              </label>
              <input
                id="app-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contact RH, relance prévue…"
                className={`w-full h-9 px-3 text-xs sm:text-[13px] bg-white border border-[#E1EAF8] rounded-lg focus:border-[#0B56A4] ${FOCUS_RING}`}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowAddForm(false);
              }}
              className={`h-9 px-3.5 rounded-lg border border-[#E1EAF8] text-xs font-semibold text-[#475569] hover:bg-[#F4F8FF] cursor-pointer ${FOCUS_RING}`}
            >
              Annuler
            </button>
            <button
              type="submit"
              className={`h-9 px-4 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              {editingId ? 'Mettre à jour' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-[#E1EAF8] text-center space-y-3">
          <Briefcase size={22} className="mx-auto text-[#94A3B8]" />
          <p className="text-sm font-medium text-[#050A38]">
            Aucune candidature trouvée.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              onClearGlobalSearch?.();
              setStatusFilter('all');
              resetForm();
              setShowAddForm(true);
            }}
            className={`h-9.5 px-4 text-xs font-semibold text-white bg-[#050A38] hover:bg-[#0B56A4] rounded-xl cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            Ajouter une candidature
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E1EAF8] overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E1EAF8] bg-[#F4F8FF]/60 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-4">Poste &amp; entreprise</th>
                  <th className="py-3 px-4">CV utilisé</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EAF8]/70 text-xs">
                {filtered.map((app) => {
                  const matchedCv = cvList.find((c) => c.id === app.cvId);
                  const stMeta = STATUS_META[app.status];
                  const isHighlighted = highlightedApplicationId === app.id;
                  return (
                    <tr
                      key={app.id}
                      id={`application-row-${app.id}`}
                      className={`transition-colors ${
                        isHighlighted
                          ? 'bg-[#E7F0FF] ring-2 ring-inset ring-[#0B56A4]/50'
                          : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <td className="py-3 px-4 align-middle">
                        <div className="font-semibold text-[#050A38] text-[13px]">
                          {app.role}
                        </div>
                        <div className="text-[#64748B]">
                          {app.company}
                          {app.location ? ` · ${app.location}` : ''}
                        </div>
                        {app.notes && (
                          <p className="mt-0.5 text-[11px] text-[#64748B] max-w-md truncate">
                            {app.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 align-middle">
                        {matchedCv ? (
                          <span className="text-[#334155]">
                            {matchedCv.docTitle || matchedCv.personal?.fullName || 'CV sans titre'}
                          </span>
                        ) : (
                          <span className="italic text-[#94A3B8]">CV supprimé</span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-middle font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                        {app.appliedAt}
                      </td>
                      <td className="py-3 px-4 align-middle">
                        <select
                          aria-label={`Statut pour ${app.company}`}
                          value={app.status}
                          onChange={(e) =>
                            updateApplicationStatus(
                              app.id,
                              e.target.value as JobApplicationStatus
                            )
                          }
                          className={`h-8 px-2.5 text-[11px] font-semibold rounded-lg border cursor-pointer ${stMeta.style} ${FOCUS_RING}`}
                        >
                          {(Object.keys(STATUS_META) as JobApplicationStatus[]).map(
                            (st) => (
                              <option key={st} value={st}>
                                {STATUS_META[st].label}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                      <td className="py-3 px-4 align-middle text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(app)}
                            title="Modifier cette candidature"
                            aria-label={`Modifier ${app.company}`}
                            className={`w-8 h-8 text-[#64748B] hover:text-[#0B56A4] hover:bg-[#F4F8FF] rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openCoverLetterForCv(app.cvId || activeCv?.id || '', {
                                company: app.company,
                                role: app.role,
                                location: app.location,
                              })
                            }
                            title="Créer une lettre ciblée"
                            className={`h-8 px-2.5 text-[11px] font-semibold text-[#050A38] bg-[#F4F8FF] hover:bg-[#E7F0FF] border border-[#E1EAF8] rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            <Mail size={12} className="text-[#0B56A4]" />
                            <span>Lettre</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openAtsForApplication(app)}
                            title="Tester l’offre dans l’Analyseur ATS"
                            className={`h-8 px-2.5 text-[11px] font-semibold text-[#0B56A4] bg-[#E7F0FF] hover:bg-[#0B56A4] hover:text-white rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            <Target size={12} />
                            <span>ATS</span>
                          </button>
                          {confirmDeleteId === app.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteApplication(app.id);
                                  setConfirmDeleteId(null);
                                }}
                                className={`h-8 px-2.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer ${FOCUS_RING}`}
                              >
                                Confirmer
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className={`h-8 px-2 text-[11px] font-semibold text-[#64748B] hover:bg-[#F4F8FF] rounded-lg cursor-pointer ${FOCUS_RING}`}
                              >
                                Non
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(app.id)}
                              aria-label={`Supprimer ${app.company}`}
                              className={`w-8 h-8 text-[#64748B] hover:text-red-600 hover:bg-red-50 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked List */}
          <div className="md:hidden divide-y divide-[#F1F5F9]">
            {filtered.map((app) => {
              const matchedCv = cvList.find((c) => c.id === app.cvId);
              const stMeta = STATUS_META[app.status];
              const isHighlighted = highlightedApplicationId === app.id;
              return (
                <div
                  key={app.id}
                  id={`application-card-${app.id}`}
                  className={`p-4 space-y-3 transition-colors ${
                    isHighlighted ? 'bg-[#E7F0FF] ring-2 ring-inset ring-[#0B56A4]/50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#050A38] truncate">
                        {app.role}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {app.company}
                        {app.location ? ` · ${app.location}` : ''} ·{' '}
                        <span className="font-mono tabular-nums">{app.appliedAt}</span>
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        CV :{' '}
                        {matchedCv ? (
                          matchedCv.docTitle || matchedCv.personal?.fullName || 'CV sans titre'
                        ) : (
                          <span className="italic text-[#94A3B8]">CV supprimé</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(app)}
                        aria-label={`Modifier ${app.company}`}
                        className={`w-9 h-9 text-[#64748B] hover:text-[#0B56A4] rounded-lg flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
                      >
                        <Pencil size={14} />
                      </button>
                      {confirmDeleteId === app.id ? (
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              deleteApplication(app.id);
                              setConfirmDeleteId(null);
                            }}
                            className={`h-8 px-2.5 text-[11px] font-semibold text-white bg-red-600 rounded-lg cursor-pointer ${FOCUS_RING}`}
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className={`h-8 px-2 text-[11px] font-semibold text-[#64748B] rounded-lg cursor-pointer ${FOCUS_RING}`}
                          >
                            Non
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(app.id)}
                          aria-label={`Supprimer ${app.company}`}
                          className={`w-9 h-9 text-[#64748B] hover:text-red-600 rounded-lg flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      aria-label={`Statut pour ${app.company}`}
                      value={app.status}
                      onChange={(e) =>
                        updateApplicationStatus(
                          app.id,
                          e.target.value as JobApplicationStatus
                        )
                      }
                      className={`h-9 px-2.5 text-xs font-semibold rounded-lg border cursor-pointer ${stMeta.style} ${FOCUS_RING}`}
                    >
                      {(Object.keys(STATUS_META) as JobApplicationStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {STATUS_META[st].label}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          openCoverLetterForCv(app.cvId || activeCv?.id || '', {
                            company: app.company,
                            role: app.role,
                            location: app.location,
                          })
                        }
                        className={`h-9 px-3 text-xs font-semibold text-[#050A38] bg-[#F4F8FF] border border-[#E1EAF8] rounded-lg inline-flex items-center gap-1 cursor-pointer ${FOCUS_RING}`}
                      >
                        <Mail size={13} className="text-[#0B56A4]" />
                        <span>Lettre</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openAtsForApplication(app)}
                        className={`h-9 px-3 text-xs font-semibold text-[#0B56A4] bg-[#E7F0FF] rounded-lg inline-flex items-center gap-1 cursor-pointer ${FOCUS_RING}`}
                      >
                        <Target size={13} />
                        <span>ATS</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
