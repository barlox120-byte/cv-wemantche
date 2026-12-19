import React, { useMemo, useState } from 'react';
import { Briefcase, Mail, Plus, Search, Target, Trash2, X } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { JobApplicationStatus } from '../../types/wemantche';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40 focus-visible:ring-offset-1';

const STATUS_META: Record<
  JobApplicationStatus,
  { label: string; style: string }
> = {
  todo: {
    label: 'À postuler',
    style: 'bg-[#F8FAFC] text-[#475569] border-[#CBD5E1]',
  },
  applied: {
    label: 'Envoyée',
    style: 'bg-[#EAF2F8] text-[#0057B8] border-[#99C6FA]',
  },
  interview: {
    label: 'Entretien',
    style: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  offer: {
    label: 'Offre reçue',
    style: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  rejected: {
    label: 'Refusée',
    style: 'bg-red-50 text-red-700 border-red-200',
  },
};

export function DashboardApplicationsTab({
  searchQuery = '',
}: {
  searchQuery?: string;
}) {
  const {
    applications,
    addApplication,
    updateApplicationStatus,
    deleteApplication,
    cvList,
    activeCv,
    openDashboardTab,
    openCoverLetterForCv,
  } = useWemantche();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | JobApplicationStatus>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  const [cvId, setCvId] = useState(activeCv.id);
  const [status, setStatus] = useState<JobApplicationStatus>('applied');
  const [notes, setNotes] = useState('');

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

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    addApplication({
      company: company.trim(),
      role: role.trim(),
      location: location.trim(),
      cvId: cvId || activeCv.id,
      status,
      appliedAt: new Date().toISOString().slice(0, 10),
      notes: notes.trim(),
    });
    setCompany('');
    setRole('');
    setLocation('');
    setNotes('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Single Clean Pipeline Segmented Bar + Add Button */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrer les candidatures par statut"
          className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#DCE7F0] rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === 'all'}
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
              statusFilter === 'all'
                ? 'bg-[#EAF2F8] text-[#0057B8]'
                : 'text-[#5B7083] hover:text-[#0B1F33]'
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
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                  statusFilter === st
                    ? 'bg-[#EAF2F8] text-[#0057B8]'
                    : 'text-[#5B7083] hover:text-[#0B1F33]'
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
              className={`w-full h-9 pl-8.5 pr-3 text-xs sm:text-[13px] bg-white border border-[#DCE7F0] rounded-lg text-[#0B1F33] focus:border-[#0057B8] ${FOCUS_RING}`}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className={`h-9 px-3.5 bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            {showAddForm ? <X size={14} /> : <Plus size={14} />}
            <span>{showAddForm ? 'Fermer' : 'Ajouter'}</span>
          </button>
        </div>
      </div>

      {/* Expandable Accessible Form */}
      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-4"
        >
          <div className="text-sm font-semibold text-[#0B1F33]">
            Nouvelle candidature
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
                className={`w-full h-9 px-3 text-xs sm:text-[13px] bg-white border border-[#DCE7F0] rounded-lg focus:border-[#0057B8] ${FOCUS_RING}`}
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
                className={`w-full h-9 px-3 text-xs sm:text-[13px] bg-white border border-[#DCE7F0] rounded-lg focus:border-[#0057B8] ${FOCUS_RING}`}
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
                className={`w-full h-9 px-3 text-xs sm:text-[13px] bg-white border border-[#DCE7F0] rounded-lg focus:border-[#0057B8] ${FOCUS_RING}`}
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
                className={`w-full h-9 px-2.5 text-xs sm:text-[13px] bg-white border border-[#DCE7F0] rounded-lg cursor-pointer ${FOCUS_RING}`}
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
                className={`w-full h-9 px-2.5 text-xs sm:text-[13px] bg-white border border-[#DCE7F0] rounded-lg cursor-pointer ${FOCUS_RING}`}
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
                className={`w-full h-9 px-3 text-xs sm:text-[13px] bg-white border border-[#DCE7F0] rounded-lg focus:border-[#0057B8] ${FOCUS_RING}`}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className={`h-9 px-3.5 rounded-lg border border-[#DCE7F0] text-xs font-semibold text-[#475569] hover:bg-[#F4F8FC] cursor-pointer ${FOCUS_RING}`}
            >
              Annuler
            </button>
            <button
              type="submit"
              className={`h-9 px-4 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              Enregistrer
            </button>
          </div>
        </form>
      )}

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-[#DCE7F0] text-center space-y-3">
          <Briefcase size={22} className="mx-auto text-[#94A3B8]" />
          <p className="text-sm font-medium text-[#0B1F33]">
            Aucune candidature trouvée.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setStatusFilter('all');
              setShowAddForm(true);
            }}
            className={`h-9 px-4 text-xs font-semibold text-white bg-[#0057B8] hover:bg-[#063B73] rounded-lg cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            Ajouter une candidature
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#DCE7F0] overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-2.5 px-4">Poste &amp; entreprise</th>
                  <th className="py-2.5 px-4">CV utilisé</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Statut</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-xs">
                {filtered.map((app) => {
                  const linkedCv =
                    cvList.find((c) => c.id === app.cvId)?.docTitle || 'CV Principal';
                  const stMeta = STATUS_META[app.status];
                  return (
                    <tr key={app.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-4 align-middle">
                        <div className="font-semibold text-[#0B1F33] text-[13px]">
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
                      <td className="py-3 px-4 align-middle text-[#334155]">
                        {linkedCv}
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
                            onClick={() =>
                              openCoverLetterForCv(app.cvId || activeCv.id, {
                                company: app.company,
                                role: app.role,
                                location: app.location,
                              })
                            }
                            title="Créer une lettre ciblée"
                            className={`h-8 px-2.5 text-[11px] font-semibold text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            <Mail size={12} className="text-[#0057B8]" />
                            <span>Lettre</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDashboardTab('ats')}
                            title="Tester l'offre dans l'Analyseur ATS"
                            className={`h-8 px-2.5 text-[11px] font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#0057B8] hover:text-white rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            <Target size={12} />
                            <span>ATS</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteApplication(app.id)}
                            aria-label={`Supprimer ${app.company}`}
                            className={`w-8 h-8 text-[#64748B] hover:text-red-600 hover:bg-red-50 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            <Trash2 size={14} />
                          </button>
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
              const linkedCv =
                cvList.find((c) => c.id === app.cvId)?.docTitle || 'CV Principal';
              const stMeta = STATUS_META[app.status];
              return (
                <div key={app.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0B1F33] truncate">
                        {app.role}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {app.company}
                        {app.location ? ` · ${app.location}` : ''} ·{' '}
                        <span className="font-mono tabular-nums">{app.appliedAt}</span>
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        CV : {linkedCv}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteApplication(app.id)}
                      aria-label={`Supprimer ${app.company}`}
                      className={`w-9 h-9 text-[#64748B] hover:text-red-600 rounded-lg flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
                    >
                      <Trash2 size={15} />
                    </button>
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
                          openCoverLetterForCv(app.cvId || activeCv.id, {
                            company: app.company,
                            role: app.role,
                            location: app.location,
                          })
                        }
                        className={`h-9 px-3 text-xs font-semibold text-[#0B1F33] bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1 cursor-pointer ${FOCUS_RING}`}
                      >
                        <Mail size={13} className="text-[#0057B8]" />
                        <span>Lettre</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openDashboardTab('ats')}
                        className={`h-9 px-3 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] rounded-lg inline-flex items-center gap-1 cursor-pointer ${FOCUS_RING}`}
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
