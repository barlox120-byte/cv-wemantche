import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileEdit,
  FileText,
  Mail,
  Plus,
  RefreshCw,
  ScanSearch,
  Target,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { formatAiActionDelta } from '../../utils/aiCreditPricing';
import { AtsAnalysisResult, CoverLetterTone } from '../../types/wemantche';
import { computeCvCompleteness } from '../../utils/cvJsonHelpers';
import { apiUrl, parseApiJson, withUserGroqHeaders } from '../../utils/api';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40 focus-visible:ring-offset-1';

function scoreTone(score: number): { bar: string; text: string; label: string } {
  if (score >= 80) {
    return { bar: 'bg-emerald-600', text: 'text-emerald-700', label: 'Très bonne adéquation' };
  }
  if (score >= 60) {
    return { bar: 'bg-[#0057B8]', text: 'text-[#0057B8]', label: 'Adéquation solide' };
  }
  return { bar: 'bg-amber-600', text: 'text-amber-700', label: 'À renforcer avant envoi' };
}

export function ATSAnalyzerView() {
  const {
    cvList,
    activeCv,
    selectCv,
    updateCvById,
    coverLetters,
    activeLetter,
    updateLetterById,
    selectLetter,
    createNewLetter,
    openStudioTab,
    ensureCredits,
    spendCredits,
    getAiActionCost,
    atsPrefill,
    clearAtsPrefill,
    notify,
  } = useWemantche();

  const [selectedCvId, setSelectedCvId] = useState<string>(activeCv?.id || cvList[0]?.id || '');
  const [selectedLetterId, setSelectedLetterId] = useState<string>(() => {
    const linked = activeCv?.id ? coverLetters.find((l) => l.linkedCvId === activeCv.id) : undefined;
    return linked?.id || activeLetter?.id || coverLetters[0]?.id || '';
  });
  const [targetRole, setTargetRole] = useState('');
  const [company, setCompany] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [letterTone, setLetterTone] = useState<CoverLetterTone>('moderne');

  const [analyzing, setAnalyzing] = useState(false);
  const [tailoringLetter, setTailoringLetter] = useState(false);
  const [result, setResult] = useState<AtsAnalysisResult | null>(null);

  const selectedCv = useMemo(
    () => cvList.find((doc) => doc.id === selectedCvId) || cvList[0] || activeCv,
    [cvList, selectedCvId, activeCv]
  );

  const selectedLetter = useMemo(
    () => coverLetters.find((l) => l.id === selectedLetterId) || null,
    [coverLetters, selectedLetterId]
  );

  // Sync when selected CV changes: auto-pick matching linked letter if one exists
  useEffect(() => {
    const exists = cvList.some((c) => c.id === selectedCvId);
    if (!exists && cvList[0]) {
      setSelectedCvId(cvList[0].id);
    }
  }, [cvList, selectedCvId]);

  useEffect(() => {
    const exists = coverLetters.some((l) => l.id === selectedLetterId);
    if (!exists) {
      const linked = coverLetters.find((l) => l.linkedCvId === selectedCvId);
      setSelectedLetterId(linked?.id || coverLetters[0]?.id || '');
    }
  }, [coverLetters, selectedLetterId, selectedCvId]);

  useEffect(() => {
    if (!atsPrefill) return;
    if (atsPrefill.cvId && cvList.some((c) => c.id === atsPrefill.cvId)) {
      setSelectedCvId(atsPrefill.cvId);
      const linked = coverLetters.find((l) => l.linkedCvId === atsPrefill.cvId);
      if (linked) {
        setSelectedLetterId(linked.id);
      }
    }
    setTargetRole(atsPrefill.role || '');
    setCompany(atsPrefill.company || '');
    if (atsPrefill.notes?.trim()) {
      setJobDescription(
        `Poste : ${atsPrefill.role}\nEntreprise : ${atsPrefill.company}${atsPrefill.location ? `\nLieu : ${atsPrefill.location}` : ''}\n\nNotes / extrait de l’offre :\n${atsPrefill.notes.trim()}`
      );
    }
    setResult(null);
    clearAtsPrefill();
  }, [atsPrefill, clearAtsPrefill, coverLetters, cvList]);

  const handleCvChange = (nextCvId: string) => {
    setSelectedCvId(nextCvId);
    const linked = coverLetters.find((l) => l.linkedCvId === nextCvId);
    if (linked) {
      setSelectedLetterId(linked.id);
    }
  };

  const handleCreateLinkedLetter = () => {
    const created = createNewLetter({
      cvId: selectedCv.id,
      company: company.trim() || undefined,
      role: targetRole.trim() || undefined,
      stayOnCurrentTab: true,
    });
    if (!created) return;
    setSelectedLetterId(created.id);
  };

  const cvCompleteness = useMemo(
    () => computeCvCompleteness(selectedCv),
    [selectedCv]
  );

  const letterWordCount = useMemo(() => {
    if (!selectedLetter) return 0;
    const chunks = [
      selectedLetter.content.hook,
      selectedLetter.content.valuePitch,
      selectedLetter.content.companyFit,
      ...(selectedLetter.content.extraParagraphs || []),
      selectedLetter.content.closing,
    ].join(' ');
    return chunks.trim() ? chunks.trim().split(/\s+/).length : 0;
  }, [selectedLetter]);

  const handleRunAnalysis = async () => {
    if (!selectedLetter) {
      notify(
        'Sélectionnez ou créez une lettre de motivation associée à ce CV avant de lancer l’analyse.',
        'error'
      );
      return;
    }
    if (jobDescription.trim().length < 15) {
      notify('Collez le texte complet de l’offre d’emploi.', 'error');
      return;
    }

    const atsCost = getAiActionCost('ai_ats_analysis');
    if (!ensureCredits(atsCost, 'Analyse ATS CV + Lettre')) {
      return;
    }

    setAnalyzing(true);
    try {
      const res = await fetch(apiUrl('/api/ai/ats-analysis'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          cvData: selectedCv,
          coverLetterData: selectedLetter,
          jobDescription: jobDescription.trim(),
          targetRole: targetRole.trim(),
          company: company.trim(),
        }),
      });
      const data = await parseApiJson<AtsAnalysisResult>(
        res,
        'Erreur lors de l’analyse ATS'
      );
      spendCredits(atsCost, 'Analyseur ATS · Audit CV + Lettre', 'ai_ats_analysis');
      setResult(data);
      notify(`Analyse conjointe CV + Lettre terminée (${formatAiActionDelta(atsCost)}).`, 'success');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erreur lors de l’analyse ATS';
      notify(message, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleTailorLetterWithAi = async () => {
    if (!jobDescription.trim() && !targetRole.trim() && !company.trim()) {
      notify('Renseignez l’offre d’emploi, le poste ou l’entreprise cible.', 'error');
      return;
    }

    const letterCost = getAiActionCost('ai_cover_letter');
    if (!ensureCredits(letterCost, 'Rédaction lettre adaptée IA')) {
      return;
    }

    setTailoringLetter(true);
    try {
      let targetLetter = selectedLetter;
      if (!targetLetter) {
        targetLetter = createNewLetter({
          cvId: selectedCv.id,
          company: company.trim() || undefined,
          role: targetRole.trim() || undefined,
          stayOnCurrentTab: true,
        });
        if (!targetLetter) {
          setTailoringLetter(false);
          return;
        }
        setSelectedLetterId(targetLetter.id);
      }

      const res = await fetch(apiUrl('/api/ai/cover-letter'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          cvData: selectedCv,
          targetRole: targetRole.trim() || targetLetter.meta.objectLine,
          company: company.trim() || targetLetter.recipient.company,
          recipientName: targetLetter.recipient.recipientName,
          tone: letterTone,
          jobDescription: jobDescription.trim(),
        }),
      });
      const data = await parseApiJson<{
        objectLine?: string;
        salutation?: string;
        hook?: string;
        valuePitch?: string;
        companyFit?: string;
        closing?: string;
      }>(res, 'Erreur lors de la rédaction IA de la lettre');

      spendCredits(letterCost, 'Analyseur ATS · Rédaction lettre IA', 'ai_cover_letter');
      updateLetterById(targetLetter.id, (prev) => ({
        ...prev,
        linkedCvId: selectedCv.id,
        tone: letterTone,
        recipient: {
          ...prev.recipient,
          company: company.trim() || prev.recipient.company,
        },
        meta: {
          ...prev.meta,
          objectLine: data.objectLine || prev.meta.objectLine,
        },
        content: {
          ...prev.content,
          salutation: data.salutation || prev.content.salutation,
          hook: data.hook || prev.content.hook,
          valuePitch: data.valuePitch || prev.content.valuePitch,
          companyFit: data.companyFit || prev.content.companyFit,
          closing: data.closing || prev.content.closing,
        },
      }));
      notify('Lettre de motivation adaptée à l’offre. Relancez l’analyse pour vérifier votre score.', 'success');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erreur lors de l’adaptation IA';
      notify(message, 'error');
    } finally {
      setTailoringLetter(false);
    }
  };

  const handleAddKeywordToCv = (keyword: string) => {
    const clean = keyword.trim();
    if (!clean) return;
    const alreadyExists = selectedCv.skills.some(
      (s) => s.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (alreadyExists) {
      notify(`« ${clean} » figure déjà dans les compétences du CV.`, 'info');
      return;
    }
    updateCvById(selectedCv.id, (prev) => ({
      ...prev,
      hiddenSections: prev.hiddenSections.filter((s) => s !== 'skills'),
      sectionOrder: prev.sectionOrder.includes('skills')
        ? prev.sectionOrder
        : [...prev.sectionOrder, 'skills'],
      skills: [
        ...prev.skills,
        { id: `sk_${Date.now().toString(36)}`, name: clean, level: 4 },
      ],
    }));
    setResult((prev) =>
      prev
        ? {
            ...prev,
            cvKeywordsMatched: [...prev.cvKeywordsMatched, clean],
            missingKeywords: prev.missingKeywords.filter(
              (kw) => kw.toLowerCase() !== clean.toLowerCase()
            ),
          }
        : prev
    );
    notify(`Compétence « ${clean} » ajoutée au CV.`, 'success');
  };

  const toneMeta = result ? scoreTone(result.atsScore) : null;

  return (
    <div className="space-y-6">
      {/* CONFIGURATION: DUO (CV + LETTRE) & OFFRE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Required Pair Selection */}
        <section
          aria-label="Documents analysés"
          className="lg:col-span-5 bg-white border border-[#DCE7F0] rounded-2xl p-5 space-y-5"
        >
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#0B1F33]">
              1. Dossier de candidature
            </h2>
            <p className="text-xs text-[#5B7083]">
              L&apos;analyse ATS vérifie votre CV et votre lettre de motivation ensemble.
            </p>
          </div>

          {/* CV Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ats-cv-select"
                className="text-xs font-semibold text-[#0B1F33] inline-flex items-center gap-1.5"
              >
                <FileText size={14} className="text-[#0057B8]" />
                <span>CV analysé</span>
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
                {cvCompleteness}% complet
              </span>
            </div>
            <select
              id="ats-cv-select"
              value={selectedCv.id}
              onChange={(e) => handleCvChange(e.target.value)}
              className={`w-full h-10 px-3 text-xs font-medium text-[#0B1F33] bg-[#F8FAFC] border border-[#DCE7F0] rounded-xl cursor-pointer ${FOCUS_RING}`}
            >
              {cvList.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.docTitle || doc.personal.fullName || 'CV sans titre'}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-between text-[11px] text-[#5B7083]">
              <span className="truncate">
                {selectedCv.personal.title || 'Titre du profil non renseigné'}
              </span>
              <button
                type="button"
                onClick={() => {
                  selectCv(selectedCv.id);
                  openStudioTab('editor');
                }}
                className="text-[#0057B8] hover:underline font-semibold whitespace-nowrap shrink-0 ml-2 cursor-pointer"
              >
                Ouvrir le CV
              </button>
            </div>
          </div>

          <div className="border-t border-[#E2E8F0]" />

          {/* Cover Letter Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ats-letter-select"
                className="text-xs font-semibold text-[#0B1F33] inline-flex items-center gap-1.5"
              >
                <Mail size={14} className="text-[#0057B8]" />
                <span>Lettre de motivation</span>
              </label>
              {selectedLetter && (
                <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
                  {letterWordCount} mots
                </span>
              )}
            </div>

            {coverLetters.length > 0 ? (
              <select
                id="ats-letter-select"
                value={selectedLetterId}
                onChange={(e) => setSelectedLetterId(e.target.value)}
                className={`w-full h-10 px-3 text-xs font-medium text-[#0B1F33] bg-[#F8FAFC] border border-[#DCE7F0] rounded-xl cursor-pointer ${FOCUS_RING}`}
              >
                {coverLetters.map((letter) => (
                  <option key={letter.id} value={letter.id}>
                    {letter.docTitle}
                    {letter.linkedCvId === selectedCv.id ? ' (liée au CV)' : ''}
                  </option>
                ))}
              </select>
            ) : (
              <div className="p-3 rounded-xl bg-[#F4F8FC] border border-dashed border-[#DCE7F0] text-xs text-[#5B7083]">
                Aucune lettre enregistrée pour ce CV. Créez-en une pour lancer l&apos;analyse complète.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleCreateLinkedLetter}
                className={`h-8 px-2.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Plus size={13} />
                <span>Nouvelle lettre assortie</span>
              </button>

              {selectedLetter && (
                <button
                  type="button"
                  onClick={() => selectLetter(selectedLetter.id)}
                  className="text-[11px] text-[#0057B8] hover:underline font-semibold whitespace-nowrap cursor-pointer"
                >
                  Ouvrir la lettre
                </button>
              )}
            </div>
          </div>

          {/* Tone & Quick AI Letter Sync */}
          <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5B7083]">
                Ton pour adapter la lettre
              </span>
              <select
                aria-label="Ton de la lettre"
                value={letterTone}
                onChange={(e) => setLetterTone(e.target.value as CoverLetterTone)}
                className={`h-8 px-2 text-xs font-medium bg-[#F8FAFC] border border-[#DCE7F0] rounded-lg text-[#0B1F33] cursor-pointer ${FOCUS_RING}`}
              >
                <option value="moderne">Moderne</option>
                <option value="formel">Formel</option>
                <option value="percutant">Percutant</option>
                <option value="academique">Académique</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleTailorLetterWithAi}
              disabled={tailoringLetter}
              className={`w-full h-9 px-3 rounded-xl border border-[#DCE7F0] bg-[#F4F8FC] hover:bg-[#EAF2F8] text-xs font-semibold text-[#0B1F33] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
            >
              {tailoringLetter ? (
                <RefreshCw size={13} className="animate-spin text-[#0057B8]" />
              ) : (
                <ScanSearch size={13} className="text-[#0057B8]" />
              )}
              <span>
                {tailoringLetter
                  ? 'Adaptation de la lettre…'
                  : 'Adapter la lettre à l’offre (IA)'}
              </span>
            </button>
          </div>
        </section>

        {/* Right: Job Offer Input */}
        <section
          aria-label="Offre d'emploi ciblée"
          className="lg:col-span-7 bg-white border border-[#DCE7F0] rounded-2xl p-5 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#0B1F33]">
              2. Offre d&apos;emploi ciblée
            </h2>
            <p className="text-xs text-[#5B7083]">
              Collez l&apos;annonce complète pour mesurer le score du CV, de la lettre et leur cohérence.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ats-target-role"
                className="block text-xs font-medium text-[#5B7083] mb-1"
              >
                Poste visé (optionnel)
              </label>
              <input
                id="ats-target-role"
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Ex. Chef de projet digital"
                className={`w-full h-10 px-3 text-sm bg-white border border-[#DCE7F0] rounded-xl text-[#0B1F33] placeholder:text-[#94A3B8] focus:border-[#0057B8] ${FOCUS_RING}`}
              />
            </div>
            <div>
              <label
                htmlFor="ats-target-company"
                className="block text-xs font-medium text-[#5B7083] mb-1"
              >
                Entreprise (optionnel)
              </label>
              <input
                id="ats-target-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Ex. Orange, MTN, Deloitte…"
                className={`w-full h-10 px-3 text-sm bg-white border border-[#DCE7F0] rounded-xl text-[#0B1F33] placeholder:text-[#94A3B8] focus:border-[#0057B8] ${FOCUS_RING}`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ats-job-desc-main"
              className="block text-xs font-medium text-[#5B7083] mb-1"
            >
              Texte de l&apos;offre d&apos;emploi
            </label>
            <textarea
              id="ats-job-desc-main"
              rows={8}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Collez ici les missions, compétences techniques, soft skills et critères demandés dans l'offre…"
              className={`w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCE7F0] rounded-xl text-[#0B1F33] placeholder:text-[#94A3B8] focus:border-[#0057B8] resize-y ${FOCUS_RING}`}
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="text-xs text-[#5B7083] truncate">
              Duo prêt :{' '}
              <strong className="text-[#0B1F33]">
                {selectedCv.docTitle || 'CV'}
              </strong>
              {' + '}
              <strong className={selectedLetter ? 'text-[#0B1F33]' : 'text-amber-700'}>
                {selectedLetter ? selectedLetter.docTitle : 'Lettre manquante'}
              </strong>
            </div>

            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={analyzing}
              className={`h-10 px-5 rounded-xl bg-[#0057B8] hover:bg-[#063B73] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
            >
              {analyzing ? (
                <RefreshCw size={15} className="animate-spin" />
              ) : (
                <Target size={15} />
              )}
              <span>
                {analyzing ? 'Analyse en cours…' : 'Analyser CV + Lettre'}
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* RESULTS SECTION */}
      {result && toneMeta && (
        <div className="space-y-5">
          {/* Score Overview */}
          <section
            aria-label="Synthèse du score ATS"
            className="bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
              <div className="space-y-1 max-w-2xl">
                <div className={`text-xs font-semibold ${toneMeta.text}`}>
                  {toneMeta.label}
                </div>
                <h2 className="text-lg font-bold text-[#0B1F33]">
                  Diagnostic global CV + Lettre de motivation
                </h2>
                <p className="text-sm text-[#5B7083] leading-relaxed">
                  {result.summary}
                </p>
              </div>
              <div className="shrink-0 md:text-right">
                <div className={`text-4xl font-extrabold font-mono tabular-nums ${toneMeta.text}`}>
                  {result.atsScore}%
                </div>
                <div className="text-xs text-[#5B7083]">Score ATS combiné</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {[
                { label: 'Score CV', value: result.cvScore, hint: 'Mots-clés & structure' },
                { label: 'Score Lettre', value: result.letterScore, hint: 'Pertinence & accroche' },
                {
                  label: 'Cohérence dossier',
                  value: result.alignmentScore,
                  hint: 'CV ↔ Lettre ↔ Offre',
                },
              ].map((metric) => {
                const mTone = scoreTone(metric.value);
                return (
                  <div key={metric.label} className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0B1F33]">
                        {metric.label}
                      </span>
                      <span className="text-sm font-bold font-mono tabular-nums text-[#0B1F33]">
                        {metric.value}%
                      </span>
                    </div>
                    <div className="h-2 bg-[#EAF2F8] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${mTone.bar}`}
                        style={{ width: `${metric.value}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-[#5B7083]">{metric.hint}</div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Keywords Matrix */}
          <section
            aria-label="Mots-clés analysés"
            className="bg-white border border-[#DCE7F0] rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-[#0B1F33]">
                Présents dans le CV ({result.cvKeywordsMatched.length})
              </h3>
              {result.cvKeywordsMatched.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {result.cvKeywordsMatched.map((kw, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#5B7083]">Aucun mot-clé détecté.</p>
              )}
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-[#0B1F33]">
                Présents dans la lettre ({result.letterKeywordsMatched.length})
              </h3>
              {result.letterKeywordsMatched.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {result.letterKeywordsMatched.map((kw, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 text-xs text-[#0057B8] bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#5B7083]">Aucun mot-clé spécifique relevé.</p>
              )}
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-amber-800">
                Manquants à intégrer ({result.missingKeywords.length})
              </h3>
              {result.missingKeywords.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {result.missingKeywords.map((kw, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleAddKeywordToCv(kw)}
                      title="Ajouter cette compétence au CV sélectionné"
                      className="px-2.5 py-1 text-xs text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>{kw}</span>
                      <Plus size={11} />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-emerald-700">
                  Les mots-clés essentiels de l&apos;annonce sont couverts.
                </p>
              )}
              {result.missingKeywords.length > 0 && (
                <p className="text-[11px] text-[#5B7083]">
                  Cliquez sur un mot-clé pour l&apos;ajouter aux compétences du CV (uniquement si vous le maîtrisez).
                </p>
              )}
            </div>
          </section>

          {/* Split Action Plans: CV vs Letter */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white border border-[#DCE7F0] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0B1F33] inline-flex items-center gap-2">
                  <FileEdit size={15} className="text-[#0057B8]" />
                  <span>Optimisations pour le CV</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    selectCv(selectedCv.id);
                    openStudioTab('editor');
                  }}
                  className="text-xs font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Ouvrir le Studio</span>
                  <ArrowRight size={12} />
                </button>
              </div>
              <ul className="space-y-2.5 text-xs text-[#334155]">
                {(result.cvRecommendations.length > 0
                  ? result.cvRecommendations
                  : result.recommendations
                ).map((rec, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <AlertTriangle
                      size={13}
                      className="text-[#0057B8] shrink-0 mt-0.5"
                    />
                    <span className="leading-relaxed">{rec}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-white border border-[#DCE7F0] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0B1F33] inline-flex items-center gap-2">
                  <Mail size={15} className="text-[#0057B8]" />
                  <span>Optimisations pour la lettre</span>
                </h3>
                {selectedLetter && (
                  <button
                    type="button"
                    onClick={() => selectLetter(selectedLetter.id)}
                    className="text-xs font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Éditer la lettre</span>
                    <ArrowRight size={12} />
                  </button>
                )}
              </div>
              <ul className="space-y-2.5 text-xs text-[#334155]">
                {result.letterRecommendations.length > 0 ? (
                  result.letterRecommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <AlertTriangle
                        size={13}
                        className="text-[#0057B8] shrink-0 mt-0.5"
                      />
                      <span className="leading-relaxed">{rec}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-[#5B7083]">
                    La lettre est bien alignée avec l&apos;offre analysée.
                  </li>
                )}
              </ul>
            </section>
          </div>

          {/* Strengths & Vigilance */}
          {(result.strengths.length > 0 || result.weaknesses.length > 0) && (
            <section className="bg-white border border-[#DCE7F0] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="space-y-2.5">
                <h3 className="font-bold text-emerald-700">
                  Points forts du dossier
                </h3>
                <ul className="space-y-2">
                  {result.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2 text-[#0B1F33]">
                      <CheckCircle2
                        size={14}
                        className="text-emerald-600 shrink-0 mt-0.5"
                      />
                      <span className="leading-relaxed">{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2.5">
                <h3 className="font-bold text-amber-800">
                  Points de vigilance
                </h3>
                <ul className="space-y-2">
                  {result.weaknesses.map((w, i) => (
                    <li key={i} className="flex items-start gap-2 text-[#334155]">
                      <AlertTriangle
                        size={14}
                        className="text-amber-600 shrink-0 mt-0.5"
                      />
                      <span className="leading-relaxed">{w}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
