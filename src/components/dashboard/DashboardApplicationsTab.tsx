import React, { useMemo, useState } from 'react';
import { Briefcase, Plus, Search, Target, Trash2 } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { JobApplicationStatus } from '../../types/wemantche';

const STATUS_META: Record<
  JobApplicationStatus,
  { label: string; style: string }
> = {
  todo: {
    label: 'À postuler',
    style: 'bg-[#F4F8FC] text-[#5B7083] border-[#DCE7F0]',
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
    openStudioTab,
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
    <div className="space-y-6">
      {/* Pipeline Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(['todo', 'applied', 'interview', 'offer'] as JobApplicationStatus[]).map(
          (st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === st ? 'all' : st))}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#EAF3EE] border-[#155C3D]'
                  : 'bg-white border-[#E6EAE8] hover:border-[#155C3D]/40'
              }`}
            >
              <div className="text-xs font-medium text-[#6B7571]">
                {STATUS_META[st].label}
              </div>
              <div className="mt-1 text-xl font-extrabold text-[#111827] font-mono tabular-nums">
                {counts[st]}
              </div>
            </button>
          )
        )}
      </div>

      {/* Toolbar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E6EAE8] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7571]"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher par entreprise, poste ou note…"
              aria-label="Rechercher une candidature"
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-[#F7F8F7] border border-[#E4E8E6] rounded-full focus:outline-none focus:border-[#155C3D]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrer par statut"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | JobApplicationStatus)
              }
              className="px-3 py-2 text-xs font-medium text-[#111827] bg-[#F7F8F7] border border-[#E4E8E6] rounded-full cursor-pointer"
            >
              <option value="all">Tous statuts ({applications.length})</option>
              {(Object.keys(STATUS_META) as JobApplicationStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_META[st].label} ({counts[st]})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-4 py-2 bg-gradient-to-r from-[#11452F] to-[#1C744D] hover:from-[#0D3524] hover:to-[#155C3D] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus size={14} />
              <span>{showAddForm ? 'Fermer' : 'Ajouter une candidature'}</span>
            </button>
          </div>
        </div>

        {/* Add Form */}
        {showAddForm && (
          <form
            onSubmit={handleAdd}
            className="pt-4 border-t border-[#DCE7F0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Entreprise *"
              className="px-3 py-2 text-xs bg-white border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
            />
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Intitulé du poste *"
              className="px-3 py-2 text-xs bg-white border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ville / Télétravail"
              className="px-3 py-2 text-xs bg-white border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
            />
            <div className="flex gap-2">
              <select
                value={cvId}
                onChange={(e) => setCvId(e.target.value)}
                aria-label="CV utilisé"
                className="flex-1 px-2.5 py-2 text-xs bg-white border border-[#DCE7F0] rounded-xl"
              >
                {cvList.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.docTitle || doc.personal.fullName}
                  </option>
                ))}
              </select>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as JobApplicationStatus)}
                aria-label="Statut initial"
                className="px-2.5 py-2 text-xs bg-white border border-[#DCE7F0] rounded-xl"
              >
                {(Object.keys(STATUS_META) as JobApplicationStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes, contacts ou prochaine étape…"
              className="sm:col-span-2 lg:col-span-3 px-3 py-2 text-xs bg-white border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8]"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#063B73] hover:bg-[#0057B8] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
            >
              Enregistrer
            </button>
          </form>
        )}
      </div>

      {/* Applications Table */}
      {filtered.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-[#E6EAE8] text-center space-y-3">
          <Briefcase size={24} className="mx-auto text-[#8B9490]" />
          <p className="text-sm font-semibold text-[#111827]">
            Aucune candidature dans cette vue.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setStatusFilter('all');
              setShowAddForm(true);
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#155C3D] rounded-full cursor-pointer"
          >
            Ajouter une candidature
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E6EAE8] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E6EAE8] bg-[#F7F8F7] text-[11px] font-bold uppercase tracking-wider text-[#6B7571]">
                  <th className="py-3 px-4">Entreprise &amp; Poste</th>
                  <th className="py-3 px-4">CV utilisé</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EAE8] text-xs">
                {filtered.map((app) => {
                  const linkedCv =
                    cvList.find((c) => c.id === app.cvId)?.docTitle || 'CV Principal';
                  const stMeta = STATUS_META[app.status];
                  return (
                    <tr key={app.id} className="hover:bg-[#F7F8F7]/70 transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-bold text-[#111827]">{app.role}</div>
                        <div className="text-[#6B7571]">
                          {app.company}
                          {app.location ? ` · ${app.location}` : ''}
                        </div>
                        {app.notes && (
                          <p className="mt-1 text-[11px] text-[#6B7571] max-w-md">
                            {app.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-[#111827] font-medium">
                        {linkedCv}
                      </td>
                      <td className="py-3.5 px-4 align-top font-mono tabular-nums text-[#6B7571] whitespace-nowrap">
                        {app.appliedAt}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <select
                          aria-label={`Statut pour ${app.company}`}
                          value={app.status}
                          onChange={(e) =>
                            updateApplicationStatus(
                              app.id,
                              e.target.value as JobApplicationStatus
                            )
                          }
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border cursor-pointer ${stMeta.style}`}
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
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openStudioTab('ats')}
                            title="Tester l'offre dans Studio ATS"
                            className="px-2.5 py-1.5 text-[11px] font-semibold text-[#155C3D] bg-[#EAF3EE] hover:bg-[#155C3D] hover:text-white rounded-full inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Target size={12} />
                            <span>ATS</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteApplication(app.id)}
                            aria-label={`Supprimer ${app.company}`}
                            className="p-1.5 text-[#6B7571] hover:text-red-600 rounded-lg cursor-pointer"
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
        </div>
      )}
    </div>
  );
}
