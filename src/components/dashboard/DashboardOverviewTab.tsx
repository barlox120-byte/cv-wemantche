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
  Sparkles,
  Target,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { CVDocument, JobApplicationStatus } from '../../types/wemantche';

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
    remaining: checks.length - passed,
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

const STATUS_META: Record<
  JobApplicationStatus,
  { label: string; textColor: string; bgColor: string; avatarBg: string }
> = {
  todo: {
    label: 'À postuler',
    textColor: 'text-[#5B7083]',
    bgColor: 'bg-[#F4F8FC]',
    avatarBg: 'bg-[#EAF2F8] text-[#0B1F33]',
  },
  applied: {
    label: 'Envoyée',
    textColor: 'text-[#0057B8]',
    bgColor: 'bg-[#EAF2F8]',
    avatarBg: 'bg-[#DCE7F0] text-[#063B73]',
  },
  interview: {
    label: 'Entretien',
    textColor: 'text-amber-700',
    bgColor: 'bg-amber-50',
    avatarBg: 'bg-amber-100 text-amber-800',
  },
  offer: {
    label: 'Offre reçue',
    textColor: 'text-emerald-700',
    bgColor: 'bg-emerald-50',
    avatarBg: 'bg-emerald-100 text-emerald-800',
  },
  rejected: {
    label: 'Refusée',
    textColor: 'text-red-700',
    bgColor: 'bg-red-50',
    avatarBg: 'bg-red-100 text-red-700',
  },
};

