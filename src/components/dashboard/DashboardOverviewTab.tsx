import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  FileText,
  Pause,
  Play,
  Plus,
  Square,
  Video,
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
    textColor: 'text-[#5E6764]',
    bgColor: 'bg-[#F2F4F3]',
    avatarBg: 'bg-[#E9ECEA] text-[#3F4844]',
  },
  applied: {
    label: 'Envoyée',
    textColor: 'text-[#155C3D]',
    bgColor: 'bg-[#EAF3EE]',
    avatarBg: 'bg-[#DCECE3] text-[#11422C]',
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
              id="donezo-hatch-arc"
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
                stroke="#CFD6D2"
                strokeWidth="3.2"
              />
            </pattern>
          </defs>

          {/* Background Striped Semicircle Track */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="url(#donezo-hatch-arc)"
            strokeWidth="24"
            strokeLinecap="round"
          />

          {/* Main Emerald Completed Arc */}
          {clamped > 0 && (
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke="#1A6B47"
              strokeWidth="24"
              strokeLinecap="round"
              strokeDasharray={`${completedLen} ${arcLen}`}
            />
          )}

          {/* Deep Forest Accent Segment */}
          {tipLen > 0 && (
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke="#103F2A"
              strokeWidth="24"
              strokeLinecap="round"
              strokeDasharray={`${tipLen} ${arcLen}`}
              strokeDashoffset={-(completedLen - tipLen)}
            />
          )}
        </svg>

        <div className="absolute inset-x-0 bottom-1 text-center">
          <div className="text-3xl font-extrabold text-[#111827] font-mono tabular-nums leading-none">
            {clamped}%
          </div>
          <div className="text-[11px] font-medium text-[#6B7571] mt-1">
            CV actif complété
          </div>
        </div>
      </div>

      {/* Bottom Legend */}
      <div className="mt-4 flex items-center justify-center gap-4 text-[11px] font-medium text-[#5E6764]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1A6B47]" />
          <span>Complété</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#103F2A]" />
          <span>Optimisé</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-full border border-[#C6CECA]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #CFD6D2 0, #CFD6D2 1.5px, transparent 1.5px, transparent 4px)',
            }}
          />
          <span>Restant</span>
        </span>
      </div>
    </div>
  );
}

