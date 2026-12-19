import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  FileText,
  FileUp,
  LayoutTemplate,
  Mail,
  MessageSquare,
  Plus,
  Target,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { LETTER_LAYOUT_CONFIGS, getLetterLayoutConfig } from '../../data/letterheads';
import { CVDocument, JobApplicationStatus } from '../../types/wemantche';
import { computeLetterMetrics } from '../../utils/coverLetterHelpers';
import { paginateCoverLetter } from '../../utils/coverLetterPagination';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40 focus-visible:ring-offset-1';

function getCompletenessDetails(doc: CVDocument) {
  const checks = [
    Boolean(doc.personal.fullName.trim()),
    Boolean(doc.personal.title.trim()),
    Boolean(doc.personal.email.trim()),
    Boolean(doc.personal.phone.trim() || doc.personal.location.trim()),
    doc.personal.summary.trim().length >= 30,
    doc.experiences.length >= 1,
    doc.education.length >= 1,
    doc.skills.length >= 3,
    doc.languages.length >= 1,
  ];
  const passed = checks.filter(Boolean).length;
  const pct = Math.round((passed / checks.length) * 100);
  return {
    pct,
    passed,
    total: checks.length,
  };
}

function countFilledRubrics(doc: CVDocument): number {
  let count = 0;
  if (doc.personal.fullName.trim() || doc.personal.summary.trim()) count += 1;
  if (doc.experiences.length > 0) count += 1;
  if (doc.education.length > 0) count += 1;
  if (doc.skills.length > 0) count += 1;
  if (doc.languages.length > 0) count += 1;
  if (doc.certifications.length > 0) count += 1;
  if (doc.projects.length > 0) count += 1;
  if (doc.internships.length > 0) count += 1;
  if (doc.volunteering.length > 0) count += 1;
  if (doc.publications.length > 0) count += 1;
  if (doc.achievements.length > 0) count += 1;
  if (doc.interests.length > 0) count += 1;
  if (doc.references.trim()) count += 1;
  return count;
}

const STATUS_LABELS: Record<JobApplicationStatus, { label: string; dot: string }> = {
  todo: { label: 'À postuler', dot: 'text-[#64748B]' },
  applied: { label: 'Envoyée', dot: 'text-[#0057B8]' },
  interview: { label: 'Entretien', dot: 'text-amber-700' },
  offer: { label: 'Offre reçue', dot: 'text-emerald-700' },
  rejected: { label: 'Refusée', dot: 'text-red-700' },
};

