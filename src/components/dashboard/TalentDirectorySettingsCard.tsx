import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Users,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import type {
  OnlineCVRecord,
  TalentAvailabilityStatus,
  TalentWorkMode,
} from '../../types/wemantche';
import {
  TALENT_AVAILABILITY_OPTIONS,
  TALENT_SECTORS,
  TALENT_WORK_MODE_OPTIONS,
  normalizeAvailabilityStatus,
  normalizeExperienceYears,
  normalizeWorkModes,
} from '../../utils/talentDirectory';
import { dedupeOnlineCvsByCvId } from '../../utils/portfolioUnified';
import { resolvePortfolioTheme } from '../../data/portfolioTemplates';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

export function TalentDirectorySettingsCard() {
  const {
    cvList,
    activeCv,
    listOnlineCvs,
    saveOnlineCv,
    openDashboardTab,
    hasActiveOnlineCvSubscription,
    setRoute,
    notify,
  } = useWemantche();

  const listOnlineCvsRef = useRef(listOnlineCvs);
  listOnlineCvsRef.current = listOnlineCvs;

  const [onlineCvs, setOnlineCvs] = useState<OnlineCVRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [selectedCvId, setSelectedCvId] = useState<string>('');
  const [isOpenToWork, setIsOpenToWork] = useState<boolean>(false);
  const [availabilityStatus, setAvailabilityStatus] =
    useState<TalentAvailabilityStatus>('immediate');
  const [preferredWorkModes, setPreferredWorkModes] = useState<TalentWorkMode[]>([]);
  const [experienceYearsInput, setExperienceYearsInput] = useState<string>('');
  const [targetSector, setTargetSector] = useState<string>('');
  const [salaryExpectation, setSalaryExpectation] = useState<string>('');

  const applyRecordToForm = useCallback((record: OnlineCVRecord | undefined) => {
    if (!record) {
      setIsOpenToWork(false);
      setAvailabilityStatus('immediate');
      setPreferredWorkModes([]);
      setExperienceYearsInput('');
      setTargetSector('');
      setSalaryExpectation('');
      return;
    }
    setIsOpenToWork(Boolean(record.isOpenToWork));
    setAvailabilityStatus(normalizeAvailabilityStatus(record.availabilityStatus));
    setPreferredWorkModes(normalizeWorkModes(record.preferredWorkModes));
    setExperienceYearsInput(
      record.experienceYears !== null && record.experienceYears !== undefined
        ? String(record.experienceYears)
        : ''
    );
    setTargetSector(record.targetSector || '');
    setSalaryExpectation(record.salaryExpectation || '');
  }, []);

  const loadOnlineCvs = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const raw = await listOnlineCvsRef.current();
      const deduped = dedupeOnlineCvsByCvId(raw);
      setOnlineCvs(deduped);
      setSelectedCvId((prev) => {
        if (prev && deduped.some((item) => item.cvId === prev)) {
          return prev;
        }
        if (activeCv?.id && deduped.some((item) => item.cvId === activeCv.id)) {
          return activeCv.id;
        }
        return deduped[0]?.cvId || '';
      });
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger vos préférences d’annuaire.'
      );
    } finally {
      setLoading(false);
    }
  }, [activeCv?.id]);

  useEffect(() => {
    void loadOnlineCvs();
  }, [loadOnlineCvs]);

  const selectedOnline = useMemo(
    () => onlineCvs.find((item) => item.cvId === selectedCvId) || onlineCvs[0] || null,
    [onlineCvs, selectedCvId]
  );

  const matchingCvDoc = useMemo(() => {
    if (!selectedOnline) return null;
    return cvList.find((c) => c.id === selectedOnline.cvId) || null;
  }, [cvList, selectedOnline]);

  useEffect(() => {
    applyRecordToForm(selectedOnline || undefined);
  }, [selectedOnline, applyRecordToForm]);

  const toggleWorkMode = (mode: TalentWorkMode) => {
    setPreferredWorkModes((prev) =>
      prev.includes(mode) ? prev.filter((item) => item !== mode) : [...prev, mode]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOnline) return;
    if (!hasActiveOnlineCvSubscription) {
      notify(
        'Un Pass Portfolio 30j ou Pass Recherche 90j actif est requis pour modifier votre visibilité dans l’annuaire.',
        'error'
      );
      openDashboardTab('credits');
      return;
    }
    if (!matchingCvDoc) {
      notify(
        'Le document CV associé est introuvable dans cet espace. Ouvrez « CV en ligne » pour le synchroniser.',
        'error'
      );
      return;
    }

    const parsedExp =
      experienceYearsInput.trim() === ''
        ? null
        : normalizeExperienceYears(experienceYearsInput.trim());

    if (experienceYearsInput.trim() !== '' && parsedExp === null) {
      notify('Indiquez un nombre d’années d’expérience compris entre 0 et 50.', 'error');
      return;
    }

    setSaving(true);
    try {
      const selectedTheme = resolvePortfolioTheme(matchingCvDoc);
      const snapshotWithPortfolio = {
        ...matchingCvDoc,
        portfolioTheme: selectedTheme,
        portfolioData: matchingCvDoc.portfolioData
          ? { ...matchingCvDoc.portfolioData, themeId: selectedTheme }
          : undefined,
      };

      const saved = await saveOnlineCv({
        cv: snapshotWithPortfolio,
        slug: selectedOnline.slug,
        isPublic: selectedOnline.isPublic,
        showContact: selectedOnline.showContact,
        allowPdfDownload: selectedOnline.allowPdfDownload,
        isOpenToWork: selectedOnline.isPublic ? isOpenToWork : false,
        availabilityStatus,
        preferredWorkModes,
        experienceYears: parsedExp,
        targetSector: targetSector.trim() || null,
        salaryExpectation: salaryExpectation.trim() || null,
      });

      setOnlineCvs((prev) =>
        dedupeOnlineCvsByCvId([saved, ...prev.filter((item) => item.cvId !== saved.cvId)])
      );
      applyRecordToForm(saved);

      notify(
        saved.isPublic && saved.isOpenToWork
          ? 'Votre profil est maintenant visible dans l’annuaire Talents.'
          : 'Vos préférences d’annuaire Talents ont été enregistrées (profil masqué).',
        'success'
      );
    } catch (err: unknown) {
      notify(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer vos préférences d’annuaire.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const isVisibleInDirectory = Boolean(selectedOnline?.isPublic && isOpenToWork);

  return (
    <section
      aria-labelledby="settings-talent-directory-heading"
      className="lg:col-span-12 bg-white p-5 sm:p-6 rounded-2xl border border-[#E1EAF8] space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E1EAF8]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
            <Users size={18} />
          </div>
          <div className="min-w-0">
            <h2
              id="settings-talent-directory-heading"
              className="text-sm font-bold text-[#050A38]"
            >
              Annuaire Talents &amp; Visibilité recruteurs
            </h2>
            <p className="text-xs text-[#64748B]">
              Contrôle opt-in (désactivé par défaut) : choisissez d’apparaître ou non dans la recherche entreprises.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setRoute('talents');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`h-8 px-3 rounded-lg border border-[#E1EAF8] bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-[#0B56A4] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <ExternalLink size={13} />
          <span>Voir l’annuaire Talents</span>
        </button>
      </div>

      {loading ? (
        <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#64748B]">
          <Loader2 size={15} className="animate-spin text-[#0B56A4]" />
          <span>Chargement de vos préférences d’annuaire…</span>
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="p-4 rounded-lg border border-red-200 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadOnlineCvs()}
            className={`h-8 px-3 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${FOCUS_RING}`}
          >
            <RefreshCw size={13} />
            <span>Réessayer</span>
          </button>
        </div>
      ) : !selectedOnline ? (
        <div className="p-4 sm:p-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-semibold text-[#050A38]">
              Aucun CV en ligne publié pour le moment
            </p>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Publiez d’abord un CV dans l’onglet « CV en ligne » pour activer votre visibilité dans l’annuaire Talents et renseigner votre disponibilité.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openDashboardTab('online-cv')}
            className={`h-9 px-4 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Globe size={14} />
            <span>Ouvrir CV en ligne</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">
          {/* CV selection & publication status */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            {onlineCvs.length > 1 ? (
              <div className="space-y-1.5 flex-1 max-w-md">
                <label
                  htmlFor="settings-talent-cv-select"
                  className="block text-xs font-semibold text-[#050A38]"
                >
                  CV en ligne concerné
                </label>
                <select
                  id="settings-talent-cv-select"
                  value={selectedOnline.cvId}
                  onChange={(e) => setSelectedCvId(e.target.value)}
                  className={`w-full h-10 px-3 text-sm bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
                >
                  {onlineCvs.map((item) => (
                    <option key={item.cvId} value={item.cvId}>
                      {item.title} ({item.slug})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-semibold text-[#050A38] truncate">
                  {selectedOnline.title}
                </div>
                <div className="text-[11px] font-mono text-[#64748B] truncate">
                  /?cv={selectedOnline.slug}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-medium">
              {selectedOnline.isPublic ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                  <Globe size={12} />
                  <span>CV public</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#475569] bg-[#F1F5F9] border border-[#E2E8F0] px-2.5 py-1 rounded-lg">
                  <Lock size={12} />
                  <span>CV privé</span>
                </span>
              )}

              <button
                type="button"
                onClick={() => openDashboardTab('online-cv')}
                className="text-xs font-semibold text-[#0B56A4] hover:underline cursor-pointer px-1"
              >
                Gérer le lien
              </button>
            </div>
          </div>

          {/* Opt-in switch */}
          <div className="rounded-xl border border-[#DCE7F0] bg-[#F8FAFF] p-4 space-y-4">
            <label
              className={`flex items-start gap-3 ${
                selectedOnline.isPublic ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
              }`}
            >
              <input
                type="checkbox"
                checked={isVisibleInDirectory}
                disabled={!selectedOnline.isPublic}
                onChange={(e) => setIsOpenToWork(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0B56A4] shrink-0"
              />
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-[#050A38]">
                  Afficher mon profil dans l’annuaire Talents
                </div>
                <p className="text-[11px] text-[#64748B] leading-relaxed">
                  {selectedOnline.isPublic
                    ? 'Les entreprises peuvent découvrir votre parcours, vos compétences et vous envoyer un message via le formulaire sécurisé. Votre e-mail et votre téléphone ne sont jamais affichés publiquement dans l’annuaire.'
                    : 'Votre CV en ligne est actuellement privé. Activez son accès public dans « CV en ligne » avant d’apparaître dans l’annuaire.'}
                </p>
              </div>
            </label>

            {isVisibleInDirectory && (
              <div className="pt-4 border-t border-[#E1EAF8] grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-talent-availability"
                    className="block text-xs font-semibold text-[#050A38]"
                  >
                    Disponibilité
                  </label>
                  <select
                    id="settings-talent-availability"
                    value={availabilityStatus}
                    onChange={(e) =>
                      setAvailabilityStatus(e.target.value as TalentAvailabilityStatus)
                    }
                    className={`w-full h-10 px-3 rounded-lg border border-[#DCE7F0] bg-white text-sm text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
                  >
                    {TALENT_AVAILABILITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-talent-sector"
                    className="block text-xs font-semibold text-[#050A38]"
                  >
                    Secteur d’activité
                  </label>
                  <select
                    id="settings-talent-sector"
                    value={targetSector}
                    onChange={(e) => setTargetSector(e.target.value)}
                    className={`w-full h-10 px-3 rounded-lg border border-[#DCE7F0] bg-white text-sm text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
                  >
                    <option value="">Sélectionner un secteur…</option>
                    {TALENT_SECTORS.map((sector) => (
                      <option key={sector} value={sector}>
                        {sector}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-talent-exp"
                    className="block text-xs font-semibold text-[#050A38]"
                  >
                    Années d’expérience
                  </label>
                  <input
                    id="settings-talent-exp"
                    type="number"
                    min={0}
                    max={50}
                    value={experienceYearsInput}
                    onChange={(e) => setExperienceYearsInput(e.target.value)}
                    placeholder="Ex. 4"
                    className={`w-full h-10 px-3 rounded-lg border border-[#DCE7F0] bg-white text-sm text-[#050A38] font-mono tabular-nums focus:border-[#0B56A4] ${FOCUS_RING}`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-talent-salary"
                    className="block text-xs font-semibold text-[#050A38]"
                  >
                    Prétentions salariales (optionnel)
                  </label>
                  <input
                    id="settings-talent-salary"
                    type="text"
                    maxLength={80}
                    value={salaryExpectation}
                    onChange={(e) => setSalaryExpectation(e.target.value)}
                    placeholder="Ex. 500 000 FCFA / mois"
                    className={`w-full h-10 px-3 rounded-lg border border-[#DCE7F0] bg-white text-sm text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <span className="block text-xs font-semibold text-[#050A38]">
                    Modes de travail souhaités
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {TALENT_WORK_MODE_OPTIONS.map((opt) => {
                      const active = preferredWorkModes.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleWorkMode(opt.value)}
                          aria-pressed={active}
                          className={`h-9 px-3.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${FOCUS_RING} ${
                            active
                              ? 'bg-[#E7F0FF] border-[#0B56A4]/50 text-[#0B56A4]'
                              : 'bg-white border-[#DCE7F0] text-[#475569] hover:bg-[#F4F8FF]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {!hasActiveOnlineCvSubscription && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span>
                Activez un Pass Portfolio 30j ou Pass Recherche 90j pour apparaître dans l’annuaire Talents.
              </span>
              <button
                type="button"
                onClick={() => openDashboardTab('credits')}
                className="font-semibold underline cursor-pointer shrink-0"
              >
                Voir les Pass
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              disabled={saving || !selectedOnline.isPublic || !hasActiveOnlineCvSubscription}
              className={`h-9 px-4 bg-[#0B56A4] hover:bg-[#082A73] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{saving ? 'Enregistrement…' : 'Enregistrer la visibilité'}</span>
            </button>

            <span className="text-[11px] text-[#64748B]">
              {isVisibleInDirectory && hasActiveOnlineCvSubscription
                ? 'Profil actuellement activé pour la recherche recruteurs.'
                : 'Profil masqué de l’annuaire Talents (désactivé par défaut).'}
            </span>
          </div>
        </form>
      )}
    </section>
  );
}
