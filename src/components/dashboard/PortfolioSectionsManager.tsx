import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Braces,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CVDocument,
  PortfolioData,
  PortfolioSection,
  PortfolioSectionType,
} from '../../types/wemantche';
import {
  addSectionToList,
  duplicateSectionInList,
  exportPortfolioJson,
  moveSectionInList,
  parseImportedPortfolioJson,
  PORTFOLIO_SECTION_CATALOG,
  removeSectionFromList,
  syncLegacyFromSections,
  toggleSectionEnabledInList,
  updateSectionInList,
  validateSectionDataJson,
} from '../../utils/portfolioSchema';

interface PortfolioSectionsManagerProps {
  cv: CVDocument;
  data: PortfolioData;
  selectedSectionId: string | null;
  onSelectSection: (id: string | null) => void;
  onChangeData: (next: PortfolioData) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';
const INPUT_CLS =
  `w-full h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] ${FOCUS_RING}`;
const TEXTAREA_CLS =
  `w-full px-3 py-2 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] leading-relaxed ${FOCUS_RING}`;

const ADDABLE_TYPES: PortfolioSectionType[] = [
  'custom',
  'faq',
  'awards',
  'pricing',
  'education',
  'about',
  'stats',
  'services',
  'projects',
  'experience',
  'skills',
  'team',
  'testimonials',
];

export function PortfolioSectionsManager({
  cv,
  data,
  selectedSectionId,
  onSelectSection,
  onChangeData,
  onNotify,
}: PortfolioSectionsManagerProps) {
  const sections = data.sections || [];
  const activeSection =
    sections.find((s) => s.id === selectedSectionId) || sections[0] || null;

  const [editorMode, setEditorMode] = useState<'form' | 'json'>('json');
  const [jsonDraft, setJsonDraft] = useState<string>('{}');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showGlobalJson, setShowGlobalJson] = useState(false);
  const [globalJsonDraft, setGlobalJsonDraft] = useState('');
  const [globalJsonError, setGlobalJsonError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (activeSection) {
      setJsonDraft(JSON.stringify(activeSection.data || {}, null, 2));
      setJsonError(null);
    }
  }, [activeSection?.id, activeSection?.type]);

  const applySections = (nextSections: PortfolioSection[]) => {
    onChangeData(syncLegacyFromSections(data, nextSections));
  };

  const handleAddSection = (type: PortfolioSectionType) => {
    const { next, added } = addSectionToList(sections, type, data, cv);
    applySections(next);
    onSelectSection(added.id);
    setShowAddMenu(false);
    setEditorMode('json');
    onNotify(`Section « ${added.title} » ajoutée (modifiable en formulaire ou JSON).`, 'success');
  };

  const handleApplySectionJson = () => {
    if (!activeSection) return;
    const result = validateSectionDataJson(jsonDraft);
    if (!result.ok) {
      setJsonError(result.error);
      return;
    }
    setJsonError(null);
    applySections(
      updateSectionInList(sections, activeSection.id, { data: result.value })
    );
    setJsonDraft(JSON.stringify(result.value, null, 2));
    onNotify(`JSON appliqué à la section « ${activeSection.title} ».`, 'success');
  };

  const handleFormatSectionJson = () => {
    const result = validateSectionDataJson(jsonDraft);
    if (!result.ok) {
      setJsonError(result.error);
      return;
    }
    setJsonError(null);
    setJsonDraft(JSON.stringify(result.value, null, 2));
  };

  const handleCopyText = async (text: string, key: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(msg, 'success');
      window.setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1800);
    } catch {
      onNotify('Copie automatique bloquée par le navigateur.', 'error');
    }
  };

  const handleDownloadFullJson = () => {
    const content = exportPortfolioJson(data);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `portfolio-${(cv.personal.fullName || 'export').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('JSON complet du portfolio téléchargé.', 'success');
  };

  const handleImportGlobalJson = () => {
    const result = parseImportedPortfolioJson(globalJsonDraft, cv);
    if (!result.ok) {
      setGlobalJsonError(result.error);
      return;
    }
    setGlobalJsonError(null);
    onChangeData(result.data);
    setShowGlobalJson(false);
    onNotify('Portfolio JSON importé et appliqué avec succès.', 'success');
  };

  const updateCustomField = (key: string, value: unknown) => {
    if (!activeSection) return;
    const nextData = { ...(activeSection.data || {}), [key]: value };
    applySections(updateSectionInList(sections, activeSection.id, { data: nextData }));
    setJsonDraft(JSON.stringify(nextData, null, 2));
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar: Add Section & Full JSON Export/Import */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowAddMenu((v) => !v)}
            className={`h-9 px-3.5 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Plus size={14} />
            <span>Ajouter une section</span>
          </button>
          {showAddMenu && (
            <div className="mt-2 p-2 rounded-xl bg-white border border-[#DCE7F0] shadow-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 sm:w-[600px] max-w-[90vw] z-20 relative">
              {ADDABLE_TYPES.map((type) => {
                const meta = PORTFOLIO_SECTION_CATALOG[type];
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleAddSection(type)}
                    className="p-2.5 rounded-lg text-left hover:bg-[#F4F8FF] transition-colors cursor-pointer space-y-0.5"
                  >
                    <div className="text-xs font-bold text-[#0B1F33]">{meta.label}</div>
                    <div className="text-[11px] text-[#64748B] line-clamp-1">{meta.description}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void handleCopyText(
                exportPortfolioJson(data),
                'global-copy',
                'JSON complet du portfolio copié.'
              )
            }
            className={`h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
          >
            {copiedKey === 'global-copy' ? (
              <Check size={13} className="text-emerald-600" />
            ) : (
              <Copy size={13} />
            )}
            <span>Copier JSON</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadFullJson}
            className={`h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
          >
            <Download size={13} />
            <span>Exporter .json</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setGlobalJsonDraft(exportPortfolioJson(data));
              setGlobalJsonError(null);
              setShowGlobalJson((v) => !v);
            }}
            className={`h-9 px-3 rounded-lg border border-[#0057B8]/30 bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
          >
            <Upload size={13} />
            <span>Importer JSON</span>
          </button>
        </div>
      </div>

      {/* Global Portfolio JSON Import/Export Drawer */}
      {showGlobalJson && (
        <div className="p-4 rounded-xl border border-[#DCE7F0] bg-[#F8FAFC] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#0B1F33] flex items-center gap-1.5">
              <FileJson size={14} className="text-[#0057B8]" />
              <span>JSON complet du portfolio (version 2)</span>
            </div>
            <button
              type="button"
              onClick={() => setShowGlobalJson(false)}
              className="text-xs text-[#64748B] hover:text-[#0B1F33] cursor-pointer"
            >
              Fermer
            </button>
          </div>
          <textarea
            rows={10}
            value={globalJsonDraft}
            onChange={(e) => setGlobalJsonDraft(e.target.value)}
            spellCheck={false}
            className={`w-full p-3 rounded-lg border border-[#DCE7F0] bg-[#0F172A] text-[#E2E8F0] font-mono text-[11px] leading-relaxed ${FOCUS_RING}`}
          />
          {globalJsonError && (
            <p className="text-xs text-red-600 font-medium">{globalJsonError}</p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleImportGlobalJson}
              className="h-8 px-4 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold cursor-pointer"
            >
              Appliquer le JSON complet
            </button>
          </div>
        </div>
      )}

      {/* Split Sections List + Section Editor (Form or JSON) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 space-y-1.5">
          {sections.map((sec, idx) => {
            const isSelected = activeSection?.id === sec.id;
            const meta = PORTFOLIO_SECTION_CATALOG[sec.type];
            return (
              <div
                key={sec.id}
                className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? 'border-[#0057B8] bg-[#F4F8FF]'
                    : 'border-[#DCE7F0] bg-white hover:bg-[#FAFCFF]'
                } ${!sec.enabled ? 'opacity-60' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSection(sec.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="text-xs font-bold text-[#0B1F33] truncate">
                    {sec.title}
                  </div>
                  <div className="text-[10px] text-[#64748B] truncate">
                    {meta?.label || sec.type} · <span className="font-mono">{sec.type}</span>
                  </div>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => applySections(moveSectionInList(sections, sec.id, 'up'))}
                    className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30 cursor-pointer"
                    aria-label={`Monter ${sec.title}`}
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sections.length - 1}
                    onClick={() => applySections(moveSectionInList(sections, sec.id, 'down'))}
                    className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30 cursor-pointer"
                    aria-label={`Descendre ${sec.title}`}
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => applySections(toggleSectionEnabledInList(sections, sec.id))}
                    className="p-1 rounded hover:bg-[#E2E8F0] cursor-pointer"
                    aria-label={sec.enabled ? `Masquer ${sec.title}` : `Afficher ${sec.title}`}
                  >
                    {sec.enabled ? <Eye size={12} /> : <EyeOff size={12} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const { next, added } = duplicateSectionInList(sections, sec.id);
                      applySections(next);
                      if (added) onSelectSection(added.id);
                      onNotify(`Section « ${sec.title} » dupliquée.`, 'info');
                    }}
                    className="p-1 rounded hover:bg-[#E2E8F0] cursor-pointer"
                    aria-label={`Dupliquer ${sec.title}`}
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = removeSectionFromList(sections, sec.id);
                      applySections(next);
                      if (activeSection?.id === sec.id) {
                        onSelectSection(next[0]?.id || null);
                      }
                      onNotify(`Section « ${sec.title} » retirée.`, 'info');
                    }}
                    className="p-1 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                    aria-label={`Supprimer ${sec.title}`}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-7 p-4 rounded-xl border border-[#DCE7F0] bg-[#FAFCFF] space-y-4">
          {!activeSection ? (
            <p className="text-xs text-[#64748B] py-6 text-center">
              Sélectionnez ou ajoutez une section pour la modifier.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0B1F33] truncate">
                    {activeSection.title}
                  </div>
                  <div className="text-[11px] text-[#64748B] font-mono">
                    id: {activeSection.id} · type: {activeSection.type}
                  </div>
                </div>
                <div className="inline-flex items-center p-0.5 rounded-lg bg-white border border-[#DCE7F0]">
                  <button
                    type="button"
                    onClick={() => setEditorMode('form')}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                      editorMode === 'form' ? 'bg-[#0057B8] text-white' : 'text-[#5B7083]'
                    }`}
                  >
                    Formulaire
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJsonDraft(JSON.stringify(activeSection.data || {}, null, 2));
                      setJsonError(null);
                      setEditorMode('json');
                    }}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      editorMode === 'json' ? 'bg-[#0057B8] text-white' : 'text-[#5B7083]'
                    }`}
                  >
                    <Braces size={12} />
                    <span>JSON</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#334155]">Titre de la section</span>
                  <input
                    type="text"
                    value={activeSection.title}
                    onChange={(e) =>
                      applySections(
                        updateSectionInList(sections, activeSection.id, { title: e.target.value })
                      )
                    }
                    className={INPUT_CLS}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#334155]">Sous-titre</span>
                  <input
                    type="text"
                    value={activeSection.subtitle || ''}
                    onChange={(e) =>
                      applySections(
                        updateSectionInList(sections, activeSection.id, { subtitle: e.target.value })
                      )
                    }
                    className={INPUT_CLS}
                  />
                </label>
              </div>

              {editorMode === 'form' ? (
                <div className="space-y-3 pt-1">
                  <label className="space-y-1 block">
                    <span className="text-[11px] font-semibold text-[#334155]">
                      Texte principal (affiché sur les blocs libres & personnalisés)
                    </span>
                    <textarea
                      rows={3}
                      value={String(activeSection.data.body || '')}
                      onChange={(e) => updateCustomField('body', e.target.value)}
                      placeholder="Rédigez le contenu texte de cette section…"
                      className={TEXTAREA_CLS}
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] font-semibold text-[#334155]">
                      Points clés (un par ligne)
                    </span>
                    <textarea
                      rows={3}
                      value={
                        Array.isArray(activeSection.data.bullets)
                          ? (activeSection.data.bullets as string[]).join('\n')
                          : ''
                      }
                      onChange={(e) =>
                        updateCustomField(
                          'bullets',
                          e.target.value
                            .split('\n')
                            .map((l) => l.trim())
                            .filter(Boolean)
                        )
                      }
                      placeholder="Ex: Livraison rapide&#10;Support réactif"
                      className={TEXTAREA_CLS}
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#334155]">Bouton d’action (optionnel)</span>
                      <input
                        type="text"
                        value={String(activeSection.data.ctaLabel || '')}
                        onChange={(e) => updateCustomField('ctaLabel', e.target.value)}
                        placeholder="ex: Réserver un appel"
                        className={INPUT_CLS}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#334155]">Lien du bouton</span>
                      <input
                        type="url"
                        value={String(activeSection.data.ctaUrl || '')}
                        onChange={(e) => updateCustomField('ctaUrl', e.target.value)}
                        placeholder="https://..."
                        className={INPUT_CLS}
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    Astuce : passez en mode <strong>JSON</strong> pour éditer librement tous les éléments structurés (<code className="font-mono">items</code>, FAQ, tarifs, distinctions, etc.) et les réutiliser ailleurs.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#334155]">
                      Données structurées de la section (JSON)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleFormatSectionJson}
                        className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
                      >
                        Formater
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            jsonDraft,
                            `sec-${activeSection.id}`,
                            'JSON de la section copié.'
                          )
                        }
                        className="text-[11px] font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === `sec-${activeSection.id}` ? <Check size={11} /> : <Copy size={11} />}
                        <span>Copier</span>
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={12}
                    value={jsonDraft}
                    onChange={(e) => setJsonDraft(e.target.value)}
                    spellCheck={false}
                    className={`w-full p-3 rounded-lg border border-[#DCE7F0] bg-[#0F172A] text-[#E2E8F0] font-mono text-[11px] leading-relaxed ${FOCUS_RING}`}
                  />
                  {jsonError && (
                    <p className="text-xs text-red-600 font-medium">{jsonError}</p>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleApplySectionJson}
                      className="h-8 px-4 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold cursor-pointer"
                    >
                      Appliquer le JSON à cette section
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