export function DashboardOverviewTab({
  searchQuery = '',
}: {
  searchQuery?: string;
}) {
  const {
    cvList,
    activeCv,
    selectCv,
    createNewCv,
    coverLetters,
    selectLetter,
    createNewLetter,
    openCoverLetterForCv,
    applications,
    creditsBalance,
    openDashboardTab,
    openStudioTab,
    openImportModal,
    setRoute,
  } = useWemantche();

  const [activityTab, setActivityTab] = useState<'cvs' | 'letters' | 'apps'>('cvs');
  const [breakdownMode, setBreakdownMode] = useState<'cv' | 'apps'>('cv');

  const q = searchQuery.trim().toLowerCase();

  const filteredCvs = useMemo(
    () =>
      !q
        ? cvList
        : cvList.filter((doc) =>
            `${doc.docTitle} ${doc.personal.fullName} ${doc.personal.title}`
              .toLowerCase()
              .includes(q)
          ),
    [cvList, q]
  );

  const filteredLetters = useMemo(
    () =>
      !q
        ? coverLetters
        : coverLetters.filter((l) =>
            `${l.docTitle} ${l.recipient.company} ${l.meta.objectLine}`
              .toLowerCase()
              .includes(q)
          ),
    [coverLetters, q]
  );

  const filteredApps = useMemo(
    () =>
      !q
        ? applications
        : applications.filter((a) =>
            `${a.company} ${a.role} ${a.location || ''}`.toLowerCase().includes(q)
          ),
    [applications, q]
  );

  const activeDetails = useMemo(() => getCompletenessDetails(activeCv), [activeCv]);
  const activeRubricsCount = useMemo(() => countFilledRubrics(activeCv), [activeCv]);
  const readyCvCount = useMemo(
    () => cvList.filter((doc) => getCompletenessDetails(doc).pct === 100).length,
    [cvList]
  );
  const interviewApps = useMemo(
    () => applications.filter((a) => a.status === 'interview'),
    [applications]
  );
  const offerApps = useMemo(
    () => applications.filter((a) => a.status === 'offer'),
    [applications]
  );

  const breakdownRows = useMemo(() => {
    if (breakdownMode === 'cv') {
      const profileChecks = [
        activeCv.personal.fullName.trim(),
        activeCv.personal.title.trim(),
        activeCv.personal.email.trim(),
        activeCv.personal.summary.trim().length >= 30,
      ].filter(Boolean).length;

      return [
        { label: 'Profil & contact', value: `${profileChecks}/4`, pct: Math.round((profileChecks / 4) * 100) },
        { label: 'Expériences', value: `${activeCv.experiences.length}`, pct: Math.min(100, activeCv.experiences.length * 50) },
        { label: 'Formations', value: `${activeCv.education.length}`, pct: Math.min(100, activeCv.education.length * 50) },
        { label: 'Compétences', value: `${activeCv.skills.length}`, pct: Math.min(100, Math.round((activeCv.skills.length / 6) * 100)) },
        { label: 'Langues', value: `${activeCv.languages.length}`, pct: Math.min(100, Math.round((activeCv.languages.length / 3) * 100)) },
        { label: 'Projets', value: `${activeCv.projects.length}`, pct: Math.min(100, activeCv.projects.length * 50) },
        { label: 'Certifications', value: `${activeCv.certifications.length}`, pct: Math.min(100, activeCv.certifications.length * 50) },
      ];
    }

    const total = Math.max(1, applications.length);
    return (['todo', 'applied', 'interview', 'offer', 'rejected'] as JobApplicationStatus[]).map(
      (status) => {
        const count = applications.filter((a) => a.status === status).length;
        return {
          label: STATUS_LABELS[status].label,
          value: `${count}`,
          pct: applications.length === 0 ? 0 : Math.round((count / total) * 100),
        };
      }
    );
  }, [breakdownMode, activeCv, applications]);

  return (
    <div className="space-y-6">
      {/* Row 1: 4 Calm Flat KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => openDashboardTab('documents')}
          className={`bg-white border border-[#DCE7F0] hover:border-[#0057B8]/50 rounded-xl p-4 sm:p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${FOCUS_RING}`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#5B7083]">
            <span>CV A4 créés</span>
            <ArrowUpRight size={14} className="text-[#94A3B8] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0B1F33] leading-none">
            {cvList.length}
          </div>
          <div className="text-[11px] sm:text-xs text-[#64748B] tabular-nums">
            {readyCvCount} {readyCvCount > 1 ? 'prêts' : 'prêt'} · {coverLetters.length}{' '}
            {coverLetters.length > 1 ? 'lettres' : 'lettre'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => openStudioTab('editor')}
          className={`bg-white border border-[#DCE7F0] hover:border-[#0057B8]/50 rounded-xl p-4 sm:p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${FOCUS_RING}`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#5B7083]">
            <span>CV actif complété</span>
            <ArrowUpRight size={14} className="text-[#94A3B8] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0B1F33] leading-none">
            {activeDetails.pct}%
          </div>
          <div className="space-y-1.5">
            <div className="w-full h-1.5 bg-[#EAF2F8] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0057B8] rounded-full transition-all duration-200"
                style={{ width: `${activeDetails.pct}%` }}
              />
            </div>
            <div className="text-[11px] sm:text-xs text-[#64748B] tabular-nums">
              {activeRubricsCount}/13 rubriques
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => openDashboardTab('applications')}
          className={`bg-white border border-[#DCE7F0] hover:border-[#0057B8]/50 rounded-xl p-4 sm:p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${FOCUS_RING}`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#5B7083]">
            <span>Candidatures</span>
            <ArrowUpRight size={14} className="text-[#94A3B8] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0B1F33] leading-none">
            {applications.length}
          </div>
          <div className="text-[11px] sm:text-xs text-[#64748B] tabular-nums">
            {interviewApps.length} {interviewApps.length > 1 ? 'entretiens' : 'entretien'} ·{' '}
            {offerApps.length} {offerApps.length > 1 ? 'offres' : 'offre'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => openDashboardTab('credits')}
          className={`bg-white border border-[#DCE7F0] hover:border-[#0057B8]/50 rounded-xl p-4 sm:p-5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${FOCUS_RING}`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#5B7083]">
            <span>Crédits IA</span>
            <ArrowUpRight size={14} className="text-[#94A3B8] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0B1F33] leading-none">
            {creditsBalance}
          </div>
          <div className="text-xs text-[#64748B] truncate">
            1 crédit = 10 FCFA
          </div>
        </button>
      </div>

      {/* Row 2: Balanced 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Unified Recent Activity Switcher (CVs / Letters / Applications) */}
        <section className="lg:col-span-7 bg-white rounded-xl border border-[#DCE7F0] overflow-hidden">
          <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Éléments récents"
              className="flex items-center gap-1 p-1 bg-[#F4F8FC] rounded-lg"
            >
              {(
                [
                  { id: 'cvs', label: `CV (${filteredCvs.length})` },
                  { id: 'letters', label: `Lettres (${filteredLetters.length})` },
                  { id: 'apps', label: `Candidatures (${filteredApps.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activityTab === tab.id}
                  onClick={() => setActivityTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${FOCUS_RING} ${
                    activityTab === tab.id
                      ? 'bg-white text-[#0B1F33] shadow-xs'
                      : 'text-[#5B7083] hover:text-[#0B1F33]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (activityTab === 'cvs') createNewCv(activeCv.templateId);
                else if (activityTab === 'letters') createNewLetter({ cvId: activeCv.id });
                else openDashboardTab('applications');
              }}
              className={`h-8 px-3 rounded-lg text-xs font-semibold text-[#0057B8] hover:bg-[#EAF2F8] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
            >
              <Plus size={13} />
              <span>
                {activityTab === 'cvs'
                  ? 'Nouveau CV'
                  : activityTab === 'letters'
                    ? 'Nouvelle lettre'
                    : 'Gérer'}
              </span>
            </button>
          </div>

          {/* List Body */}
          <div className="divide-y divide-[#F1F5F9]">
            {activityTab === 'cvs' &&
              (filteredCvs.length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-[#64748B]">
                  Aucun CV trouvé. Créez-en un ou importez votre PDF/Word.
                </div>
              ) : (
                filteredCvs.slice(0, 6).map((doc) => {
                  const tpl =
                    CV_TEMPLATES.find((t) => t.id === doc.templateId) || DEFAULT_CV_TEMPLATE;
                  const pct = getCompletenessDetails(doc).pct;
                  const rubrics = countFilledRubrics(doc);
                  const isActive = doc.id === activeCv.id;

                  return (
                    <div
                      key={doc.id}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => selectCv(doc.id)}
                        className={`flex items-center gap-3 min-w-0 flex-1 text-left rounded-lg cursor-pointer ${FOCUS_RING}`}
                      >
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: doc.accentOverride || tpl.color.hex }}
                        >
                          <FileText size={14} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#0B1F33] truncate">
                            {doc.docTitle || doc.personal.fullName}
                            {isActive && (
                              <span className="ml-2 text-[11px] font-medium text-[#0057B8]">
                                Actif
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#64748B] truncate font-mono tabular-nums">
                            {tpl.name} · {rubrics}/13 · {pct}%
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openCoverLetterForCv(doc.id)}
                          className={`hidden sm:inline-flex h-8 px-2.5 rounded-lg text-xs font-medium text-[#475569] hover:text-[#0057B8] hover:bg-[#EAF2F8] items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          <Mail size={13} />
                          <span>Lettre</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectCv(doc.id)}
                          className={`h-8 px-2.5 rounded-lg text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] inline-flex items-center cursor-pointer transition-colors ${FOCUS_RING}`}
                        >
                          Ouvrir
                        </button>
                      </div>
                    </div>
                  );
                })
              ))}

            {activityTab === 'letters' &&
              (filteredLetters.length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-[#64748B]">
                  Aucune lettre enregistrée pour cette recherche.
                </div>
              ) : (
                filteredLetters.slice(0, 6).map((letter) => {
                  const stats = computeLetterMetrics(letter);
                  const layout = getLetterLayoutConfig(letter.layoutStyle);
                  const pages = paginateCoverLetter(letter).length;

                  return (
                    <div
                      key={letter.id}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => selectLetter(letter.id)}
                        className={`flex items-center gap-3 min-w-0 flex-1 text-left rounded-lg cursor-pointer ${FOCUS_RING}`}
                      >
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: letter.accentOverride || layout.defaultPrimary }}
                        >
                          <Mail size={14} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#0B1F33] truncate">
                            {letter.docTitle}
                          </div>
                          <div className="text-xs text-[#64748B] truncate font-mono tabular-nums">
                            {layout.shortLabel} · {stats.wordCount} mots · {pages} {pages > 1 ? 'pages' : 'page'}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectLetter(letter.id)}
                        className={`h-8 px-2.5 rounded-lg text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] inline-flex items-center cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
                      >
                        Éditer
                      </button>
                    </div>
                  );
                })
              ))}

            {activityTab === 'apps' &&
              (filteredApps.length === 0 ? (
                <div className="px-5 py-10 text-center space-y-2">
                  <Briefcase size={20} className="mx-auto text-[#94A3B8]" />
                  <p className="text-xs text-[#64748B]">
                    Aucune candidature enregistrée pour le moment.
                  </p>
                </div>
              ) : (
                filteredApps.slice(0, 6).map((app) => {
                  const st = STATUS_LABELS[app.status];
                  return (
                    <div
                      key={app.id}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => openDashboardTab('applications')}
                        className={`min-w-0 flex-1 text-left rounded-lg cursor-pointer ${FOCUS_RING}`}
                      >
                        <div className="text-[13px] font-semibold text-[#0B1F33] truncate">
                          {app.role}
                        </div>
                        <div className="text-xs text-[#64748B] truncate">
                          {app.company} ·{' '}
                          <span className="font-mono tabular-nums">{app.appliedAt}</span>
                          {' · '}
                          <span className={`font-medium ${st.dot}`}>{st.label}</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          openCoverLetterForCv(app.cvId || activeCv.id, {
                            company: app.company,
                            role: app.role,
                            location: app.location,
                          })
                        }
                        className={`h-8 px-2.5 rounded-lg text-xs font-medium text-[#475569] hover:text-[#0057B8] hover:bg-[#EAF2F8] inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
                      >
                        <Mail size={13} />
                        <span>Lettre</span>
                      </button>
                    </div>
                  );
                })
              ))}
          </div>

          <div className="px-4 sm:px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between">
            <span className="text-xs text-[#64748B]">
              {activityTab === 'apps'
                ? `${applications.length} candidature(s) suivies`
                : `${cvList.length} CV · ${coverLetters.length} lettre(s)`}
            </span>
            <button
              type="button"
              onClick={() =>
                openDashboardTab(activityTab === 'apps' ? 'applications' : 'documents')
              }
              className={`text-xs font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer rounded ${FOCUS_RING}`}
            >
              <span>Tout voir</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </section>

        {/* Right: Accurate Breakdown + Direct Shortcuts */}
        <div className="lg:col-span-5 space-y-5">
          {/* Proportional Section Breakdown */}
          <section className="bg-white rounded-xl border border-[#DCE7F0] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0B1F33]">
                {breakdownMode === 'cv' ? 'Progression du CV actif' : 'Répartition des offres'}
              </h2>
              <div className="flex items-center gap-1 p-0.5 bg-[#F4F8FC] rounded-lg">
                <button
                  type="button"
                  onClick={() => setBreakdownMode('cv')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${FOCUS_RING} ${
                    breakdownMode === 'cv'
                      ? 'bg-white text-[#0B1F33] shadow-xs'
                      : 'text-[#64748B] hover:text-[#0B1F33]'
                  }`}
                >
                  CV
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownMode('apps')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${FOCUS_RING} ${
                    breakdownMode === 'apps'
                      ? 'bg-white text-[#0B1F33] shadow-xs'
                      : 'text-[#64748B] hover:text-[#0B1F33]'
                  }`}
                >
                  Offres
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {breakdownRows.map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#475569]">{row.label}</span>
                    <span className="font-mono tabular-nums font-medium text-[#0B1F33]">
                      {row.value}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#EAF2F8] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0057B8] rounded-full transition-all duration-200"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                breakdownMode === 'cv'
                  ? openStudioTab('editor')
                  : openDashboardTab('applications')
              }
              className={`w-full h-9 rounded-lg border border-[#DCE7F0] hover:bg-[#F4F8FC] text-xs font-semibold text-[#0B1F33] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span>
                {breakdownMode === 'cv' ? 'Compléter le CV actif' : 'Ouvrir le suivi'}
              </span>
              <ArrowRight size={13} className="text-[#0057B8]" />
            </button>
          </section>

          {/* Quiet Direct Actions Grid */}
          <section className="bg-white rounded-xl border border-[#DCE7F0] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0B1F33]">Accès rapides</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={openImportModal}
                className={`h-10 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#EAF2F8] border border-[#E2E8F0] text-left text-xs font-semibold text-[#0B1F33] flex items-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <FileUp size={15} className="text-[#0057B8] shrink-0" />
                <span className="truncate">Importer PDF / Word</span>
              </button>

              <button
                type="button"
                onClick={() => openCoverLetterForCv(activeCv.id)}
                className={`h-10 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#EAF2F8] border border-[#E2E8F0] text-left text-xs font-semibold text-[#0B1F33] flex items-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Mail size={15} className="text-[#0057B8] shrink-0" />
                <span className="truncate">Lettre ({LETTER_LAYOUT_CONFIGS.length} modèles)</span>
              </button>

              <button
                type="button"
                onClick={() => openDashboardTab('ats')}
                className={`h-10 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#EAF2F8] border border-[#E2E8F0] text-left text-xs font-semibold text-[#0B1F33] flex items-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Target size={15} className="text-[#0057B8] shrink-0" />
                <span className="truncate">ATS CV + Lettre</span>
              </button>

              <button
                type="button"
                onClick={() => openStudioTab('interview')}
                className={`h-10 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#EAF2F8] border border-[#E2E8F0] text-left text-xs font-semibold text-[#0B1F33] flex items-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <MessageSquare size={15} className="text-[#0057B8] shrink-0" />
                <span className="truncate">Préparer entretien</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setRoute('templates');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`w-full h-9 px-3 rounded-lg text-xs font-medium text-[#5B7083] hover:text-[#0057B8] hover:bg-[#F4F8FC] flex items-center justify-between cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span className="inline-flex items-center gap-2">
                <LayoutTemplate size={14} />
                <span>Explorer les 20 modèles de CV A4</span>
              </span>
              <ArrowRight size={13} />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