function formatTimer(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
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
    applications,
    creditsBalance,
    openDashboardTab,
    openStudioTab,
  } = useWemantche();

  const [chartMode, setChartMode] = useState<'cv' | 'apps'>('cv');
  const [selectedBarIdx, setSelectedBarIdx] = useState<number>(2);

  // Interactive Focus Session Timer (Time Tracker widget)
  const [elapsedSec, setElapsedSec] = useState<number>(5048); // 01:24:08 default
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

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

  const readyCvCount = useMemo(
    () => cvList.filter((doc) => getCompletenessDetails(doc).pct === 100).length,
    [cvList]
  );

  const interviewApps = useMemo(
    () => applications.filter((a) => a.status === 'interview'),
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
      {/* Row 1: 4 Equal KPI Bento Cards (Hero Forest Green + 3 Crisp White Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Featured Hero Forest-Green Gradient */}
        <article className="rounded-2xl bg-gradient-to-br from-[#11452F] to-[#1D7850] text-white p-5 flex flex-col justify-between gap-4 shadow-[0_10px_24px_rgba(17,69,47,0.16)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-white/95">CV créés</span>
            <button
              type="button"
              onClick={() => openDashboardTab('documents')}
              aria-label="Ouvrir mes CV"
              className="w-8 h-8 rounded-full bg-white text-[#11452F] hover:scale-105 flex items-center justify-center transition-transform cursor-pointer shrink-0"
            >
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="text-4xl font-bold font-mono tabular-nums leading-none">
            {cvList.length}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-white/85">
            <span className="px-1.5 py-0.5 rounded bg-white/15 border border-white/25 font-mono text-[10px]">
              ↑ {readyCvCount}
            </span>
            <span className="truncate">prêt(s) pour export A4</span>
          </div>
        </article>

        {/* Card 2: Ready CVs */}
        <article className="rounded-2xl bg-white border border-[#E6EAE8] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#111827]">CV complets</span>
            <button
              type="button"
              onClick={() => openStudioTab('editor')}
              aria-label="Éditer le CV actif"
              className="w-8 h-8 rounded-full border border-[#DCE2DF] text-[#111827] hover:bg-[#F3F5F4] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="text-4xl font-bold font-mono tabular-nums text-[#111827] leading-none">
            {readyCvCount}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#5E6764]">
            <span className="px-1.5 py-0.5 rounded bg-[#EAF3EE] text-[#155C3D] font-mono font-bold text-[10px] tabular-nums">
              {activeDetails.pct}%
            </span>
            <span className="truncate">sur le CV actif</span>
          </div>
        </article>

        {/* Card 3: Active Applications */}
        <article className="rounded-2xl bg-white border border-[#E6EAE8] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#111827]">Candidatures</span>
            <button
              type="button"
              onClick={() => openDashboardTab('applications')}
              aria-label="Voir le suivi des candidatures"
              className="w-8 h-8 rounded-full border border-[#DCE2DF] text-[#111827] hover:bg-[#F3F5F4] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="text-4xl font-bold font-mono tabular-nums text-[#111827] leading-none">
            {applications.length}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#5E6764]">
            <span className="px-1.5 py-0.5 rounded bg-[#EAF3EE] text-[#155C3D] font-mono font-bold text-[10px] tabular-nums">
              {interviewApps.length}
            </span>
            <span className="truncate">entretien(s) en cours</span>
          </div>
        </article>

        {/* Card 4: AI Credits */}
        <article className="rounded-2xl bg-white border border-[#E6EAE8] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#111827]">Crédits IA</span>
            <button
              type="button"
              onClick={() => openDashboardTab('credits')}
              aria-label="Gérer mes crédits IA"
              className="w-8 h-8 rounded-full border border-[#DCE2DF] text-[#111827] hover:bg-[#F3F5F4] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="text-4xl font-bold font-mono tabular-nums text-[#111827] leading-none">
            {creditsBalance}
          </div>
          <div className="text-[11px] text-[#6B7571] truncate">
            Import, ATS &amp; Entretien
          </div>
        </article>
      </div>

      {/* Row 2: Capsule Analytics + Reminders / Interview + Projects / Recent CVs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Striped Capsule Bar Chart (matching Project Analytics) */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E6EAE8] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#111827]">
                {chartMode === 'cv' ? 'Analyse du CV actif' : 'Suivi candidatures'}
              </h2>
              <p className="text-[11px] text-[#6B7571] mt-0.5">
                {chartMode === 'cv'
                  ? 'Taux de remplissage des rubriques clés'
                  : 'Répartition de vos candidatures'}
              </p>
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-full bg-[#F3F5F4] border border-[#E4E8E6]">
              <button
                type="button"
                onClick={() => {
                  setChartMode('cv');
                  setSelectedBarIdx(2);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                  chartMode === 'cv'
                    ? 'bg-white text-[#155C3D] shadow-xs'
                    : 'text-[#6B7571] hover:text-[#111827]'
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
                    ? 'bg-white text-[#155C3D] shadow-xs'
                    : 'text-[#6B7571] hover:text-[#111827]'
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

              // Striped neutral capsule vs Solid forest green / mint capsule
              const capsuleStyle: React.CSSProperties = isSelected
                ? {
                    height: `${heightPct}%`,
                    backgroundColor: '#66C093',
                  }
                : isStrong
                  ? {
                      height: `${heightPct}%`,
                      backgroundColor: idx % 2 === 1 ? '#1A6B47' : '#11422C',
                    }
                  : {
                      height: `${heightPct}%`,
                      backgroundImage:
                        'repeating-linear-gradient(-45deg, #D2D8D5 0px, #D2D8D5 2px, transparent 2px, transparent 7px)',
                      border: '1px solid #E3E7E5',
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
                    <span className="absolute -top-6 px-2 py-0.5 rounded-full bg-white border border-[#DCE2DF] text-[10px] font-mono font-bold text-[#155C3D] shadow-xs whitespace-nowrap z-10 tabular-nums">
                      {bar.pct}%
                    </span>
                  )}
                  <div
                    className="w-full max-w-[34px] rounded-full transition-all duration-200 group-hover:scale-[1.03]"
                    style={capsuleStyle}
                  />
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected ? 'text-[#155C3D]' : 'text-[#8B9490]'
                    }`}
                  >
                    {bar.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Center: Next Action / Interview Reminder Card (matching Reminders) */}
        <section className="lg:col-span-3 bg-white rounded-2xl border border-[#E6EAE8] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#111827]">Rappel entretien</h2>
            <div className="space-y-1.5">
              <div className="text-lg font-bold text-[#14533B] leading-snug">
                {nextInterview
                  ? `${nextInterview.company}`
                  : 'Atelier Entretien IA'}
              </div>
              <p className="text-xs text-[#6B7571] leading-relaxed">
                {nextInterview
                  ? `${nextInterview.role} · ${nextInterview.appliedAt}`
                  : 'Générez 5 questions ciblées sur votre profil CV.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openStudioTab('interview')}
            className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-[#12452F] to-[#1C744D] hover:from-[#0D3524] hover:to-[#155C3D] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Video size={14} />
            <span>Préparer l&apos;entretien</span>
          </button>
        </section>

        {/* Right: Recent CVs List (matching Project list) */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-[#E6EAE8] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111827]">Mes CV A4</h2>
            <button
              type="button"
              onClick={() => createNewCv(activeCv.templateId)}
              className="px-3 py-1 rounded-full border border-[#DCE2DF] hover:bg-[#F3F5F4] text-[11px] font-semibold text-[#111827] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus size={12} />
              <span>Nouveau</span>
            </button>
          </div>

          {filteredCvs.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#6B7571]">
              Aucun CV ne correspond à votre recherche.
            </div>
          ) : (
            <div className="space-y-2.5">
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
                      isCurrent ? 'bg-[#EAF3EE]/70' : 'hover:bg-[#F5F7F6]'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: doc.accentOverride || tpl.color.hex }}
                    >
                      <FileText size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#111827] truncate">
                        {doc.docTitle || doc.personal.fullName}
                      </div>
                      <div className="text-[11px] text-[#6B7571] truncate font-mono tabular-nums">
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

      {/* Row 3: Applications List + Semicircle Progress Gauge + Dark Time Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Recent Applications (matching Team Collaboration) */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E6EAE8] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111827]">Suivi candidatures</h2>
            <button
              type="button"
              onClick={() => openDashboardTab('applications')}
              className="px-3 py-1 rounded-full border border-[#DCE2DF] hover:bg-[#F3F5F4] text-[11px] font-semibold text-[#111827] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus size={12} />
              <span>Ajouter</span>
            </button>
          </div>

          {filteredApps.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <Briefcase size={20} className="mx-auto text-[#8B9490]" />
              <p className="text-xs text-[#6B7571]">Aucune candidature enregistrée.</p>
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
                    className="w-full flex items-center justify-between gap-3 p-1.5 -mx-1.5 rounded-xl hover:bg-[#F5F7F6] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${st.avatarBg}`}
                      >
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#111827] truncate">
                          {app.company}
                        </div>
                        <div className="text-[11px] text-[#6B7571] truncate">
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

        {/* Center: Semicircular CV Progress Gauge (matching Project Progress) */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-[#E6EAE8] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111827]">Avancement du CV</h2>
            <button
              type="button"
              onClick={() => openStudioTab('editor')}
              className="text-[11px] font-semibold text-[#155C3D] hover:underline cursor-pointer"
            >
              Compléter
            </button>
          </div>

          <SemicircleProgressGauge pct={activeDetails.pct} />
        </section>

        {/* Right: Dark Organic Wavy Focus Time Tracker (matching Time Tracker) */}
        <section className="lg:col-span-3 relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#061810] via-[#0F3925] to-[#1A6B47] text-white p-5 flex flex-col justify-between gap-4">
          <svg
            viewBox="0 0 240 180"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
            preserveAspectRatio="none"
          >
            <path
              d="M-15 125C45 80 115 145 190 75C220 48 240 20 255 12"
              fill="none"
              stroke="#34D399"
              strokeWidth="1.6"
              opacity="0.35"
            />
            <path
              d="M-20 150C60 105 130 170 205 100C235 72 250 45 265 35"
              fill="none"
              stroke="#6EE7B7"
              strokeWidth="1.3"
              opacity="0.25"
            />
            <path
              d="M15 170C85 130 150 180 220 120"
              fill="none"
              stroke="#10B981"
              strokeWidth="1.2"
              opacity="0.22"
            />
          </svg>

          <div className="relative z-10 text-sm font-semibold text-white/95">
            Session CV
          </div>

          <div className="relative z-10 text-center space-y-4 my-auto">
            <div className="text-3xl font-bold font-mono tabular-nums tracking-tight text-white">
              {formatTimer(elapsedSec)}
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setTimerRunning((prev) => !prev)}
                aria-label={timerRunning ? 'Mettre en pause' : 'Démarrer le chrono'}
                className="w-10 h-10 rounded-full bg-white text-[#11452F] hover:scale-105 flex items-center justify-center shadow-sm transition-transform cursor-pointer"
              >
                {timerRunning ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setElapsedSec(0);
                }}
                aria-label="Réinitialiser le chrono"
                className="w-10 h-10 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white hover:scale-105 flex items-center justify-center shadow-sm transition-transform cursor-pointer"
              >
                <Square size={13} fill="currentColor" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
