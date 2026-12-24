import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Coins,
  Crown,
  FileText,
  Globe,
  Mail,
  MessageSquare,
  Plus,
  Target,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { getLetterLayoutConfig } from '../../data/letterheads';
import { CVDocument, JobApplicationStatus } from '../../types/wemantche';
import { summarizeActiveSubscriptions } from '../../utils/subscriptions';
import {
  CV_COMPLETENESS_TOTAL_CHECKS,
  getCvCompletenessDetails as getCompletenessDetails,
  safeLen,
  safeTrim,
} from '../../utils/cvCompleteness';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/35 focus-visible:ring-offset-1';

function countFilledRubrics(doc?: CVDocument | null): number {
  const personal = doc?.personal;
  let count = 0;
  if (safeTrim(personal?.fullName) || safeTrim(personal?.summary)) count += 1;
  if (safeLen(doc?.experiences) > 0) count += 1;
  if (safeLen(doc?.education) > 0) count += 1;
  if (safeLen(doc?.skills) > 0) count += 1;
  if (safeLen(doc?.languages) > 0) count += 1;
  if (safeLen(doc?.certifications) > 0) count += 1;
  if (safeLen(doc?.projects) > 0) count += 1;
  if (safeLen(doc?.internships) > 0) count += 1;
  if (safeLen(doc?.volunteering) > 0) count += 1;
  if (safeLen(doc?.publications) > 0) count += 1;
  if (safeLen(doc?.achievements) > 0) count += 1;
  if (safeLen(doc?.interests) > 0) count += 1;
  if (safeTrim(doc?.references)) count += 1;
  return count;
}

const STATUS_LABEL_COLOR: Record<
  JobApplicationStatus,
  { label: string; colorClass: string }
