import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CVDocument, ImportedStructuredCvPayload } from '../../types/wemantche';
import {
  applyStructuredJsonToCv,
  cvDocumentToStructuredJson,
  parseStructuredJsonString,
} from '../../utils/cvJsonHelpers';
import { apiUrl, parseApiJson, withUserGroqHeaders } from '../../utils/api';
import { useWemantche } from '../../context/WemantcheContext';
import { formatAiActionDelta } from '../../utils/aiCreditPricing';

type AiJsonMode = 'create' | 'tailor' | 'enrich';

interface StudioAIJsonPanelProps {
  activeCv: CVDocument;
  setActiveCv: (updater: CVDocument | ((prev: CVDocument) => CVDocument)) => void;
  notify: (text: string, kind?: 'info' | 'success' | 'error') => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40 focus-visible:ring-offset-1';

const MODE_OPTIONS: { id: AiJsonMode; label: string; hint: string }[] = [
  {
    id: 'create',
    label: 'Notes',
    hint: 'Collez un texte libre, un résumé LinkedIn ou vos expériences en vrac : l’IA remplit le JSON complet.',
  },
  {
    id: 'tailor',
    label: 'Offre cible',
    hint: 'Optimise la formulation et la mise en avant de vos expériences réelles selon une annonce cible.',
  },
  {
    id: 'enrich',
    label: 'Enrichir',
    hint: 'Reformule avec des verbes d’action et intègre vos nouvelles consignes dans le JSON existant.',
  },
];

export function StudioAIJsonPanel({
  activeCv,
  setActiveCv,
  notify,
}: StudioAIJsonPanelProps) {
  const { ensureCredits, spendCredits, getAiActionCost } = useWemantche();
  const [aiMode, setAiMode] = useState<AiJsonMode>('create');
  const [prompt, setPrompt] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [generating, setGenerating] = useState(false);

  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify(cvDocumentToStructuredJson(activeCv), null, 2)
  );
  const [isDirty, setIsDirty] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastAiReport, setLastAiReport] = useState<{
    summary: string;
    changesApplied: string[];
  } | null>(null);
  const [previousSnapshot, setPreviousSnapshot] = useState<CVDocument | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync JSON text when switching CV document (unless user has unsaved edits)
  useEffect(() => {
    setJsonText(JSON.stringify(cvDocumentToStructuredJson(activeCv), null, 2));
    setIsDirty(false);
    setPreviousSnapshot(null);
    setLastAiReport(null);
  }, [activeCv.id]);

  // Keep JSON live-aligned if CV updates externally while editor is clean
  useEffect(() => {
    if (!isDirty) {
      setJsonText(JSON.stringify(cvDocumentToStructuredJson(activeCv), null, 2));
    }
  }, [activeCv, isDirty]);

  const validation = useMemo(
    () => parseStructuredJsonString(jsonText),
    [jsonText]
  );

  const statsLabel = useMemo(() => {
    if (!validation.ok) return null;
    const p = validation.payload;
    return `${p.experiences.length} exp. · ${p.education.length} form. · ${p.skills.length} comp.`;
  }, [validation]);

  const handleGenerateAiJson = async () => {
    if (aiMode === 'create' && prompt.trim().length < 15) {
      notify('Décrivez votre parcours ou collez vos notes (minimum 15 caractères).', 'error');
      return;
    }
    if (aiMode === 'tailor' && jobDescription.trim().length < 15 && prompt.trim().length < 10) {
      notify('Collez l’offre d’emploi cible ou ajoutez vos consignes.', 'error');
      return;
    }

    const generateCost = getAiActionCost('ai_studio_generate');
    if (!ensureCredits(generateCost, 'Génération JSON CV IA')) {
      return;
    }
    setGenerating(true);
    try {
      const currentPayload = validation.ok
        ? validation.payload
        : cvDocumentToStructuredJson(activeCv);

      const res = await fetch(apiUrl('/api/ai/fill-cv-json'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          mode: aiMode,
          prompt: prompt.trim(),
          jobDescription: jobDescription.trim(),
          currentCv: aiMode === 'create' ? undefined : currentPayload,
        }),
      });
      const data = await parseApiJson<{
        structuredCv: ImportedStructuredCvPayload;
        summary?: string;
        changesApplied?: string[];
      }>(res, 'Erreur lors de la génération IA du JSON');

      const formatted = JSON.stringify(data.structuredCv, null, 2);
      const parsedCheck = parseStructuredJsonString(formatted);
      if (!parsedCheck.ok) {
        notify(parsedCheck.error, 'error');
        return;
      }

      spendCredits(generateCost, 'Studio AI · Génération JSON CV IA', 'ai_studio_generate');
      setPreviousSnapshot(activeCv);
      setActiveCv((prev) => applyStructuredJsonToCv(prev, parsedCheck.payload));
      setJsonText(formatted);
      setIsDirty(false);
      setLastAiReport({
        summary: data.summary || 'CV rempli et mis à jour via JSON.',
        changesApplied: Array.isArray(data.changesApplied)
          ? data.changesApplied
          : [],
      });
      notify(`CV rempli par l’IA et aperçu A4 mis à jour (${formatAiActionDelta(generateCost)}).`, 'success');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erreur lors de la génération IA';
      notify(message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleApplyManualJson = () => {
    if (!validation.ok) {
      notify(validation.error, 'error');
      return;
    }
    setPreviousSnapshot(activeCv);
    setActiveCv((prev) => applyStructuredJsonToCv(prev, validation.payload));
    setJsonText(JSON.stringify(validation.payload, null, 2));
    setIsDirty(false);
    notify('JSON appliqué au CV et à l’aperçu A4.', 'success');
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(jsonText);
      setJsonText(JSON.stringify(parsed, null, 2));
      notify('JSON formaté.', 'info');
    } catch {
      notify('Corrigez la syntaxe JSON avant de formater.', 'error');
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      notify('JSON copié dans le presse-papiers.', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Impossible de copier automatiquement.', 'error');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeCv.personal.fullName || 'cv-wemantche')
      .toLowerCase()
      .replace(/\s+/g, '-')}-studio-ia.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Fichier JSON exporté.', 'success');
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const check = parseStructuredJsonString(raw);
      if (!check.ok) {
        notify(check.error, 'error');
        return;
      }
      setPreviousSnapshot(activeCv);
      setActiveCv((prev) => applyStructuredJsonToCv(prev, check.payload));
      setJsonText(JSON.stringify(check.payload, null, 2));
      setIsDirty(false);
      notify('Fichier JSON importé et appliqué au CV.', 'success');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRestoreSnapshot = () => {
    if (!previousSnapshot) return;
    setActiveCv(previousSnapshot);
    setJsonText(
      JSON.stringify(cvDocumentToStructuredJson(previousSnapshot), null, 2)
    );
    setPreviousSnapshot(null);
    setLastAiReport(null);
    setIsDirty(false);
    notify('Version précédente du CV rétablie.', 'info');
  };

  const activeModeMeta =
    MODE_OPTIONS.find((m) => m.id === aiMode) || MODE_OPTIONS[0];

  return (
    <div className="space-y-6">
      {/* SECTION 1: ASSISTANT IA -> JSON */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0B1F33]">
              Remplissage assisté par IA
            </h2>
            <p className="text-xs text-[#5B7083] mt-0.5">
              {activeModeMeta.hint}
            </p>
          </div>
          {previousSnapshot && (
            <button
              type="button"
              onClick={handleRestoreSnapshot}
              className={`h-8 px-2.5 text-xs font-semibold text-[#5B7083] hover:text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${FOCUS_RING}`}
            >
              <RotateCcw size={12} />
              <span>Rétablir avant IA</span>
            </button>
          )}
        </div>

        {/* Mode Selector */}
        <div
          role="tablist"
          aria-label="Mode de remplissage IA"
          className="grid grid-cols-3 gap-1 p-1 bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl"
        >
          {MODE_OPTIONS.map((opt) => {
            const active = aiMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setAiMode(opt.id)}
                className={`py-1.5 px-2 text-xs font-semibold rounded-lg whitespace-nowrap truncate text-center cursor-pointer transition-colors ${FOCUS_RING} ${
                  active
                    ? 'bg-white text-[#0057B8] shadow-xs'
                    : 'text-[#5B7083] hover:text-[#0B1F33]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Job Offer field (only when tailoring) */}
        {aiMode === 'tailor' && (
          <div className="space-y-1.5">
            <label
              htmlFor="studio-ai-offer"
              className="block text-xs font-semibold text-[#0B1F33]"
            >
              Offre d&apos;emploi cible
            </label>
            <textarea
              id="studio-ai-offer"
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Collez ici les missions et compétences recherchées dans l'annonce…"
              className={`w-full px-3.5 py-2.5 text-xs sm:text-sm bg-white border border-[#DCE7F0] rounded-xl text-[#0B1F33] placeholder:text-[#94A3B8] focus:border-[#0057B8] resize-y ${FOCUS_RING}`}
            />
          </div>
        )}

        {/* Prompt / Notes */}
        <div className="space-y-1.5">
          <label
            htmlFor="studio-ai-prompt"
            className="block text-xs font-semibold text-[#0B1F33]"
          >
            {aiMode === 'create'
              ? 'Votre parcours, vos expériences ou vos notes en vrac'
              : 'Consignes ou informations supplémentaires (optionnel)'}
          </label>
          <textarea
            id="studio-ai-prompt"
            rows={aiMode === 'create' ? 5 : 3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              aiMode === 'create'
                ? 'Ex. Jeanne Ngo, comptable senior à Douala, 6 ans d’expérience (cabinet + PME), maîtrise SAGE, Excel avancé, SYSCOHADA, Master Finance 2019…'
                : 'Ex. Mets davantage en avant mon expérience en gestion de projet et mes résultats chiffrés.'
            }
            className={`w-full px-3.5 py-2.5 text-xs sm:text-sm bg-white border border-[#DCE7F0] rounded-xl text-[#0B1F33] placeholder:text-[#94A3B8] focus:border-[#0057B8] resize-y ${FOCUS_RING}`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-[#5B7083]">
            L&apos;IA remplit notre schéma JSON structuré sans inventer de diplômes ni d&apos;employeurs.
          </span>
          <button
            type="button"
            onClick={handleGenerateAiJson}
            disabled={generating}
            className={`h-9 px-4 rounded-xl bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
          >
            {generating ? (
              <RefreshCw size={14} className="animate-spin" />
            ) : (
              <Sparkles size={14} />
            )}
            <span>
              {generating ? 'Génération JSON…' : 'Remplir le CV par IA'}
            </span>
          </button>
        </div>

        {lastAiReport && (
          <div className="p-4 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] space-y-2 text-xs">
            <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
              <span>{lastAiReport.summary}</span>
            </div>
            {lastAiReport.changesApplied.length > 0 && (
              <ul className="space-y-1 text-[#5B7083] pl-5 list-disc">
                {lastAiReport.changesApplied.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* DIVIDER */}
      <div className="border-t border-[#E2E8F0]" />

      {/* SECTION 2: DIRECT STRUCTURED JSON EDITOR */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Braces size={15} className="text-[#0057B8] shrink-0" />
              <h2 className="text-sm font-bold text-[#0B1F33]">
                Données JSON du CV
              </h2>
            </div>
            {validation.ok ? (
              <p className="text-[11px] font-mono tabular-nums text-emerald-700 mt-0.5">
                Valide · {statsLabel}
              </p>
            ) : (
              <p className="text-[11px] font-semibold text-red-600 inline-flex items-center gap-1 mt-0.5">
                <AlertCircle size={12} />
                <span>Erreur syntaxe</span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleFormatJson}
              className={`h-8 px-2.5 text-[11px] font-semibold text-[#5B7083] hover:text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              Formater
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              title="Copier le JSON"
              className={`h-8 px-2.5 text-[11px] font-semibold text-[#5B7083] hover:text-[#0B1F33] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
              <span className="hidden sm:inline">Copier</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Importer un fichier .json"
              className={`h-8 w-8 text-[#5B7083] hover:text-[#0057B8] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Upload size={13} />
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              title="Télécharger le .json"
              className={`h-8 w-8 text-[#5B7083] hover:text-[#0057B8] bg-[#F4F8FC] hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Download size={13} />
            </button>
          </div>
        </div>

        <textarea
          aria-label="Éditeur JSON structuré du CV"
          spellCheck={false}
          rows={15}
          value={jsonText}
          onChange={(e) => {
            setJsonText(e.target.value);
            setIsDirty(true);
          }}
          className={`w-full px-3.5 py-3 font-mono text-[12px] leading-relaxed bg-[#F8FAFC] border rounded-xl text-[#0B1F33] resize-y ${FOCUS_RING} ${
            validation.ok ? 'border-[#DCE7F0] focus:border-[#0057B8]' : 'border-red-400 focus:border-red-500'
          }`}
        />

        {!validation.ok && (
          <p className="text-xs text-red-600 flex items-start gap-1.5">
            <AlertCircle size={13} className="shrink-0 mt-0.5" />
            <span>{validation.error}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[#5B7083]">
            {isDirty
              ? 'Modifications JSON non appliquées à l’aperçu A4.'
              : 'Synchronisé avec l’aperçu A4 en direct.'}
          </span>
          <button
            type="button"
            onClick={handleApplyManualJson}
            disabled={!validation.ok || !isDirty}
            className={`h-9 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${FOCUS_RING} ${
              isDirty && validation.ok
                ? 'bg-[#0B1F33] hover:bg-[#0057B8] text-white'
                : 'bg-[#EAF2F8] text-[#0057B8]'
            }`}
          >
            <CheckCircle2 size={13} />
            <span>Appliquer le JSON au CV</span>
          </button>
        </div>
      </div>
    </div>
  );
}
