import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  FileText,
  Mail,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { CVDocument, JobApplicationStatus } from '../../types/wemantche';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#175C3B]/35 focus-visible:ring-offset-1';

const HATCH_PATTERN_BG =
  'repeating-linear-gradient(-45deg, #D5DFDA 0px, #D5DFDA 2px, transparent 2px, transparent 7px)';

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
  return { pct, passed, total: checks.length };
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

const STATUS_BADGES: Record<
  JobApplicationStatus,
  { label: string; bg: string; text: string }
> = {
  todo: { label: 'À postuler', bg: 'bg-[#F0F4F1]', text: 'text-[#52655B]' },
  applied: { label: 'Envoyée', bg: 'bg-[#FEF7E6]', text: 'text-[#9A6700]' },
  interview: { label: 'Entretien', bg: 'bg-[#E6F4EC]', text: 'text-[#145335]' },
  offer: { label: 'Offre reçue', bg: 'bg-[#145335]', text: 'text-white' },
  rejected: { label: 'Refusée', bg: 'bg-[#FDECEC]', text: 'text-[#B42318]' },
};

function getInitials(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function formatTimer(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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
    selectLetter,
    applications,
    creditsBalance,
    openDashboardTab,
    openStudioTab,
  } = useWemantche();

  const [barMode, setBarMode] = useState<'cv' | 'apps'>('cv');
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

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

  const filteredApps = useMemo(
    () =>
      !q
        ? applications
        : applications.filter((a) =>
            `${a.company} ${a.role} ${a.location || ''}`.toLowerCase().includes(q)
          ),
    [applications, q]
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

  // 7-bar diagonal-hatched & emerald pill chart data
  const chartBars = useMemo(() => {
    if (barMode === 'cv') {
      const profileChecks = [
        activeCv.personal.fullName.trim(),
        activeCv.personal.title.trim(),
        activeCv.personal.email.trim(),
        activeCv.personal.summary.trim().length >= 30,
      ].filter(Boolean).length;
      return [
        { short: 'P', label: 'Profil', pct: Math.round((profileChecks / 4) * 100) },
        { short: 'E', label: 'Exp.', pct: Math.min(100, activeCv.experiences.length * 50) },
        { short: 'F', label: 'Form.', pct: Math.min(100, activeCv.education.length * 50) },
        { short: 'C', label: 'Comp.', pct: Math.min(100, Math.round((activeCv.skills.length / 6) * 100)) },
        { short: 'L', label: 'Lang.', pct: Math.min(100, Math.round((activeCv.languages.length / 3) * 100)) },
        { short: 'Pr', label: 'Proj.', pct: Math.min(100, activeCv.projects.length * 50) },
        { short: 'Ct', label: 'Cert.', pct: Math.min(100, activeCv.certifications.length * 50) },
      ];
    }

    const total = Math.max(1, applications.length);
    const counts = {
      todo: applications.filter((a) => a.status === 'todo').length,
      applied: applications.filter((a) => a.status === 'applied').length,
      interview: applications.filter((a) => a.status === 'interview').length,
      offer: applications.filter((a) => a.status === 'offer').length,
      rejected: applications.filter((a) => a.status === 'rejected').length,
    };
    return [
      { short: 'Àp', label: 'À postuler', pct: Math.round((counts.todo / total) * 100) },
      { short: 'En', label: 'Envoyées', pct: Math.round((counts.applied / total) * 100) },
      { short: 'It', label: 'Entretien', pct: Math.round((counts.interview / total) * 100) },
      { short: 'Of', label: 'Offres', pct: Math.round((counts.offer / total) * 100) },
      { short: 'Rf', label: 'Refusées', pct: Math.round((counts.rejected / total) * 100) },
      { short: 'LM', label: 'Lettres', pct: Math.min(100, coverLetters.length * 35) },
      { short: 'CV', label: 'CV prêts', pct: cvList.length > 0 ? Math.round((readyCvCount / cvList.length) * 100) : 0 },
    ];
  }, [barMode, activeCv, applications, coverLetters.length, cvList.length, readyCvCount]);

  // Semi-circular progress gauge calculations
  const gaugePct = activeDetails.pct;
  const gaugeRadius = 82;
  const gaugeCircumference = Math.PI * gaugeRadius;
  const gaugeDashOffset = gaugeCircumference * (1 - gaugePct / 100);
  const completedArcPct = Math.round((activeRubricsCount / 13) * 100);

  // Build upcoming reminder based on live user state
  const nextReminder = useMemo(() => {
    if (interviewApps.length > 0) {
      const next = interviewApps[0];
      return {
        title: `Entretien chez ${next.company}`,
        meta: `${next.role} · Préparez vos réponses avec l’IA`,
        cta: 'Préparer l’entretien',
        action: () => openStudioTab('interview'),
      };
    }
    if (activeDetails.pct < 100) {
      return {
        title: 'Finalisez votre CV actif',
        meta: `${activeDetails.passed}/${activeDetails.total} critères validés (${activeDetails.pct}%)`,
        cta: 'Ouvrir le Studio CV',
        action: () => openStudioTab('editor'),
      };
    }
    return {
      title: 'Testez votre dossier face à une offre',
      meta: 'Analyse ATS CV + Lettre de motivation',
      cta: 'Lancer l’analyse ATS',
      action: () => openDashboardTab('ats'),
    };
  }, [interviewApps, activeDetails, openStudioTab, openDashboardTab]);

  // Team-style collaboration list: combine applications + recent letters
  const activityRows = useMemo(() => {
    const appRows = filteredApps.slice(0, 3).map((app) => ({
      id: `app-${app.id}`,
      initials: getInitials(app.company || 'OF'),
      avatarBg: '#DCEBE2',
      avatarFg: '#0E3B25',
      title: app.company,
      subtitle: app.role,
      badge: STATUS_BADGES[app.status],
      onClick: () => openDashboardTab('applications'),
    }));
    const letterRows = filteredLetters.slice(0, Math.max(1, 4 - appRows.length)).map((l) => ({
      id: `lm-${l.id}`,
      initials: getInitials(l.recipient.company || l.docTitle || 'LM'),
      avatarBg: '#E6EFFA',
      avatarFg: '#1D4ED8',
      title: l.docTitle,
      subtitle: l.recipient.company ? `Pour ${l.recipient.company}` : 'Lettre de motivation',
      badge: { label: 'Lettre', bg: 'bg-[#EEF5F1]', text: 'text-[#145335]' },
      onClick: () => selectLetter(l.id),
    }));
    return [...appRows, ...letterRows].slice(0, 4);
  }, [filteredApps, filteredLetters, openDashboardTab, selectLetter]);

  return (
    <div className="space-y-4">
      {/* Row 1: 4 Donezo-style KPI Cards (1st card deep forest emerald gradient) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Card 1: Hero Dark Emerald Card */}
        <button
          type="button"
          onClick={() => openDashboardTab('documents')}
          className={`relative overflow-hidden rounded-[22px] p-5 text-left text-white cursor-pointer flex flex-col justify-between gap-4 transition-transform hover:-translate-y-0.5 bg-gradient-to-br from-[#0F3F28] via-[#175C3B] to-[#278556] ${FOCUS_RING}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[14px] font-medium text-white/90">Total CV A4</span>
            <span className="w-8 h-8 rounded-full bg-white text-[#11221A] flex items-center justify-center shrink-0">
              <ArrowUpRight size={16} />
            </span>
          </div>
          <div className="font-display text-4xl font-bold tabular-nums leading-none tracking-tight">
            {cvList.length}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-white/85">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/15 font-mono tabular-nums">
              <TrendingUp size={11} />
              {readyCvCount}
            </span>
            <span className="truncate">
              {readyCvCount > 1 ? 'prêts à exporter' : 'prêt à exporter'} · {coverLetters.length}{' '}
              {coverLetters.length > 1 ? 'lettres' : 'lettre'}
            </span>
          </div>
        </button>

        {/* Card 2: CV actif complété */}
        <button
          type="button"
          onClick={() => openStudioTab('editor')}
          className={`bg-white border border-[#E6ECE8] hover:border-[#175C3B]/40 rounded-[22px] p-5 text-left cursor-pointer flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 ${FOCUS_RING}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[14px] font-medium text-[#2A3B32]">CV actif complété</span>
            <span className="w-8 h-8 rounded-full border border-[#DCE5DF] text-[#11221A] flex items-center justify-center shrink-0">
              <ArrowUpRight size={15} />
            </span>
          </div>
          <div className="font-display text-4xl font-bold tabular-nums text-[#11221A] leading-none tracking-tight">
            {activeDetails.pct}%
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#5C6E64]">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#EEF5F1] text-[#145335] font-mono tabular-nums font-semibold">
              {activeRubricsCount}/13
            </span>
            <span className="truncate">rubriques remplies</span>
          </div>
        </button>

        {/* Card 3: Candidatures */}
        <button
          type="button"
          onClick={() => openDashboardTab('applications')}
          className={`bg-white border border-[#E6ECE8] hover:border-[#175C3B]/40 rounded-[22px] p-5 text-left cursor-pointer flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 ${FOCUS_RING}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[14px] font-medium text-[#2A3B32]">Candidatures</span>
            <span className="w-8 h-8 rounded-full border border-[#DCE5DF] text-[#11221A] flex items-center justify-center shrink-0">
              <ArrowUpRight size={15} />
            </span>
          </div>
          <div className="font-display text-4xl font-bold tabular-nums text-[#11221A] leading-none tracking-tight">
            {applications.length}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#5C6E64]">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#EEF5F1] text-[#145335] font-mono tabular-nums font-semibold">
              {interviewApps.length}
            </span>
            <span className="truncate">
              {interviewApps.length > 1 ? 'entretiens' : 'entretien'} · {offerApps.length}{' '}
              {offerApps.length > 1 ? 'offres' : 'offre'}
            </span>
          </div>
        </button>

        {/* Card 4: Crédits IA */}
        <button
          type="button"
          onClick={() => openDashboardTab('credits')}
          className={`bg-white border border-[#E6ECE8] hover:border-[#175C3B]/40 rounded-[22px] p-5 text-left cursor-pointer flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 ${FOCUS_RING}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[14px] font-medium text-[#2A3B32]">Crédits IA</span>
            <span className="w-8 h-8 rounded-full border border-[#DCE5DF] text-[#11221A] flex items-center justify-center shrink-0">
              <ArrowUpRight size={15} />
            </span>
          </div>
          <div className="font-display text-4xl font-bold tabular-nums text-[#11221A] leading-none tracking-tight">
            {creditsBalance}
          </div>
          <div className="text-[11px] text-[#6E7E75] truncate">
            Solde disponible · 1 crédit = 10 FCFA
          </div>
        </button>
      </div>

      {/* Row 2: Hatched Pill Analytics Chart + Reminders + Documents List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Analytics Bar Chart (Donezo diagonal-hatched pill style) */}
        <section className="lg:col-span-6 bg-white border border-[#E6ECE8] rounded-[22px] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#11221A]">
              {barMode === 'cv' ? 'Analyse du CV actif' : 'Pipeline candidatures'}
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[#F4F6F5] rounded-full">
              <button
                type="button"
                onClick={() => setBarMode('cv')}
                className={`px-3 py-1 text-[11px] font-semibold rounded-full cursor-pointer transition-colors ${FOCUS_RING} ${
                  barMode === 'cv'
                    ? 'bg-[#145335] text-white'
                    : 'text-[#64736B] hover:text-[#11221A]'
                }`}
              >
                CV
              </button>
              <button
                type="button"
                onClick={() => setBarMode('apps')}
                className={`px-3 py-1 text-[11px] font-semibold rounded-full cursor-pointer transition-colors ${FOCUS_RING} ${
                  barMode === 'apps'
                    ? 'bg-[#145335] text-white'
                    : 'text-[#64736B] hover:text-[#11221A]'
                }`}
              >
                Offres
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-[176px] pt-6">
            {chartBars.map((bar, idx) => {
              const clampedHeight = Math.max(24, Math.min(100, bar.pct === 0 ? 34 : bar.pct));
              const isDarkPeak = bar.pct >= 80;
              const isMidFilled = bar.pct >= 40 && bar.pct < 80;
              const isHatched = bar.pct < 40;
              const isSoftHighlight = idx === 2 && !isHatched && !isDarkPeak;

              return (
                <div key={bar.label} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="relative w-full max-w-[44px] h-[138px] flex items-end justify-center">
                    {idx === 2 && (
                      <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-mono tabular-nums font-semibold text-[#145335] bg-[#EEF5F1] px-1.5 py-0.5 rounded-full whitespace-nowrap">
                        {bar.pct}%
                      </span>
                    )}
                    <div
                      title={`${bar.label} : ${bar.pct}%`}
                      className={`w-full rounded-full transition-all duration-300 ${
                        isDarkPeak
                          ? 'bg-[#0E3B25]'
                          : isSoftHighlight
                            ? 'bg-[#57B385]'
                            : isMidFilled
                              ? 'bg-[#227C50]'
                              : 'border border-[#DDE5E0]'
                      }`}
                      style={{
                        height: `${clampedHeight}%`,
                        backgroundImage: isHatched ? HATCH_PATTERN_BG : undefined,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#7C8B83] truncate max-w-full">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Reminders Card */}
        <section className="lg:col-span-3 bg-white border border-[#E6ECE8] rounded-[22px] p-5 flex flex-col justify-between gap-4">
          <h2 className="text-[15px] font-semibold text-[#11221A]">Rappel</h2>
          <div className="space-y-1.5">
            <div className="font-display text-lg font-bold text-[#11221A] leading-snug">
              {nextReminder.title}
            </div>
            <p className="text-xs text-[#6E7E75] leading-relaxed">{nextReminder.meta}</p>
          </div>
          <button
            type="button"
            onClick={nextReminder.action}
            className={`w-full h-11 rounded-full bg-[#145335] hover:bg-[#0E3B25] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            {interviewApps.length > 0 ? <MessageSquare size={14} /> : <Target size={14} />}
            <span>{nextReminder.cta}</span>
          </button>
        </section>

        {/* Mes documents list (Donezo "Project" card) */}
        <section className="lg:col-span-3 bg-white border border-[#E6ECE8] rounded-[22px] p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#11221A]">Mes CV</h2>
            <button
              type="button"
              onClick={() => createNewCv(activeCv.templateId)}
              className={`h-7 px-2.5 rounded-full border border-[#D4DFD8] hover:bg-[#EEF5F1] text-[11px] font-semibold text-[#11221A] inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={12} />
              <span>Nouveau</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {filteredCvs.length === 0 ? (
              <p className="text-xs text-[#7C8B83] py-6 text-center">Aucun CV trouvé.</p>
            ) : (
              filteredCvs.slice(0, 4).map((doc) => {
                const tpl =
                  CV_TEMPLATES.find((t) => t.id === doc.templateId) || DEFAULT_CV_TEMPLATE;
                const pct = getCompletenessDetails(doc).pct;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => selectCv(doc.id)}
                    className={`w-full flex items-center gap-2.5 p-1.5 -mx-1.5 rounded-xl hover:bg-[#F4F6F5] text-left cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: doc.accentOverride || tpl.color.hex }}
                    >
                      <FileText size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-semibold text-[#11221A] truncate">
                        {doc.docTitle || doc.personal.fullName}
                      </div>
                      <div className="text-[11px] text-[#7C8B83] truncate font-mono tabular-nums">
                        {tpl.name} · {pct}%
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Row 3: Candidatures & Lettres + Semi-Circular Progress Gauge + Dark Wave Chrono Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Collaboration / Activity List */}
        <section className="lg:col-span-5 bg-white border border-[#E6ECE8] rounded-[22px] p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#11221A]">
              Candidatures & Lettres
            </h2>
            <button
              type="button"
              onClick={() => openDashboardTab('applications')}
              className={`h-7 px-3 rounded-full border border-[#D4DFD8] hover:bg-[#EEF5F1] text-[11px] font-semibold text-[#11221A] inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={12} />
              <span>Ajouter</span>
            </button>
          </div>

          {activityRows.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center gap-2">
              <Briefcase size={20} className="text-[#9AA8A0]" />
              <p className="text-xs text-[#7C8B83]">
                Ajoutez vos premières candidatures pour suivre leur avancement.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {activityRows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={row.onClick}
                  className={`w-full flex items-center justify-between gap-3 p-1.5 -mx-1.5 rounded-xl hover:bg-[#F4F6F5] text-left cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                      style={{ backgroundColor: row.avatarBg, color: row.avatarFg }}
                    >
                      {row.initials || 'WM'}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#11221A] truncate">
                        {row.title}
                      </div>
                      <div className="text-[11px] text-[#7C8B83] truncate">
                        {row.subtitle}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold whitespace-nowrap shrink-0 ${row.badge.bg} ${row.badge.text}`}
                  >
                    {row.badge.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Semi-circular Radial Progress Gauge */}
        <section className="lg:col-span-4 bg-white border border-[#E6ECE8] rounded-[22px] p-5 flex flex-col justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-[#11221A]">
            Progression du profil
          </h2>

          <div className="relative flex flex-col items-center justify-center pt-2">
            <svg viewBox="0 0 220 128" className="w-full max-w-[230px] overflow-visible">
              <defs>
                <pattern
                  id="wm-gauge-hatch"
                  patternUnits="userSpaceOnUse"
                  width="8"
                  height="8"
                  patternTransform="rotate(45)"
                >
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#CBD6D0" strokeWidth="3" />
                </pattern>
              </defs>
              {/* Remaining Hatched Track */}
              <path
                d="M 28 110 A 82 82 0 0 1 192 110"
                fill="none"
                stroke="url(#wm-gauge-hatch)"
                strokeWidth="22"
                strokeLinecap="round"
              />
              {/* Completed Emerald Arc */}
              <path
                d="M 28 110 A 82 82 0 0 1 192 110"
                fill="none"
                stroke="#175C3B"
                strokeWidth="22"
                strokeLinecap="round"
                strokeDasharray={gaugeCircumference}
                strokeDashoffset={gaugeDashOffset}
                className="transition-all duration-500"
              />
              {/* Inner highlight arc proportional to rubrics */}
              <path
                d="M 28 110 A 82 82 0 0 1 192 110"
                fill="none"
                stroke="#0E3B25"
                strokeWidth="22"
                strokeLinecap="round"
                strokeDasharray={gaugeCircumference}
                strokeDashoffset={
                  gaugeCircumference * (1 - Math.min(gaugePct, completedArcPct) / 100)
                }
                className="transition-all duration-500"
              />
            </svg>
            <div className="-mt-12 text-center">
              <div className="font-display text-4xl font-bold text-[#11221A] tabular-nums leading-none">
                {gaugePct}%
              </div>
              <div className="text-[11px] text-[#6E7E75] mt-1">CV actif finalisé</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3 text-[11px] text-[#5C6E64]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#175C3B]" />
              Complété
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0E3B25]" />
              Rubriques ({activeRubricsCount}/13)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full border border-[#CBD6D0]"
                style={{ backgroundImage: HATCH_PATTERN_BG }}
              />
              Restant
            </span>
          </div>
        </section>

        {/* Dark Emerald Wave Focus Timer Card (Donezo Time Tracker) */}
        <section className="lg:col-span-3 relative overflow-hidden rounded-[22px] bg-[#0A261A] p-5 text-white flex flex-col justify-between gap-4 min-h-[220px]">
          <svg
            aria-hidden="true"
            viewBox="0 0 280 220"
            className="absolute inset-0 w-full h-full pointer-events-none"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="wm-tracker-wave" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1E7B4F" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#082014" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <path
              d="M0,120 C70,40 160,185 280,75 L280,220 L0,220 Z"
              fill="url(#wm-tracker-wave)"
            />
            <path
              d="M-10,165 C80,95 170,210 290,118"
              stroke="#3FB47C"
              strokeOpacity="0.32"
              strokeWidth="1.5"
              fill="none"
            />
            <path
              d="M-10,75 C85,15 175,145 290,45"
              stroke="#71D1A2"
              strokeOpacity="0.18"
              strokeWidth="1.5"
              fill="none"
            />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            <h2 className="text-[14px] font-medium text-white/90">Chrono de session</h2>
            <button
              type="button"
              onClick={() => openDashboardTab('ai-studio')}
              title="Ouvrir le Studio AI"
              className={`w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Sparkles size={13} className="text-[#8CE0B4]" />
            </button>
          </div>

          <div className="relative z-10 font-mono text-3xl sm:text-[34px] font-bold tracking-wider tabular-nums text-center">
            {formatTimer(elapsedSeconds)}
          </div>

          <div className="relative z-10 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? 'Mettre en pause' : 'Démarrer le chrono'}
              className={`w-11 h-11 rounded-full bg-white hover:bg-[#EEF5F1] text-[#0E3B25] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              {timerRunning ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setElapsedSeconds(0);
              }}
              aria-label="Réinitialiser le chrono"
              className={`w-11 h-11 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <RotateCcw size={17} />
            </button>
          </div>
        </section>
      </div>

      {/* Unused icon safeguard */}
      <span className="sr-only" aria-hidden="true">
        <Mail size={1} />
      </span>
    </div>
  );
}