> = {
  todo: { label: 'À postuler', colorClass: 'text-[#64748B]' },
  applied: { label: 'Envoyée', colorClass: 'text-[#0B56A4]' },
  interview: { label: 'Entretien', colorClass: 'text-[#1D4ED8]' },
  offer: { label: 'Offre reçue', colorClass: 'text-[#082A73]' },
  rejected: { label: 'Refusée', colorClass: 'text-[#B42318]' },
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
    openCreateCvPicker,
    coverLetters,
    selectLetter,
    openCoverLetterForCv,
    applications,
    creditsBalance,
    userSubscriptions,
    subscriptionPlans,
    openDashboardTab,
    openStudioTab,
  } = useWemantche();

  const [chartMode, setChartMode] = useState<'cv' | 'apps'>('cv');

  const activeSubSummary = useMemo(
    () => summarizeActiveSubscriptions(userSubscriptions, subscriptionPlans),
    [userSubscriptions, subscriptionPlans]
  );

  const q = searchQuery.trim().toLowerCase();

  const filteredCvs = useMemo(
    () =>
      !q
        ? cvList
        : cvList.filter((doc) =>
            `${doc.docTitle || ''} ${doc.personal?.fullName || ''} ${doc.personal?.title || ''}`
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
            `${a.company || ''} ${a.role || ''} ${a.location || ''}`.toLowerCase().includes(q)
          ),
    [applications, q]
  );

  const filteredLetters = useMemo(
    () =>
      !q
        ? coverLetters
        : coverLetters.filter((l) =>
            `${l.docTitle || ''} ${l.recipient?.company || ''} ${l.meta?.objectLine || ''}`
              .toLowerCase()
              .includes(q)
          ),
    [coverLetters, q]
  );

  const hasAnyCv = cvList.length > 0;
  const activeDetails = useMemo(
    () =>
      hasAnyCv
        ? getCompletenessDetails(activeCv)
        : { pct: 0, passed: 0, total: CV_COMPLETENESS_TOTAL_CHECKS },
    [hasAnyCv, activeCv]
  );
  const activeRubricsCount = useMemo(
    () => (hasAnyCv ? countFilledRubrics(activeCv) : 0),
    [hasAnyCv, activeCv]
  );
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

  const chartBars = useMemo(() => {
    if (chartMode === 'cv') {
      if (!hasAnyCv) {
        return [
          { label: 'Profil', pct: 0 },
          { label: 'Exp.', pct: 0 },
          { label: 'Form.', pct: 0 },
          { label: 'Comp.', pct: 0 },
          { label: 'Lang.', pct: 0 },
          { label: 'Proj.', pct: 0 },
          { label: 'Cert.', pct: 0 },
        ];
      }
      const profileChecks = [
        safeTrim(activeCv?.personal?.fullName),
        safeTrim(activeCv?.personal?.title),
        safeTrim(activeCv?.personal?.email),
        safeTrim(activeCv?.personal?.summary).length >= 30,
      ].filter(Boolean).length;
      return [
        { label: 'Profil', pct: Math.round((profileChecks / 4) * 100) },
        { label: 'Exp.', pct: Math.min(100, safeLen(activeCv?.experiences) * 50) },
        { label: 'Form.', pct: Math.min(100, safeLen(activeCv?.education) * 50) },
        { label: 'Comp.', pct: Math.min(100, Math.round((safeLen(activeCv?.skills) / 6) * 100)) },
        { label: 'Lang.', pct: Math.min(100, Math.round((safeLen(activeCv?.languages) / 3) * 100)) },
        { label: 'Proj.', pct: Math.min(100, safeLen(activeCv?.projects) * 50) },
        { label: 'Cert.', pct: Math.min(100, safeLen(activeCv?.certifications) * 50) },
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
      { label: 'À postuler', pct: applications.length ? Math.round((counts.todo / total) * 100) : 0, count: counts.todo },
      { label: 'Envoyées', pct: applications.length ? Math.round((counts.applied / total) * 100) : 0, count: counts.applied },
      { label: 'Entretien', pct: applications.length ? Math.round((counts.interview / total) * 100) : 0, count: counts.interview },
      { label: 'Offres', pct: applications.length ? Math.round((counts.offer / total) * 100) : 0, count: counts.offer },
      { label: 'Refusées', pct: applications.length ? Math.round((counts.rejected / total) * 100) : 0, count: counts.rejected },
    ];
  }, [chartMode, hasAnyCv, activeCv, applications]);

  const nextAction = useMemo(() => {
    if (interviewApps.length > 0) {
      const next = interviewApps[0];
      return {
        title: `Entretien chez ${next.company}`,
        meta: `${next.role} · Préparez vos réponses avec l’entretien IA`,
        cta: 'Préparer l’entretien',
        icon: MessageSquare,
        action: () => openStudioTab('interview'),
      };
    }
    if (!hasAnyCv) {
      return {
        title: 'Créez votre premier CV',
        meta: 'Choisissez un modèle A4 ou importez votre CV existant',
        cta: 'Créer mon premier CV',
        icon: FileText,
        action: () => openCreateCvPicker(),
      };
    }
    if (activeDetails.pct < 100) {
      return {
        title: 'Finalisez votre CV actif',
        meta: `${activeDetails.passed}/${activeDetails.total} critères complétés · ${activeDetails.pct}%`,
        cta: 'Continuer le CV',
        icon: FileText,
        action: () => openStudioTab('editor'),
      };
    }
    return {
      title: 'Testez votre dossier face à une offre',
      meta: 'Analyse ATS combinée de votre CV et votre lettre de motivation',
      cta: 'Lancer l’analyse ATS',
      icon: Target,
      action: () => openDashboardTab('ats'),
    };
  }, [hasAnyCv, interviewApps, activeDetails, openCreateCvPicker, openStudioTab, openDashboardTab]);

  const NextActionIcon = nextAction.icon;

  return (
    <div className="space-y-4">
      {/* Active Subscription Banner */}
      {activeSubSummary.hasAny && activeSubSummary.primary && (
        <section
          aria-label="Abonnement actif"
          className="rounded-2xl border border-emerald-200/90 bg-gradient-to-r from-emerald-50/90 via-white to-[#F4F8FF] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Crown size={20} />
            </span>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
                  </span>
                  <span>Abonnement actif</span>
                </span>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#050A38] leading-tight">
                  {activeSubSummary.items.map((item) => item.name).join(' + ')}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569]">
                {activeSubSummary.items.map((item) => (
                  <span key={item.id} className="inline-flex items-center gap-1.5 tabular-nums">
                    <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                    <span>
                      {activeSubSummary.totalCount > 1 ? (
                        <strong className="font-semibold text-[#050A38]">{item.name} :</strong>
                      ) : null}{' '}
                      valide jusqu’au{' '}
                      <strong className="font-semibold text-[#050A38]">
                        {item.expiryDateLabel}
                      </strong>{' '}
                      <span className="text-emerald-700 font-semibold">
                        ({item.remainingDays} j restant{item.remainingDays > 1 ? 's' : ''})
                      </span>
                    </span>
                  </span>
                ))}
              </div>

              {activeSubSummary.perks.length > 0 && (
                <div className="text-[11.5px] font-medium text-[#0B56A4]">
                  Inclus : {activeSubSummary.perks.join(' · ')}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 lg:self-center">
            {activeSubSummary.entitlements.hasOnlineCv && (
              <button
                type="button"
                onClick={() => openDashboardTab('online-cv')}
                className={`h-9 px-3.5 rounded-xl bg-white hover:bg-[#E7F0FF] border border-[#E1EAF8] text-[#050A38] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Globe size={14} className="text-[#0B56A4]" />
                <span>Mon CV en ligne</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openDashboardTab('credits')}
              className={`h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span>Gérer mon Pass</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </section>
      )}

      {/* Row 1: 4 Clean Wemantche KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => openDashboardTab('documents')}
          className={`rounded-2xl p-5 text-left text-white cursor-pointer flex flex-col justify-between gap-4 transition-transform hover:-translate-y-0.5 bg-gradient-to-br from-[#082A73] via-[#0B56A4] to-[#1D4ED8] ${FOCUS_RING}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13.5px] font-medium text-white/90">Mes CV A4</span>
            <ArrowUpRight size={17} className="text-white/80 shrink-0" />
          </div>
          <div className="font-display text-4xl font-bold tabular-nums leading-none tracking-tight">
            {cvList.length}
          </div>
          <div className="text-xs text-white/80 truncate tabular-nums">
            {readyCvCount} {readyCvCount > 1 ? 'prêts' : 'prêt'} à exporter · {coverLetters.length}{' '}
            {coverLetters.length > 1 ? 'lettres' : 'lettre'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => openStudioTab('editor')}
          className={`bg-white border border-[#E1EAF8] hover:border-[#0B56A4]/40 rounded-2xl p-5 text-left cursor-pointer flex flex-col justify-between gap-4 transition-colors ${FOCUS_RING}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13.5px] font-medium text-[#475569]">CV actif complété</span>
            <ArrowUpRight size={16} className="text-[#64748B] shrink-0" />
          </div>
          <div className="font-display text-4xl font-bold tabular-nums text-[#050A38] leading-none tracking-tight">
            {activeDetails.pct}%
          </div>
          <div className="text-xs text-[#64748B] truncate tabular-nums">
            {activeRubricsCount}/13 rubriques renseignées
          </div>
        </button>

        <button
          type="button"
          onClick={() => openDashboardTab('applications')}
          className={`bg-white border border-[#E1EAF8] hover:border-[#0B56A4]/40 rounded-2xl p-5 text-left cursor-pointer flex flex-col justify-between gap-4 transition-colors ${FOCUS_RING}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13.5px] font-medium text-[#475569]">Candidatures</span>
            <ArrowUpRight size={16} className="text-[#64748B] shrink-0" />
          </div>
          <div className="font-display text-4xl font-bold tabular-nums text-[#050A38] leading-none tracking-tight">
            {applications.length}
          </div>
          <div className="text-xs text-[#64748B] truncate tabular-nums">
            {interviewApps.length} {interviewApps.length > 1 ? 'entretiens' : 'entretien'} ·{' '}
            {offerApps.length} {offerApps.length > 1 ? 'offres' : 'offre'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => openDashboardTab('credits')}
          className={`bg-white border rounded-2xl p-5 text-left cursor-pointer flex flex-col justify-between gap-4 transition-colors ${FOCUS_RING} ${
            activeSubSummary.hasAny
              ? 'border-emerald-200 hover:border-emerald-300'
              : 'border-[#E1EAF8] hover:border-[#0B56A4]/40'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13.5px] font-medium text-[#475569]">
              {activeSubSummary.hasAny ? 'Mon Pass actif' : 'Crédits modèles'}
            </span>
            {activeSubSummary.hasAny ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                Actif
              </span>
            ) : (
              <ArrowUpRight size={16} className="text-[#64748B] shrink-0" />
            )}
          </div>
          <div className="font-display text-4xl font-bold tabular-nums text-[#050A38] leading-none tracking-tight">
            {activeSubSummary.hasAny && activeSubSummary.primary
              ? `${activeSubSummary.primary.remainingDays}j`
              : creditsBalance}
          </div>
          <div className="text-xs text-[#64748B] truncate tabular-nums">
            {activeSubSummary.hasAny && activeSubSummary.primary
              ? `${activeSubSummary.primary.name} · ${creditsBalance.toLocaleString('fr-FR')} cr. en réserve`
              : `${creditsBalance.toLocaleString('fr-FR')} crédit${creditsBalance > 1 ? 's' : ''} disponible${creditsBalance > 1 ? 's' : ''}`}
          </div>
        </button>
      </div>

      {/* Row 2: Completion Bar Chart + Next Recommended Action */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <section className="lg:col-span-7 bg-white border border-[#E1EAF8] rounded-2xl p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-bold text-[#050A38]">
                {chartMode === 'cv' ? 'Structure du CV actif' : 'Avancement des candidatures'}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {chartMode === 'cv'
                  ? hasAnyCv
                    ? `Aperçu de complétion de « ${activeCv?.docTitle || activeCv?.personal?.fullName || 'Sans titre'} »`
                    : 'Aucun CV créé pour le moment — commencez par créer votre premier CV'
                  : `Répartition par statut sur ${applications.length} candidature${applications.length > 1 ? 's' : ''}`}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#F4F8FF] border border-[#E1EAF8] rounded-lg">
              <button
                type="button"
                onClick={() => setChartMode('cv')}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING} ${
                  chartMode === 'cv'
                    ? 'bg-white text-[#0B56A4] shadow-xs'
                    : 'text-[#64748B] hover:text-[#050A38]'
                }`}
              >
                CV actif
              </button>
              <button
                type="button"
                onClick={() => setChartMode('apps')}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING} ${
                  chartMode === 'apps'
                    ? 'bg-white text-[#0B56A4] shadow-xs'
                    : 'text-[#64748B] hover:text-[#050A38]'
                }`}
              >
                Candidatures
              </button>
            </div>
          </div>

          <div
            className={`grid gap-2.5 sm:gap-3.5 items-end h-[180px] pt-4 ${
              chartMode === 'cv' ? 'grid-cols-7' : 'grid-cols-5'
            }`}
            aria-hidden="true"
          >
            {chartBars.map((bar) => {
              const clampedHeight = bar.pct <= 0 ? 0 : Math.max(4, Math.min(100, bar.pct));
              const fillClass =
                bar.pct >= 80
                  ? 'bg-[#082A73]'
                  : bar.pct >= 40
                    ? 'bg-[#0B56A4]'
                    : bar.pct > 0
                      ? 'bg-[#60A5FA]'
                      : 'bg-[#E1EAF8]';
              const barCount = 'count' in bar ? (bar as { count: number }).count : undefined;

              return (
                <div
                  key={bar.label}
                  className="flex flex-col items-center gap-2 h-full justify-end min-w-0"
                >
                  <span className="font-mono text-[11px] tabular-nums text-[#475569] font-medium">
                    {barCount !== undefined ? `${barCount} (${bar.pct}%)` : `${bar.pct}%`}
                  </span>
                  <div className="w-full max-w-[46px] h-[126px] rounded-lg bg-[#F4F8FF] flex items-end overflow-hidden">
                    <div
                      title={
                        barCount !== undefined
                          ? `${bar.label} : ${barCount} (${bar.pct}%)`
                          : `${bar.label} : ${bar.pct}%`
                      }
                      className={`w-full rounded-t-lg transition-all duration-300 ${fillClass}`}
                      style={{ height: `${clampedHeight}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#64748B] truncate max-w-full">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>

          {chartMode === 'apps' && (
            <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
              <span className="tabular-nums">
                CV complets (100%) : <strong className="text-[#050A38]">{readyCvCount}/{cvList.length}</strong>
              </span>
              <span className="tabular-nums">
                Lettres de motivation : <strong className="text-[#050A38]">{coverLetters.length}</strong>
              </span>
            </div>
          )}

          <table className="sr-only">
            <caption>
              {chartMode === 'cv'
                ? 'Pourcentage de complétion par rubrique du CV actif'
                : 'Répartition des candidatures par statut'}
            </caption>
            <thead>
              <tr>
                <th>Catégorie</th>
                <th>Pourcentage</th>
                {chartMode === 'apps' && <th>Nombre</th>}
              </tr>
            </thead>
            <tbody>
              {chartBars.map((bar) => (
                <tr key={bar.label}>
                  <td>{bar.label}</td>
                  <td>{bar.pct}%</td>
                  {chartMode === 'apps' && (
                    <td>{'count' in bar ? (bar as { count: number }).count : 0}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E1EAF8] rounded-2xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-bold text-[#050A38]">
                  Prochaine étape
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Recommandation selon votre dossier actif
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
                <NextActionIcon size={17} />
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="font-display text-lg font-bold text-[#050A38] leading-snug">
                {nextAction.title}
              </div>
              <p className="text-[13px] text-[#64748B] leading-relaxed">
                {nextAction.meta}
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs text-[#475569]">
                <span>Complétion du CV actif</span>
                <span className="font-mono font-semibold tabular-nums text-[#0B56A4]">
                  {activeDetails.pct}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E7F0FF] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0B56A4] to-[#1D4ED8] transition-all duration-300"
                  style={{ width: `${activeDetails.pct}%` }}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={nextAction.action}
            className={`w-full h-11 rounded-xl bg-[#0B56A4] hover:bg-[#082A73] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <span>{nextAction.cta}</span>
            <ArrowRight size={15} />
          </button>
        </section>
      </div>

      {/* Row 3: Recent CVs + Letters & Applications + Wemantche Quick Studio Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Recent CVs */}
        <section className="lg:col-span-4 bg-white border border-[#E1EAF8] rounded-2xl p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#050A38]">Mes CV récents</h2>
            <button
              type="button"
              onClick={openCreateCvPicker}
              className={`h-8 px-2.5 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[12px] font-semibold text-[#0B56A4] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
            >
              <Plus size={13} />
              <span>Nouveau</span>
            </button>
          </div>

          {filteredCvs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center gap-2">
              <FileText size={20} className="text-[#94A3B8]" />
              <p className="text-xs text-[#64748B]">
                {cvList.length === 0
                  ? 'Aucun CV créé pour le moment.'
                  : 'Aucun CV ne correspond à la recherche.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E1EAF8]">
              {filteredCvs.slice(0, 4).map((doc) => {
                const tpl =
                  CV_TEMPLATES.find((t) => t.id === doc.templateId) || DEFAULT_CV_TEMPLATE;
                const pct = getCompletenessDetails(doc).pct;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => selectCv(doc.id)}
                    className={`w-full flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 text-left hover:bg-[#F4F8FF] -mx-2 px-2 rounded-xl cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: doc.accentOverride || tpl.color.hex }}
                    >
                      <FileText size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-[#050A38] truncate">
                        {doc.docTitle || doc.personal?.fullName || 'Sans titre'}
                      </div>
                      <div className="text-[11.5px] text-[#64748B] truncate font-mono tabular-nums">
                        {tpl.name} · {pct}%
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Letters & Applications */}
        <section className="lg:col-span-4 bg-white border border-[#E1EAF8] rounded-2xl p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#050A38]">
              Lettres &amp; candidatures
            </h2>
            <button
              type="button"
              onClick={() => openDashboardTab('letter')}
              className={`h-8 px-2.5 rounded-lg bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[12px] font-semibold text-[#0B56A4] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING}`}
            >
              <Mail size={13} />
              <span>Lettres</span>
            </button>
          </div>

          {filteredLetters.length === 0 && filteredApps.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center gap-2">
              <Briefcase size={20} className="text-[#94A3B8]" />
              <p className="text-xs text-[#64748B]">
                Rédigez une lettre ou suivez votre première candidature.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E1EAF8]">
              {filteredLetters.slice(0, 2).map((letter) => {
                const layout = getLetterLayoutConfig(letter.layoutStyle);
                return (
                  <button
                    key={`lm-${letter.id}`}
                    type="button"
                    onClick={() => selectLetter(letter.id)}
                    className={`w-full flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-left hover:bg-[#F4F8FF] -mx-2 px-2 rounded-xl cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#050A38] truncate">
                        {letter.docTitle}
                      </div>
                      <div className="text-[11.5px] text-[#64748B] truncate">
                        {layout.shortLabel}
                        {letter.recipient?.company ? ` · ${letter.recipient.company}` : ''}
                      </div>
                    </div>
                    <span className="text-[11.5px] font-semibold text-[#0B56A4] whitespace-nowrap shrink-0">
                      Lettre
                    </span>
                  </button>
                );
              })}

              {filteredApps.slice(0, 2).map((app) => {
                const st = STATUS_LABEL_COLOR[app.status];
                return (
                  <button
                    key={`app-${app.id}`}
                    type="button"
                    onClick={() => openDashboardTab('applications')}
                    className={`w-full flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-left hover:bg-[#F4F8FF] -mx-2 px-2 rounded-xl cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#050A38] truncate">
                        {app.company}
                      </div>
                      <div className="text-[11.5px] text-[#64748B] truncate">
                        {app.role}
                      </div>
                    </div>
                    <span className={`text-[11.5px] font-semibold whitespace-nowrap shrink-0 ${st.colorClass}`}>
                      {st.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Wemantche Quick Actions (replaces unrelated Donezo timer) */}
        <section className="lg:col-span-4 relative overflow-hidden rounded-2xl bg-[#050A38] p-5 text-white flex flex-col justify-between gap-4">
          <div
            aria-hidden="true"
            className="absolute -right-12 -bottom-12 w-44 h-44 rounded-full bg-[#1D4ED8]/30 blur-3xl pointer-events-none"
          />

          <div className="relative z-10">
            <h2 className="text-[15px] font-bold">Accès rapides</h2>
            <p className="text-xs text-white/70 mt-0.5">
              Outils essentiels pour votre dossier de candidature
            </p>
          </div>

          <div className="relative z-10 space-y-2">
            <button
              type="button"
              onClick={() => openCoverLetterForCv(activeCv?.id || cvList[0]?.id || '')}
              className={`w-full h-10 px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-left text-[12.5px] font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Mail size={15} className="text-[#93C5FD] shrink-0" />
                <span className="truncate">Créer une lettre assortie au CV</span>
              </span>
              <ArrowRight size={14} className="text-white/60 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openDashboardTab('ats')}
              className={`w-full h-10 px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-left text-[12.5px] font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Target size={15} className="text-[#93C5FD] shrink-0" />
                <span className="truncate">Analyser mon CV face à une offre</span>
              </span>
              <ArrowRight size={14} className="text-white/60 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openDashboardTab('online-cv')}
              className={`w-full h-10 px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-left text-[12.5px] font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Globe size={15} className="text-[#93C5FD] shrink-0" />
                <span className="truncate">Publier mon CV en ligne</span>
              </span>
              <ArrowRight size={14} className="text-white/60 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openDashboardTab('credits')}
              className={`w-full h-10 px-3.5 rounded-xl bg-[#0B56A4] hover:bg-[#1D4ED8] text-left text-[12.5px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Coins size={15} className="text-white shrink-0" />
                <span className="truncate">Recharger mes crédits (FedaPay)</span>
              </span>
              <ArrowRight size={14} className="text-white/80 shrink-0" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
