import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CVDocument,
  PortfolioAwardItem,
  PortfolioData,
  PortfolioFaqItem,
  PortfolioPricingItem,
  PortfolioSection,
  PortfolioSectionType,
  PortfolioServiceItem,
} from '../../types/wemantche';
import {
  addSectionToList,
  duplicateSectionInList,
  moveSectionInList,
  PORTFOLIO_SECTION_CATALOG,
  removeSectionFromList,
  syncLegacyFromSections,
  toggleSectionEnabledInList,
  updateSectionInList,
} from '../../utils/portfolioSchema';
import { makePortfolioId } from '../../utils/portfolioHelpers';
import {
  buildManagedItemsPatch,
  getEffectiveSectionItems,
  parseMultilineList,
} from '../../utils/portfolioSectionEditors';
import { PortfolioSectionContentEditors } from './PortfolioSectionContentEditors';

interface PortfolioSectionsManagerProps {
  cv: CVDocument;
  data: PortfolioData;
  selectedSectionId: string | null;
  onSelectSection: (id: string | null) => void;
  onChangeData: (next: PortfolioData) => void;
  onUploadImage?: (dataUrl: string) => Promise<{ url: string; storage: 'inline' | 'upload' }>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  autoOpenAddSignal?: number;
  onJumpToCoreTab?: (type: 'presentation' | 'services' | 'stats' | 'projects' | 'social-proof') => void;
  embedded?: boolean;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';
const INPUT_CLS =
  `w-full h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] ${FOCUS_RING}`;
const TEXTAREA_CLS =
  `w-full px-3 py-2 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] leading-relaxed ${FOCUS_RING}`;

const ADDABLE_TYPES: PortfolioSectionType[] = [
  'custom',
  'about',
  'experience',
  'skills',
  'education',
  'projects',
  'services',
  'stats',
  'metrics',
  'highlights',
  'timeline',
  'process',
  'comparison',
  'faq',
  'awards',
  'pricing',
  'team',
  'testimonials',
  'quote',
  'cta',
  'gallery',
  'marquee',
  'video',
];

type ManualSectionStyle = 'custom' | 'faq' | 'awards' | 'pricing' | 'education';

const MANUAL_STYLE_OPTIONS: {
  id: ManualSectionStyle;
  label: string;
  description: string;
}[] = [
  { id: 'custom', label: 'Libre (texte, points & cartes)', description: 'Idéal pour une méthode, un processus, une biographie ou une offre.' },
  { id: 'faq', label: 'Questions fréquentes', description: 'Bloc accordéon questions / réponses.' },
  { id: 'awards', label: 'Distinctions & certifications', description: 'Cartes avec année, organisme et description.' },
  { id: 'pricing', label: 'Tarifs & formules', description: 'Offres comparables avec prix et avantages.' },
  { id: 'education', label: 'Formation & parcours', description: 'Frise chronologique de diplômes ou étapes.' },
];

const SERVICE_ICON_OPTIONS: { value: PortfolioServiceItem['icon']; label: string }[] = [
  { value: 'layout', label: 'Interface / UI' },
  { value: 'palette', label: 'Design / Marque' },
  { value: 'code', label: 'Développement' },
  { value: 'smartphone', label: 'Mobile' },
  { value: 'layers', label: 'Architecture' },
  { value: 'sparkles', label: 'Stratégie' },
];

export function PortfolioSectionsManager({
  cv,
  data,
  selectedSectionId,
  onSelectSection,
  onChangeData,
  onUploadImage,
  onNotify,
  autoOpenAddSignal = 0,
  onJumpToCoreTab,
  embedded = false,
}: PortfolioSectionsManagerProps) {
  const sections = data.sections || [];
  const activeSection =
    sections.find((s) => s.id === selectedSectionId) || sections[0] || null;

  const [showAddPanel, setShowAddPanel] = useState(false);
  const [addMode, setAddMode] = useState<'manual' | 'catalog'>('manual');
  const [manualTitle, setManualTitle] = useState('');
  const [manualSubtitle, setManualSubtitle] = useState('');
  const [manualBody, setManualBody] = useState('');
  const [manualBullets, setManualBullets] = useState('');
  const [manualStyle, setManualStyle] = useState<ManualSectionStyle>('custom');

  useEffect(() => {
    if (autoOpenAddSignal > 0) {
      setShowAddPanel(true);
      setAddMode('manual');
    }
  }, [autoOpenAddSignal]);

  const applySections = (nextSections: PortfolioSection[]) => {
    onChangeData(syncLegacyFromSections(data, nextSections));
  };

  const handleQuickAddSection = (type: PortfolioSectionType) => {
    const { next, added } = addSectionToList(sections, type, data, cv);
    applySections(next);
    onSelectSection(added.id);
    setShowAddPanel(false);
    onNotify(`Section « ${added.title} » ajoutée.`, 'success');
  };

  const handleCreateManualSection = (e: React.FormEvent) => {
    e.preventDefault();
    const title = manualTitle.trim();
    if (!title) {
      onNotify('Saisissez un titre pour votre nouvelle section.', 'error');
      return;
    }

    const { next, added } = addSectionToList(sections, manualStyle, data, cv);
    const customData: Record<string, unknown> = { ...added.data };

    if (manualStyle === 'custom') {
      customData.body = manualBody.trim();
      customData.bullets = manualBullets
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      customData.items = [];
    } else if (manualStyle === 'faq' && manualBody.trim()) {
      customData.items = [
        {
          id: makePortfolioId('faq'),
          question: title,
          answer: manualBody.trim(),
        },
      ];
    }

    const updated = updateSectionInList(next, added.id, {
      title,
      subtitle: manualSubtitle.trim(),
      data: customData,
    });
    applySections(updated);
    onSelectSection(added.id);

    setManualTitle('');
    setManualSubtitle('');
    setManualBody('');
    setManualBullets('');
    setManualStyle('custom');
    setShowAddPanel(false);
    onNotify(`Section « ${title} » créée et ajoutée au portfolio.`, 'success');
  };

  const updateSectionData = (patch: Record<string, unknown>) => {
    if (!activeSection) return;
    const nextData = { ...(activeSection.data || {}), ...patch };
    applySections(updateSectionInList(sections, activeSection.id, { data: nextData }));
  };

  const getItems = (): Array<Record<string, unknown>> =>
    getEffectiveSectionItems(activeSection, cv, data);

  const setItems = (nextItems: Array<Record<string, unknown>>) => {
    updateSectionData(buildManagedItemsPatch(nextItems));
  };

  const coreTabForType = (
    type: PortfolioSectionType
  ): 'presentation' | 'services' | 'stats' | 'projects' | 'social-proof' | null => {
    if (type === 'about') return 'presentation';
    if (type === 'services') return 'services';
    if (type === 'stats') return 'stats';
    if (type === 'projects') return 'projects';
    if (type === 'team' || type === 'testimonials') return 'social-proof';
    return null;
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar (compact in embedded inspector) */}
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-[#0B1F33]">
              Organisation des sections ({sections.length})
            </div>
            <p className="text-[11px] text-[#64748B]">
              Ajoutez de nouvelles sections, modifiez leur contenu, changez leur ordre ou masquez celles que vous ne souhaitez pas afficher.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAddPanel((v) => !v);
              setAddMode('manual');
            }}
            aria-label={showAddPanel ? 'Fermer' : 'Ajouter une section'}
            className={`h-9 px-4 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
          >
            {showAddPanel ? <X size={14} /> : <Plus size={14} />}
            <span>{showAddPanel ? 'Fermer' : 'Section'}</span>
          </button>
        </div>
      )}

      {/* + Section Creation Panel (Manual builder or Quick Catalog) */}
      {showAddPanel && (
        <div className="rounded-xl border border-[#0057B8]/30 bg-[#F4F8FF] p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#0057B8] text-white flex items-center justify-center shrink-0">
                <Plus size={14} />
              </div>
              <div>
                <h3 className="text-xs font-bold text-[#0B1F33]">Ajouter une nouvelle section</h3>
                <p className="text-[11px] text-[#5B7083]">
                  Créez-la manuellement ou choisissez un bloc prêt à l’emploi.
                </p>
              </div>
            </div>

            <div className="inline-flex items-center p-0.5 rounded-lg bg-white border border-[#DCE7F0] self-start shrink-0">
              <button
                type="button"
                onClick={() => setAddMode('manual')}
                className={`h-7 px-3 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                  addMode === 'manual' ? 'bg-[#0057B8] text-white' : 'text-[#5B7083]'
                }`}
              >
                Manuel
              </button>
              <button
                type="button"
                onClick={() => setAddMode('catalog')}
                className={`h-7 px-3 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                  addMode === 'catalog' ? 'bg-[#0057B8] text-white' : 'text-[#5B7083]'
                }`}
              >
                Modèles prêts
              </button>
            </div>
          </div>

          {addMode === 'manual' ? (
            <form onSubmit={handleCreateManualSection} className="space-y-3 bg-white p-4 rounded-xl border border-[#DCE7F0]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#334155]">
                    Titre de la section *
                  </span>
                  <input
                    type="text"
                    required
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Ex: Ma méthode de travail, Mes tarifs, Conférences…"
                    className={INPUT_CLS}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#334155]">
                    Sous-titre (optionnel)
                  </span>
                  <input
                    type="text"
                    value={manualSubtitle}
                    onChange={(e) => setManualSubtitle(e.target.value)}
                    placeholder="Ex: Un accompagnement clair en 3 étapes"
                    className={INPUT_CLS}
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-[#334155]">
                  Format de la section
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MANUAL_STYLE_OPTIONS.map((opt) => {
                    const active = manualStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setManualStyle(opt.id)}
                        className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer space-y-0.5 ${
                          active
                            ? 'border-[#0057B8] bg-[#F4F8FF]'
                            : 'border-[#DCE7F0] bg-[#FAFCFF] hover:border-[#94B8E0]'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#0B1F33]">{opt.label}</div>
                        <div className="text-[10px] text-[#64748B] leading-snug">
                          {opt.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(manualStyle === 'custom' || manualStyle === 'faq') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className={`space-y-1 ${manualStyle === 'faq' ? 'sm:col-span-2' : ''}`}>
                    <span className="text-[11px] font-semibold text-[#334155]">
                      {manualStyle === 'faq'
                        ? 'Première réponse (vous pourrez ajouter d’autres questions ensuite)'
                        : 'Texte principal (optionnel)'}
                    </span>
                    <textarea
                      rows={3}
                      value={manualBody}
                      onChange={(e) => setManualBody(e.target.value)}
                      placeholder={
                        manualStyle === 'faq'
                          ? 'Ex: Je réponds sous 24h ouvrées pour planifier un échange.'
                          : 'Présentez librement le contenu de cette section…'
                      }
                      className={TEXTAREA_CLS}
                    />
                  </label>
                  {manualStyle === 'custom' && (
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#334155]">
                        Points clés (un par ligne, optionnel)
                      </span>
                      <textarea
                        rows={3}
                        value={manualBullets}
                        onChange={(e) => setManualBullets(e.target.value)}
                        placeholder={'Écoute et cadrage\nLivraison soignée\nSuivi réactif'}
                        className={TEXTAREA_CLS}
                      />
                    </label>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddPanel(false)}
                  className="h-9 px-3.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#334155] text-xs font-semibold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className={`h-9 px-4 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                >
                  <Plus size={14} />
                  <span>Ajouter au portfolio</span>
                </button>
              </div>
            </form>
          ) : (
            <div className={embedded ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2'}>
              {ADDABLE_TYPES.map((type) => {
                const meta = PORTFOLIO_SECTION_CATALOG[type];
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleQuickAddSection(type)}
                    className="p-3 rounded-lg bg-white border border-[#DCE7F0] hover:border-[#0057B8] hover:bg-[#FAFCFF] text-left transition-colors cursor-pointer space-y-0.5"
                  >
                    <div className="text-xs font-bold text-[#0B1F33] flex items-center justify-between gap-1">
                      <span>{meta.label}</span>
                      <Plus size={13} className="text-[#0057B8] shrink-0" />
                    </div>
                    <div className="text-[11px] text-[#64748B] leading-snug">
                      {meta.description}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Split Sections List + Visual Form Editor */}
      <div className={embedded ? 'grid grid-cols-1 gap-4 items-start' : 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'}>
        {!embedded && (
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
                    {meta?.label || 'Section personnalisée'}
                    {!sec.enabled ? ' · Masquée' : ''}
                  </div>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => applySections(moveSectionInList(sections, sec.id, 'up'))}
                    className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30 cursor-pointer"
                    aria-label={`Monter ${sec.title}`}
                    title="Monter"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sections.length - 1}
                    onClick={() => applySections(moveSectionInList(sections, sec.id, 'down'))}
                    className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30 cursor-pointer"
                    aria-label={`Descendre ${sec.title}`}
                    title="Descendre"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => applySections(toggleSectionEnabledInList(sections, sec.id))}
                    className="p-1 rounded hover:bg-[#E2E8F0] cursor-pointer"
                    aria-label={sec.enabled ? `Masquer ${sec.title}` : `Afficher ${sec.title}`}
                    title={sec.enabled ? 'Masquer' : 'Afficher'}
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
                    title="Dupliquer"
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
                    title="Supprimer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setShowAddPanel(true);
              setAddMode('manual');
            }}
            aria-label="Ajouter une section"
            className={`w-full h-9 rounded-lg border border-dashed border-[#0057B8]/40 bg-[#F4F8FF] hover:bg-[#EAF2FE] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Plus size={14} />
            <span>Section</span>
          </button>
        </div>
        )}

        {/* Right: Friendly Visual Editor for the selected section */}
        <div className={embedded ? 'space-y-3.5' : 'lg:col-span-7 p-4 rounded-xl border border-[#DCE7F0] bg-[#FAFCFF] space-y-4'}>
          {!activeSection ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-xs text-[#64748B]">
                Sélectionnez une section à gauche ou ajoutez-en une nouvelle.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowAddPanel(true);
                  setAddMode('manual');
                }}
                aria-label="Ajouter une section"
                className="h-8 px-3.5 rounded-lg bg-[#0057B8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={13} />
                <span>Section</span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0B1F33] truncate">
                    {activeSection.title}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    {PORTFOLIO_SECTION_CATALOG[activeSection.type]?.label || 'Section personnalisée'}
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeSection.enabled}
                    onChange={() =>
                      applySections(toggleSectionEnabledInList(sections, activeSection.id))
                    }
                    className="accent-[#0057B8]"
                  />
                  <span>Visible sur le portfolio</span>
                </label>
              </div>

              {/* Common title / subtitle fields */}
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

              {/* Shortcut to dedicated tab for core sections */}
              {(() => {
                const targetTab = coreTabForType(activeSection.type);
                if (!targetTab || !onJumpToCoreTab) return null;
                return (
                  <div className="p-3 rounded-lg bg-[#EAF2F8] border border-[#0057B8]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-[#0B1F33] flex items-center gap-1.5">
                      <Sparkles size={13} className="text-[#0057B8] shrink-0" />
                      <span>Modifiez aussi le détail complet de cette rubrique dans son onglet dédié.</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToCoreTab(targetTab)}
                      className="text-[11px] font-bold text-[#0057B8] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Ouvrir l’onglet
                    </button>
                  </div>
                );
              })()}

              {/* Section-specific visual forms */}
              {activeSection.type === 'faq' && (() => {
                const items = getItems() as unknown as PortfolioFaqItem[];
                return (
                  <div className="space-y-2.5 pt-1">
                    {items.map((item, idx) => (
                      <div key={item.id || idx} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#0057B8]">Question {idx + 1}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setItems(items.filter((_, i) => i !== idx) as unknown as Record<string, unknown>[])
                            }
                            className="text-red-500 hover:bg-red-50 p-1 rounded cursor-pointer"
                            aria-label="Supprimer cette question"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={item.question || ''}
                          onChange={(e) =>
                            setItems(
                              items.map((it, i) =>
                                i === idx ? { ...it, question: e.target.value } : it
                              ) as unknown as Record<string, unknown>[]
                            )
                          }
                          placeholder="Question posée par un recruteur ou client"
                          className={INPUT_CLS}
                        />
                        <textarea
                          rows={2}
                          value={item.answer || ''}
                          onChange={(e) =>
                            setItems(
                              items.map((it, i) =>
                                i === idx ? { ...it, answer: e.target.value } : it
                              ) as unknown as Record<string, unknown>[]
                            )
                          }
                          placeholder="Votre réponse claire et concise"
                          className={TEXTAREA_CLS}
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setItems([
                          ...(items as unknown as Record<string, unknown>[]),
                          {
                            id: makePortfolioId('faq'),
                            question: '',
                            answer: '',
                          },
                        ])
                      }
                      className="h-8 px-3 rounded-lg border border-dashed border-[#0057B8]/40 bg-white text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Ajouter une question</span>
                    </button>
                  </div>
                );
              })()}

              {activeSection.type === 'awards' && (() => {
                const items = getItems() as unknown as PortfolioAwardItem[];
                return (
                  <div className="space-y-2.5 pt-1">
                    {items.map((awd, idx) => (
                      <div key={awd.id || idx} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#0057B8]">Distinction {idx + 1}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setItems(items.filter((_, i) => i !== idx) as unknown as Record<string, unknown>[])
                            }
                            className="text-red-500 hover:bg-red-50 p-1 rounded cursor-pointer"
                            aria-label="Supprimer cette distinction"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={awd.year || ''}
                            onChange={(e) =>
                              setItems(
                                items.map((it, i) =>
                                  i === idx ? { ...it, year: e.target.value } : it
                                ) as unknown as Record<string, unknown>[]
                              )
                            }
                            placeholder="Année (ex: 2025)"
                            className={INPUT_CLS}
                          />
                          <input
                            type="text"
                            value={awd.issuer || ''}
                            onChange={(e) =>
                              setItems(
                                items.map((it, i) =>
                                  i === idx ? { ...it, issuer: e.target.value } : it
                                ) as unknown as Record<string, unknown>[]
                              )
                            }
                            placeholder="Organisme / Éditeur"
                            className={`sm:col-span-2 ${INPUT_CLS}`}
                          />
                        </div>
                        <input
                          type="text"
                          value={awd.title || ''}
                          onChange={(e) =>
                            setItems(
                              items.map((it, i) =>
                                i === idx ? { ...it, title: e.target.value } : it
                              ) as unknown as Record<string, unknown>[]
                            )
                          }
                          placeholder="Titre du prix ou de la certification"
                          className={INPUT_CLS}
                        />
                        <textarea
                          rows={2}
                          value={awd.description || ''}
                          onChange={(e) =>
                            setItems(
                              items.map((it, i) =>
                                i === idx ? { ...it, description: e.target.value } : it
                              ) as unknown as Record<string, unknown>[]
                            )
                          }
                          placeholder="Description courte (optionnel)"
                          className={TEXTAREA_CLS}
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setItems([
                          ...(items as unknown as Record<string, unknown>[]),
                          {
                            id: makePortfolioId('awd'),
                            year: String(new Date().getFullYear()),
                            issuer: '',
                            title: '',
                            description: '',
                          },
                        ])
                      }
                      className="h-8 px-3 rounded-lg border border-dashed border-[#0057B8]/40 bg-white text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Ajouter une distinction</span>
                    </button>
                  </div>
                );
              })()}

              {activeSection.type === 'pricing' && (() => {
                const items = getItems() as unknown as PortfolioPricingItem[];
                return (
                  <div className="space-y-2.5 pt-1">
                    {items.map((plan, idx) => (
                      <div key={plan.id || idx} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#0057B8]">Formule {idx + 1}</span>
                          <div className="flex items-center gap-3">
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-[#334155] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(plan.highlighted)}
                                onChange={(e) =>
                                  setItems(
                                    items.map((it, i) =>
                                      i === idx ? { ...it, highlighted: e.target.checked } : it
                                    ) as unknown as Record<string, unknown>[]
                                  )
                                }
                                className="accent-[#0057B8]"
                              />
                              <span>Recommandée</span>
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setItems(items.filter((_, i) => i !== idx) as unknown as Record<string, unknown>[])
                              }
                              className="text-red-500 hover:bg-red-50 p-1 rounded cursor-pointer"
                              aria-label="Supprimer cette formule"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={plan.name || ''}
                            onChange={(e) =>
                              setItems(
                                items.map((it, i) =>
                                  i === idx ? { ...it, name: e.target.value } : it
                                ) as unknown as Record<string, unknown>[]
                              )
                            }
                            placeholder="Nom de l’offre"
                            className={INPUT_CLS}
                          />
                          <input
                            type="text"
                            value={plan.price || ''}
                            onChange={(e) =>
                              setItems(
                                items.map((it, i) =>
                                  i === idx ? { ...it, price: e.target.value } : it
                                ) as unknown as Record<string, unknown>[]
                              )
                            }
                            placeholder="Prix (ex: Sur devis)"
                            className={INPUT_CLS}
                          />
                          <input
                            type="text"
                            value={plan.period || ''}
                            onChange={(e) =>
                              setItems(
                                items.map((it, i) =>
                                  i === idx ? { ...it, period: e.target.value } : it
                                ) as unknown as Record<string, unknown>[]
                              )
                            }
                            placeholder="Période (ex: projet)"
                            className={INPUT_CLS}
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={plan.description || ''}
                          onChange={(e) =>
                            setItems(
                              items.map((it, i) =>
                                i === idx ? { ...it, description: e.target.value } : it
                              ) as unknown as Record<string, unknown>[]
                            )
                          }
                          placeholder="Résumé de l’offre"
                          className={TEXTAREA_CLS}
                        />
                        <textarea
                          rows={2}
                          value={Array.isArray(plan.features) ? plan.features.join('\n') : ''}
                          onChange={(e) =>
                            setItems(
                              items.map((it, i) =>
                                i === idx
                                  ? {
                                      ...it,
                                      features: e.target.value
                                        .split('\n')
                                        .map((f) => f.trim())
                                        .filter(Boolean),
                                    }
                                  : it
                              ) as unknown as Record<string, unknown>[]
                            )
                          }
                          placeholder="Inclus (un avantage par ligne)"
                          className={TEXTAREA_CLS}
                        />
                        <input
                          type="text"
                          value={plan.ctaLabel || ''}
                          onChange={(e) =>
                            setItems(
                              items.map((it, i) =>
                                i === idx ? { ...it, ctaLabel: e.target.value } : it
                              ) as unknown as Record<string, unknown>[]
                            )
                          }
                          placeholder="Texte du bouton (ex: Demander un devis)"
                          className={INPUT_CLS}
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setItems([
                          ...(items as unknown as Record<string, unknown>[]),
                          {
                            id: makePortfolioId('plan'),
                            name: 'Nouvelle formule',
                            price: 'Sur devis',
                            period: 'projet',
                            description: '',
                            features: [],
                            ctaLabel: 'Me contacter',
                            highlighted: false,
                          },
                        ])
                      }
                      className="h-8 px-3 rounded-lg border border-dashed border-[#0057B8]/40 bg-white text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Ajouter une formule</span>
                    </button>
                  </div>
                );
              })()}

              {activeSection.type === 'education' && (() => {
                const items = getItems();
                return (
                  <div className="space-y-2.5 pt-1">
                    {items.map((ed, idx) => (
                      <div key={String(ed.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#0057B8]">Étape {idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => setItems(items.filter((_, i) => i !== idx))}
                            className="text-red-500 hover:bg-red-50 p-1 rounded cursor-pointer"
                            aria-label="Supprimer cette étape"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={String(ed.year || '')}
                            onChange={(e) =>
                              setItems(items.map((it, i) => (i === idx ? { ...it, year: e.target.value } : it)))
                            }
                            placeholder="Période (ex: 2021 - 2024)"
                            className={INPUT_CLS}
                          />
                          <input
                            type="text"
                            value={String(ed.degree || '')}
                            onChange={(e) =>
                              setItems(items.map((it, i) => (i === idx ? { ...it, degree: e.target.value } : it)))
                            }
                            placeholder="Diplôme / Titre"
                            className={`sm:col-span-2 ${INPUT_CLS}`}
                          />
                        </div>
                        <input
                          type="text"
                          value={String(ed.school || '')}
                          onChange={(e) =>
                            setItems(items.map((it, i) => (i === idx ? { ...it, school: e.target.value } : it)))
                          }
                          placeholder="École ou organisme"
                          className={INPUT_CLS}
                        />
                        <textarea
                          rows={2}
                          value={String(ed.details || '')}
                          onChange={(e) =>
                            setItems(items.map((it, i) => (i === idx ? { ...it, details: e.target.value } : it)))
                          }
                          placeholder="Détails ou spécialisation (optionnel)"
                          className={TEXTAREA_CLS}
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setItems([
                          ...items,
                          {
                            id: makePortfolioId('edu'),
                            year: '',
                            degree: '',
                            school: '',
                            details: '',
                          },
                        ])
                      }
                      className="h-8 px-3 rounded-lg border border-dashed border-[#0057B8]/40 bg-white text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Ajouter une formation</span>
                    </button>
                  </div>
                );
              })()}

              {activeSection.type === 'services' && (() => {
                const items = getItems() as unknown as PortfolioServiceItem[];
                return (
                  <div className="space-y-2.5 pt-1">
                    {items.map((srv, idx) => (
                      <div key={srv.id || idx} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#0057B8]">Service {idx + 1}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setItems(items.filter((_, i) => i !== idx) as unknown as Record<string, unknown>[])
                            }
                            className="text-red-500 hover:bg-red-50 p-1 rounded cursor-pointer"
                            aria-label="Supprimer ce service"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={srv.title || ''}
                            onChange={(e) =>
                              setItems(
                                items.map((it, i) =>
                                  i === idx ? { ...it, title: e.target.value } : it
                                ) as unknown as Record<string, unknown>[]
                              )
                            }
                            placeholder="Titre du service"
                            className={`sm:col-span-2 ${INPUT_CLS}`}
                          />
                          <select
                            value={srv.icon || 'sparkles'}
                            onChange={(e) =>
                              setItems(
                                items.map((it, i) =>
                                  i === idx
                                    ? { ...it, icon: e.target.value as PortfolioServiceItem['icon'] }
                                    : it
                                ) as unknown as Record<string, unknown>[]
                              )
                            }
                            className={INPUT_CLS}
                          >
                            {SERVICE_ICON_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          value={srv.description || ''}
                          onChange={(e) =>
                            setItems(
                              items.map((it, i) =>
                                i === idx ? { ...it, description: e.target.value } : it
                              ) as unknown as Record<string, unknown>[]
                            )
                          }
                          placeholder="Description courte"
                          className={TEXTAREA_CLS}
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setItems([
                          ...(items as unknown as Record<string, unknown>[]),
                          {
                            id: makePortfolioId('srv'),
                            title: 'Nouveau service',
                            description: '',
                            tags: [],
                            icon: 'sparkles',
                          },
                        ])
                      }
                      className="h-8 px-3 rounded-lg border border-dashed border-[#0057B8]/40 bg-white text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Ajouter un service</span>
                    </button>
                  </div>
                );
              })()}

              {activeSection.type === 'custom' && (() => {
                const items = getItems();
                return (
                  <div className="space-y-3 pt-1">
                    <label className="space-y-1 block">
                      <span className="text-[11px] font-semibold text-[#334155]">
                        Texte principal
                      </span>
                      <textarea
                        rows={3}
                        value={String(activeSection.data.body || '')}
                        onChange={(e) => updateSectionData({ body: e.target.value })}
                        placeholder="Rédigez librement le contenu de cette section…"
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
                          updateSectionData({
                            bullets: e.target.value
                              .split('\n')
                              .map((l) => l.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder={'Ex: Livraison rapide\nSupport réactif'}
                        className={TEXTAREA_CLS}
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-[11px] font-semibold text-[#334155]">
                        Mots-clés / Étiquettes (un par ligne, optionnel)
                      </span>
                      <textarea
                        rows={2}
                        value={
                          Array.isArray(activeSection.data.badges)
                            ? (activeSection.data.badges as string[]).join('\n')
                            : ''
                        }
                        onChange={(e) =>
                          updateSectionData({
                            badges: parseMultilineList(e.target.value),
                          })
                        }
                        placeholder={'Stratégie\nProduit\nDesign'}
                        className={TEXTAREA_CLS}
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-[#334155]">Image (galerie)</span>
                        <select
                          value={String(activeSection.data.imageId || '')}
                          onChange={(e) => updateSectionData({ imageId: e.target.value, imageUrl: '' })}
                          className={INPUT_CLS}
                        >
                          <option value="">Aucune image</option>
                          {data.galleryImages.map((img) => (
                            <option key={img.id} value={img.id}>
                              {img.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-[#334155]">Ou lien image</span>
                        <input
                          type="url"
                          value={String(activeSection.data.imageUrl || '')}
                          onChange={(e) => updateSectionData({ imageUrl: e.target.value })}
                          placeholder="https://..."
                          className={INPUT_CLS}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-[#334155]">Bouton (optionnel)</span>
                        <input
                          type="text"
                          value={String(activeSection.data.ctaLabel || '')}
                          onChange={(e) => updateSectionData({ ctaLabel: e.target.value })}
                          placeholder="ex: Réserver un appel"
                          className={INPUT_CLS}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-[#334155]">Lien du bouton</span>
                        <input
                          type="text"
                          value={String(activeSection.data.ctaUrl || '')}
                          onChange={(e) => updateSectionData({ ctaUrl: e.target.value })}
                          placeholder="#pf-contact ou https://..."
                          className={INPUT_CLS}
                        />
                      </label>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#0B1F33]">
                          Cartes / Éléments ({items.length})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setItems([
                              ...items,
                              {
                                id: makePortfolioId('card'),
                                subtitle: '',
                                title: '',
                                description: '',
                              },
                            ])
                          }
                          className="text-[11px] font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus size={12} />
                          <span>Ajouter une carte</span>
                        </button>
                      </div>
                      {items.map((card, idx) => (
                        <div key={String(card.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#5B7083]">
                              Carte {idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => setItems(items.filter((_, i) => i !== idx))}
                              className="text-red-500 hover:bg-red-50 p-1 rounded cursor-pointer"
                              aria-label="Retirer cette carte"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={String(card.title || '')}
                              onChange={(e) =>
                                setItems(
                                  items.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it))
                                )
                              }
                              placeholder="Titre de la carte"
                              className={INPUT_CLS}
                            />
                            <input
                              type="text"
                              value={String(card.subtitle || '')}
                              onChange={(e) =>
                                setItems(
                                  items.map((it, i) => (i === idx ? { ...it, subtitle: e.target.value } : it))
                                )
                              }
                              placeholder="Étiquette / période (optionnel)"
                              className={INPUT_CLS}
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={String(card.description || '')}
                            onChange={(e) =>
                              setItems(
                                items.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it))
                              )
                            }
                            placeholder="Description courte"
                            className={TEXTAREA_CLS}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
              {/* Complete visual CRUD editors for every remaining section type */}
              <PortfolioSectionContentEditors
                section={activeSection}
                cv={cv}
                data={data}
                onUpdateSectionData={updateSectionData}
                onUploadImage={onUploadImage}
                onNotify={onNotify}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