function SemicircleProgressGauge({ pct }: { pct: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = 78;
  const cx = 110;
  const cy = 98;
  const arcLen = Math.PI * r;
  const completedLen = (clamped / 100) * arcLen;
  const tipLen = clamped > 12 ? Math.min(26, completedLen * 0.35) : 0;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[230px]">
        <svg viewBox="0 0 220 116" className="w-full h-auto overflow-visible">
          <defs>
            <pattern
              id="wm-hatch-arc"
              width="7"
              height="7"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="7"
                stroke="#CBD8E6"
                strokeWidth="3.2"
              />
            </pattern>
          </defs>

          {/* Background Striped Semicircle Track */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="url(#wm-hatch-arc)"
            strokeWidth="24"
            strokeLinecap="round"
          />

          {/* Primary Blue Completed Arc */}
          {clamped > 0 && (
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke="#0057B8"
              strokeWidth="24"
              strokeLinecap="round"
              strokeDasharray={`${completedLen} ${arcLen}`}
            />
          )}

          {/* Cyan/Navy Highlight Tip */}
          {tipLen > 0 && (
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke="#063B73"
              strokeWidth="24"
              strokeLinecap="round"
              strokeDasharray={`${tipLen} ${arcLen}`}
              strokeDashoffset={-(completedLen - tipLen)}
            />
          )}
        </svg>

        <div className="absolute inset-x-0 bottom-1 text-center">
          <div className="text-3xl font-extrabold text-[#0B1F33] font-mono tabular-nums leading-none">
            {clamped}%
          </div>
          <div className="text-[11px] font-medium text-[#5B7083] mt-1">
            CV actif complété
          </div>
        </div>
      </div>

      {/* Bottom Legend */}
      <div className="mt-4 flex items-center justify-center gap-4 text-[11px] font-medium text-[#5B7083]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0057B8]" />
          <span>Complété</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#063B73]" />
          <span>Prêt ATS</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-full border border-[#CBD8E6]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #CBD8E6 0, #CBD8E6 1.5px, transparent 1.5px, transparent 4px)',
            }}
          />
          <span>Restant</span>
        </span>
      </div>
    </div>
  );
}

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
    openCoverLetterForCv,
    applications,
    creditsBalance,
    openDashboardTab,
    openStudioTab,
    openImportModal,
    setRoute,
  } = useWemantche();

  const [chartMode, setChartMode] = useState<'cv' | 'apps'>('cv');
  const [selectedBarIdx, setSelectedBarIdx] = useState<number>(2);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCvs = useMemo(() => {
    if (!normalizedQuery) return cvList;
    return cvList.filter((doc) => {
      const hay = `${doc.docTitle} ${doc.personal.fullName} ${doc.personal.title}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [cvList, normalizedQuery]);

  const filteredApps = useMemo(() => {
    if (!normalizedQuery) return applications;
    return applications.filter((a) =>
      `${a.company} ${a.role} ${a.location || ''}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [applications, normalizedQuery]);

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
  const nextInterview = interviewApps[0] || applications[0];

  const chartBars = useMemo(() => {
    if (chartMode === 'cv') {
      const profileChecks = [
        activeCv.personal.fullName.trim(),
        activeCv.personal.title.trim(),
        activeCv.personal.email.trim(),
        activeCv.personal.summary.trim().length >= 30,
      ].filter(Boolean).length;

      return [
        {
          label: 'Pro',
          pct: Math.round((profileChecks / 4) * 100),
          detail: `${profileChecks}/4 champs`,
        },
        {
          label: 'Exp',
          pct: Math.min(100, activeCv.experiences.length * 45),
          detail: `${activeCv.experiences.length} poste(s)`,
        },
        {
          label: 'For',
          pct: Math.min(100, activeCv.education.length * 45),
          detail: `${activeCv.education.length} diplôme(s)`,
        },
        {
          label: 'Com',
          pct: Math.min(100, Math.round((activeCv.skills.length / 6) * 100)),
          detail: `${activeCv.skills.length} compétence(s)`,
        },
        {
          label: 'Lan',
          pct: Math.min(100, Math.round((activeCv.languages.length / 3) * 100)),
          detail: `${activeCv.languages.length} langue(s)`,
        },
        {
          label: 'Prj',
          pct: Math.min(100, activeCv.projects.length * 45),
          detail: `${activeCv.projects.length} projet(s)`,
        },
        {
          label: 'Crt',
          pct: Math.min(100, activeCv.certifications.length * 45),
          detail: `${activeCv.certifications.length} certif.`,
        },
      ];
    }

    const counts = {
      todo: applications.filter((a) => a.status === 'todo').length,
      applied: applications.filter((a) => a.status === 'applied').length,
      interview: applications.filter((a) => a.status === 'interview').length,
      offer: applications.filter((a) => a.status === 'offer').length,
      rejected: applications.filter((a) => a.status === 'rejected').length,
    };
    const maxVal = Math.max(
      1,
      counts.todo,
      counts.applied,
      counts.interview,
      counts.offer,
      counts.rejected,
      cvList.length
    );

    return [
      { label: 'À f.', pct: Math.round((counts.todo / maxVal) * 100), detail: `${counts.todo}` },
      { label: 'Env.', pct: Math.round((counts.applied / maxVal) * 100), detail: `${counts.applied}` },
      { label: 'Ent.', pct: Math.round((counts.interview / maxVal) * 100), detail: `${counts.interview}` },
      { label: 'Off.', pct: Math.round((counts.offer / maxVal) * 100), detail: `${counts.offer}` },
      { label: 'Ref.', pct: Math.round((counts.rejected / maxVal) * 100), detail: `${counts.rejected}` },
      { label: 'Tot.', pct: Math.min(100, applications.length * 20), detail: `${applications.length}` },
      { label: 'CV', pct: Math.round((cvList.length / maxVal) * 100), detail: `${cvList.length}` },
    ];
  }, [chartMode, activeCv, applications, cvList.length]);

  const safeSelectedBar = Math.min(selectedBarIdx, chartBars.length - 1);

  return (
    <div className="space-y-4">
      {/* Row 1: 4 Equal KPI Cards aligned to Wemantche services */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: CV créés (Hero Wemantche Blue) */}
        <article className="rounded-2xl bg-gradient-to-br from-[#0057B8] to-[#063B73] text-white p-5 flex flex-col justify-between gap-4 shadow-[0_12px_28px_rgba(0,87,184,0.20)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-white/95">CV A4 créés</span>
            <button
              type="button"
              onClick={() => openDashboardTab('documents')}
              aria-label="Ouvrir mes CV"
              className="w-8 h-8 rounded-full bg-white text-[#0057B8] hover:scale-105 flex items-center justify-center transition-transform cursor-pointer shrink-0"
            >
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="text-4xl font-bold font-mono tabular-nums leading-none">
            {cvList.length}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-white/85">
            <span className="px-1.5 py-0.5 rounded bg-white/15 border border-white/25 font-mono text-[10px]">
              {readyCvCount} prêt(s)
            </span>
            <span className="truncate font-mono tabular-nums">
              {coverLetters.length} lettre(s) A4
            </span>
          </div>
        </article>

        {/* Card 2: Complétude CV actif */}
        <article className="rounded-2xl bg-white border border-[#DCE7F0] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#0B1F33]">Complétude CV actif</span>
            <button
              type="button"
              onClick={() => openStudioTab('editor')}
              aria-label="Éditer le CV actif"
              className="w-8 h-8 rounded-full border border-[#DCE7F0] text-[#0B1F33] hover:bg-[#EAF2F8] hover:text-[#0057B8] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="text-4xl font-bold font-mono tabular-nums text-[#0B1F33] leading-none">
            {activeDetails.pct}%
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#5B7083]">
            <span className="px-1.5 py-0.5 rounded bg-[#EAF2F8] text-[#0057B8] font-mono font-bold text-[10px] tabular-nums">
              {activeRubricsCount}/13
            </span>
            <span className="truncate">rubriques renseignées</span>
          </div>
        </article>

        {/* Card 3: Suivi Candidatures */}
        <article className="rounded-2xl bg-white border border-[#DCE7F0] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#0B1F33]">Candidatures</span>
            <button
              type="button"
              onClick={() => openDashboardTab('applications')}
              aria-label="Voir le suivi des candidatures"
              className="w-8 h-8 rounded-full border border-[#DCE7F0] text-[#0B1F33] hover:bg-[#EAF2F8] hover:text-[#0057B8] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="text-4xl font-bold font-mono tabular-nums text-[#0B1F33] leading-none">
            {applications.length}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#5B7083]">
            <span className="px-1.5 py-0.5 rounded bg-[#EAF2F8] text-[#0057B8] font-mono font-bold text-[10px] tabular-nums">
              {interviewApps.length} entr. · {offerApps.length} offre(s)
            </span>
          </div>
        </article>

        {/* Card 4: Crédits IA */}
        <article className="rounded-2xl bg-white border border-[#DCE7F0] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#0B1F33]">Crédits IA</span>
            <button
              type="button"
              onClick={() => openDashboardTab('credits')}
              aria-label="Gérer mes crédits IA"
              className="w-8 h-8 rounded-full border border-[#DCE7F0] text-[#0B1F33] hover:bg-[#EAF2F8] hover:text-[#0057B8] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="text-4xl font-bold font-mono tabular-nums text-[#0B1F33] leading-none">
            {creditsBalance}
          </div>
          <div className="text-[11px] text-[#5B7083] truncate">
            Import, score ATS &amp; entretien IA
          </div>
        </article>
      </div>

      {/* Row 2: Analytics + AI Career Services + Recent CVs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Striped Capsule Bar Chart */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE7F0] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0B1F33]">
                {chartMode === 'cv' ? 'Analyse du CV actif' : 'Pipeline candidatures'}
              </h2>
              <p className="text-[11px] text-[#5B7083] mt-0.5">
                {chartMode === 'cv'
                  ? 'Remplissage des 7 rubriques principales'
                  : 'Répartition de vos candidatures'}
              </p>
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-full bg-[#F4F8FC] border border-[#DCE7F0]">
              <button
                type="button"
                onClick={() => {
                  setChartMode('cv');
                  setSelectedBarIdx(2);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                  chartMode === 'cv'
                    ? 'bg-white text-[#0057B8] shadow-xs'
                    : 'text-[#5B7083] hover:text-[#0B1F33]'
                }`}
              >
                CV
              </button>
              <button
                type="button"
                onClick={() => {
                  setChartMode('apps');
                  setSelectedBarIdx(1);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                  chartMode === 'apps'
                    ? 'bg-white text-[#0057B8] shadow-xs'
                    : 'text-[#5B7083] hover:text-[#0B1F33]'
                }`}
              >
                Offres
              </button>
            </div>
          </div>

          {/* 7 Capsule Bars */}
          <div className="mt-8 grid grid-cols-7 gap-2.5 items-end h-40">
            {chartBars.map((bar, idx) => {
              const isSelected = idx === safeSelectedBar;
              const isStrong = bar.pct >= 50;
              const heightPct = Math.max(36, bar.pct);

              const capsuleStyle: React.CSSProperties = isSelected
                ? {
                    height: `${heightPct}%`,
                    backgroundColor: '#00B8D9',
                  }
                : isStrong
                  ? {
                      height: `${heightPct}%`,
                      backgroundColor: idx % 2 === 1 ? '#0057B8' : '#063B73',
                    }
                  : {
                      height: `${heightPct}%`,
                      backgroundImage:
                        'repeating-linear-gradient(-45deg, #CBD8E6 0px, #CBD8E6 2px, transparent 2px, transparent 7px)',
                      border: '1px solid #DCE7F0',
                    };

              return (
                <button
                  key={bar.label}
                  type="button"
                  onClick={() => setSelectedBarIdx(idx)}
                  onMouseEnter={() => setSelectedBarIdx(idx)}
                  className="h-full flex flex-col items-center justify-end gap-2 group cursor-pointer relative focus:outline-none"
                >
                  {isSelected && (
                    <span className="absolute -top-6 px-2 py-0.5 rounded-full bg-white border border-[#DCE7F0] text-[10px] font-mono font-bold text-[#0057B8] shadow-xs whitespace-nowrap z-10 tabular-nums">
                      {bar.pct}%
                    </span>
                  )}
                  <div
                    className="w-full max-w-[34px] rounded-full transition-all duration-200 group-hover:scale-[1.03]"
                    style={capsuleStyle}
                  />
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected ? 'text-[#0057B8]' : 'text-[#5B7083]'
                    }`}
                  >
                    {bar.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Center: Analyseur ATS & Entretien IA */}
        <section className="lg:col-span-3 bg-white rounded-2xl border border-[#DCE7F0] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0057B8]">
              <Sparkles size={13} />
              <span>Assistants IA</span>
            </div>
            <div className="text-base font-bold text-[#0B1F33] leading-snug">
              {nextInterview
                ? `Entretien : ${nextInterview.company}`
                : 'Score ATS & Entretien'}
            </div>
            <p className="text-xs text-[#5B7083] leading-relaxed">
              {nextInterview
                ? `${nextInterview.role} · ${nextInterview.appliedAt}`
                : 'Mesurez votre adéquation avec une offre (0–100) et préparez 5 questions d’entretien.'}
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => openStudioTab('ats')}
              className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-[#0057B8] to-[#063B73] hover:from-[#063B73] hover:to-[#0057B8] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Target size={14} />
              <span>Lancer l&apos;analyse ATS</span>
            </button>

            <button
              type="button"
              onClick={() => openStudioTab('interview')}
              className="w-full py-2 px-4 rounded-full bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#063B73] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <MessageSquare size={14} />
              <span>Préparer un entretien</span>
            </button>
          </div>
        </section>

        {/* Right: Recent CVs List */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE7F0] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0B1F33]">Mes CV A4</h2>
            <button
              type="button"
              onClick={() => createNewCv(activeCv.templateId)}
              className="px-3 py-1 rounded-full border border-[#DCE7F0] hover:bg-[#EAF2F8] text-[11px] font-semibold text-[#0B1F33] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus size={12} />
              <span>Nouveau</span>
            </button>
          </div>

          {filteredCvs.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#5B7083]">
              Aucun CV ne correspond à votre recherche.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredCvs.slice(0, 5).map((doc) => {
                const tpl =
                  CV_TEMPLATES.find((t) => t.id === doc.templateId) || DEFAULT_CV_TEMPLATE;
                const rubricsCount = countFilledRubrics(doc);
                const isCurrent = doc.id === activeCv.id;

                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => selectCv(doc.id)}
                    className={`w-full flex items-center gap-3 p-1.5 -mx-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                      isCurrent ? 'bg-[#EAF2F8]/80' : 'hover:bg-[#F4F8FC]'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: doc.accentOverride || tpl.color.hex }}
                    >
                      <FileText size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#0B1F33] truncate">
                        {doc.docTitle || doc.personal.fullName}
                      </div>
                      <div className="text-[11px] text-[#5B7083] truncate font-mono tabular-nums">
                        {tpl.name} · {rubricsCount}/13 rubriques
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Row 3: Applications List + Semicircle Progress Gauge + Wemantche Services Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Recent Applications */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE7F0] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0B1F33]">Suivi candidatures</h2>
            <button
              type="button"
              onClick={() => openDashboardTab('applications')}
              className="px-3 py-1 rounded-full border border-[#DCE7F0] hover:bg-[#EAF2F8] text-[11px] font-semibold text-[#0B1F33] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus size={12} />
              <span>Ajouter</span>
            </button>
          </div>

          {filteredApps.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <Briefcase size={20} className="mx-auto text-[#5B7083]" />
              <p className="text-xs text-[#5B7083]">
                Aucune candidature enregistrée pour le moment.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredApps.slice(0, 4).map((app) => {
                const st = STATUS_META[app.status];
                const initial = (app.company || 'C')[0]?.toUpperCase() || 'C';
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => openDashboardTab('applications')}
                    className="w-full flex items-center justify-between gap-3 p-1.5 -mx-1.5 rounded-xl hover:bg-[#F4F8FC] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${st.avatarBg}`}
                      >
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0B1F33] truncate">
                          {app.company}
                        </div>
                        <div className="text-[11px] text-[#5B7083] truncate">
                          {app.role} ·{' '}
                          <span className="font-mono tabular-nums">{app.appliedAt}</span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${st.bgColor} ${st.textColor}`}
                    >
                      {st.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Center: Semicircular CV Progress Gauge */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE7F0] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0B1F33]">Avancement du CV</h2>
            <button
              type="button"
              onClick={() => openStudioTab('editor')}
              className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
            >
              Compléter
            </button>
          </div>

          <SemicircleProgressGauge pct={activeDetails.pct} />
        </section>

        {/* Right: Wemantche Services Hub (replaces generic Time Tracker) */}
        <section className="lg:col-span-3 relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#063B73] via-[#0057B8] to-[#0073E6] text-white p-5 flex flex-col justify-between gap-4 shadow-[0_12px_28px_rgba(6,59,115,0.22)]">
          <svg
            viewBox="0 0 240 180"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
            preserveAspectRatio="none"
          >
            <path
              d="M-15 125C45 80 115 145 190 75C220 48 240 20 255 12"
              fill="none"
              stroke="#00B8D9"
              strokeWidth="1.6"
              opacity="0.4"
            />
            <path
              d="M-20 150C60 105 130 170 205 100C235 72 250 45 265 35"
              fill="none"
              stroke="#93C5FD"
              strokeWidth="1.3"
              opacity="0.28"
            />
          </svg>

          <div className="relative z-10 space-y-1">
            <div className="text-sm font-bold text-white">Services Wemantche</div>
            <p className="text-[11px] text-white/80 leading-snug">
              Accès direct à nos outils CV A4 &amp; IA.
            </p>
          </div>

          <div className="relative z-10 space-y-2">
            <button
              type="button"
              onClick={openImportModal}
              className="w-full px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-left text-xs font-semibold text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <FileUp size={13} className="shrink-0 text-[#00B8D9]" />
                <span className="truncate">Import PDF / Word</span>
              </span>
              <ArrowRight size={13} className="shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openStudioTab('editor')}
              className="w-full px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-left text-xs font-semibold text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <FileText size={13} className="shrink-0 text-[#93C5FD]" />
                <span className="truncate">Éditeur CV · 13 rubriques</span>
              </span>
              <ArrowRight size={13} className="shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openCoverLetterForCv(activeCv.id)}
              className="w-full px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-left text-xs font-semibold text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Mail size={13} className="shrink-0 text-[#93C5FD]" />
                <span className="truncate">Lettre de motivation A4</span>
              </span>
              <ArrowRight size={13} className="shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setRoute('templates');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full px-3 py-2 rounded-xl bg-white hover:bg-[#EAF2F8] text-left text-xs font-bold text-[#063B73] flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <LayoutTemplate size={13} className="shrink-0 text-[#0057B8]" />
                <span className="truncate">20 modèles A4 gratuits</span>
              </span>
              <ArrowRight size={13} className="shrink-0" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
