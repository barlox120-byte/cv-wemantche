import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Calendar,
  CaseSensitive,
  ChevronDown,
  Clipboard,
  Copy,
  Download,
  Eraser,
  Eye,
  FileText,
  Highlighter,
  Indent,
  Italic,
  LayoutTemplate,
  List,
  ListOrdered,
  Minus,
  Palette,
  Plus,
  Redo2,
  RefreshCw,
  RemoveFormatting,
  Scissors,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import type {
  CoverLetterDocument,
  CoverLetterPresetId,
  LetterPagePreferences,
  LetterZoneStyle,
} from '../../types/wemantche';
import {
  COVER_LETTER_PRESETS,
} from '../../utils/coverLetterHelpers';
import {
  LETTER_FONT_OPTIONS,
  LETTER_HIGHLIGHT_SWATCHES,
  LETTER_TEXT_COLOR_SWATCHES,
  getZoneLabel,
} from '../../utils/coverLetterFormatting';

type RibbonTab = 'accueil' | 'insertion' | 'mise-en-page';

interface LetterWordRibbonProps {
  letter: CoverLetterDocument;
  activeZone: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onExecCommand: (command: string, value?: string) => void;
  onUpdateZoneStyle: (patch: Partial<LetterZoneStyle>) => void;
  onClearZoneFormatting: () => void;
  onTransformCase: (mode: 'upper' | 'lower' | 'title') => void;
  onUpdatePagePrefs: (patch: Partial<LetterPagePreferences>) => void;
  onInsertDate: () => void;
  onAddParagraph: () => void;
  onInsertBulletBlock: () => void;
  onSyncFromCv: () => void;
  onApplyPreset: (presetId: CoverLetterPresetId) => void;
  onOpenTab: (tab: 'entetes' | 'style' | 'redaction') => void;
  onOpenDossier: () => void;
  onExportDocx: () => void;
  onExportTxt: () => void;
  onCopyPlainText: () => void;
  onPastePlainText: () => void;
  onCutSelection: () => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const TOOL_BTN =
  'h-7 min-w-[26px] px-1.5 rounded-[5px] inline-flex items-center justify-center text-[#334155] hover:bg-[#E7F0FF] hover:text-[#0B56A4] disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40';

const TOOL_BTN_ACTIVE =
  'bg-[#E7F0FF] text-[#0B56A4] border-[#0B56A4]/35';

const GROUP_DIVIDER = 'w-px h-8 bg-[#E1EAF8] mx-1 shrink-0 self-center';

function RibbonGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-between px-1.5 py-0.5 shrink-0">
      <div className="flex items-center gap-0.5">{children}</div>
      <span className="text-[9.5px] leading-none text-[#64748B] font-medium mt-0.5 select-none whitespace-nowrap">
        {label}
      </span>
    </div>
  );
}

/**
 * WordCraft-inspired ribbon toolbar for Studio Lettre.
 * Controls inline rich formatting (selection) and per-zone block styling cleanly.
 */
export function LetterWordRibbon({
  letter,
  activeZone,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onExecCommand,
  onUpdateZoneStyle,
  onClearZoneFormatting,
  onTransformCase,
  onUpdatePagePrefs,
  onInsertDate,
  onAddParagraph,
  onInsertBulletBlock,
  onSyncFromCv,
  onApplyPreset,
  onOpenTab,
  onOpenDossier,
  onExportDocx,
  onExportTxt,
  onCopyPlainText,
  onPastePlainText,
  onCutSelection,
  onNotify,
}: LetterWordRibbonProps) {
  const [ribbonTab, setRibbonTab] = useState<RibbonTab>('accueil');
  const [openMenu, setOpenMenu] = useState<'color' | 'highlight' | 'case' | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const ribbonRef = useRef<HTMLDivElement | null>(null);

  const toggleMenu = (
    name: 'color' | 'highlight' | 'case',
    triggerEl: HTMLButtonElement,
    estimatedWidth: number
  ) => {
    if (openMenu === name) {
      setOpenMenu(null);
      return;
    }
    const rect = triggerEl.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - estimatedWidth - 8);
    const desiredLeft = rect.left + rect.width / 2 - estimatedWidth / 2;
    setMenuPos({
      top: rect.bottom + 4,
      left: Math.max(8, Math.min(maxLeft, desiredLeft)),
    });
    setOpenMenu(name);
  };

  useEffect(() => {
    if (!openMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (ribbonRef.current && !ribbonRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onScrollOrResize = () => setOpenMenu(null);
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [openMenu]);

  const zoneStyle = letter.zoneStyles?.[activeZone] || {};
  const activeFontId = zoneStyle.fontFamily || letter.pagePrefs?.fontFamily || 'dm-sans';
  const activeFontSize = zoneStyle.fontSizePx || letter.pagePrefs?.bodyFontSizePx || 8.9;
  const activeLineHeight = zoneStyle.lineHeight || letter.pagePrefs?.lineHeight || 1.46;
  const activeAlign = zoneStyle.align || letter.pagePrefs?.defaultAlign || 'left';
  const activeMarginPreset = letter.pagePrefs?.marginPreset || 'normal';
  const paragraphGap = letter.pagePrefs?.paragraphGapPx ?? 2;
  const blockGap = letter.pagePrefs?.blockGapPx ?? 12;

  const preventBlur = (e: React.MouseEvent) => {
    // Keep active selection inside contentEditable zone when clicking toolbar controls
    e.preventDefault();
  };

  const hasTextSelection = (): boolean => {
    const sel = window.getSelection();
    return Boolean(sel && !sel.isCollapsed && sel.toString().length > 0);
  };

  const applyInlineOrZone = (
    execCmd: string,
    zonePatch: Partial<LetterZoneStyle>,
    execValue?: string
  ) => {
    if (hasTextSelection()) {
      onExecCommand(execCmd, execValue);
    } else {
      onUpdateZoneStyle(zonePatch);
    }
  };

  const adjustFontSize = (delta: number) => {
    const next = Math.max(7, Math.min(18, Number((activeFontSize + delta).toFixed(1))));
    onUpdateZoneStyle({ fontSizePx: next });
  };

  return (
    <div
      ref={ribbonRef}
      role="toolbar"
      aria-label="Barre de mise en forme de la lettre"
      className="no-print shrink-0 bg-white border-b border-[#E1EAF8] select-none z-20"
    >
      {/* Top Ribbon Tab Strip */}
      <div className="h-8 px-2.5 bg-[#F4F8FF] border-b border-[#E1EAF8] flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-0.5 shrink-0" role="tablist" aria-label="Onglets du ruban">
          {[
            { id: 'accueil' as RibbonTab, label: 'Accueil' },
            { id: 'insertion' as RibbonTab, label: 'Insertion' },
            { id: 'mise-en-page' as RibbonTab, label: 'Mise en page' },
          ].map((tab) => {
            const active = ribbonTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setRibbonTab(tab.id);
                  setOpenMenu(null);
                }}
                className={`h-7 px-3 text-[11.5px] font-semibold rounded-t-md border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-white text-[#0B56A4] border-[#0B56A4]'
                    : 'text-[#64748B] border-transparent hover:text-[#050A38] hover:bg-white/60'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="hidden sm:flex items-center gap-2 text-[11px] text-[#64748B] min-w-0">
          <span className="truncate">
            Zone active : <strong className="text-[#050A38] font-semibold">{getZoneLabel(activeZone)}</strong>
          </span>
        </div>
      </div>

      {/* Ribbon Tool Groups Row */}
      <div className="px-2 py-1 flex items-stretch gap-0.5 overflow-x-auto min-h-[54px]">
        {ribbonTab === 'accueil' && (
          <>
            {/* Historique & Presse-papiers */}
            <RibbonGroup label="Presse-papiers">
              <button
                type="button"
                disabled={!canUndo}
                onMouseDown={preventBlur}
                onClick={onUndo}
                title="Annuler (Ctrl+Z)"
                aria-label="Annuler"
                className={TOOL_BTN}
              >
                <Undo2 size={14} />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onMouseDown={preventBlur}
                onClick={onRedo}
                title="Rétablir (Ctrl+Y)"
                aria-label="Rétablir"
                className={TOOL_BTN}
              >
                <Redo2 size={14} />
              </button>
              <button
                type="button"
                onMouseDown={preventBlur}
                onClick={onCutSelection}
                title="Couper"
                aria-label="Couper"
                className={TOOL_BTN}
              >
                <Scissors size={13} />
              </button>
              <button
                type="button"
                onMouseDown={preventBlur}
                onClick={() => {
                  if (hasTextSelection()) {
                    document.execCommand('copy');
                    onNotify('Sélection copiée.', 'success');
                  } else {
                    onCopyPlainText();
                  }
                }}
                title="Copier"
                aria-label="Copier"
                className={TOOL_BTN}
              >
                <Copy size={13} />
              </button>
              <button
                type="button"
                onMouseDown={preventBlur}
                onClick={onPastePlainText}
                title="Coller du texte brut"
                aria-label="Coller"
                className={TOOL_BTN}
              >
                <Clipboard size={13} />
              </button>
            </RibbonGroup>

            <div className={GROUP_DIVIDER} aria-hidden="true" />

            {/* Police */}
            <RibbonGroup label="Police">
              <select
                aria-label="Police de la zone"
                value={activeFontId}
                onChange={(e) => {
                  const nextFont = e.target.value;
                  onUpdateZoneStyle({ fontFamily: nextFont });
                }}
                className="h-7 px-1.5 text-[11.5px] font-medium text-[#050A38] bg-[#F4F8FF] border border-[#E1EAF8] rounded-[5px] cursor-pointer focus:outline-none focus:border-[#0B56A4] w-[108px]"
              >
                {LETTER_FONT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <div className="flex items-center border border-[#E1EAF8] rounded-[5px] bg-[#F4F8FF] overflow-hidden ml-0.5">
                <button
                  type="button"
                  onMouseDown={preventBlur}
                  onClick={() => adjustFontSize(-0.5)}
                  title="Réduire la taille"
                  aria-label="Réduire la taille"
                  className="h-7 w-6 flex items-center justify-center text-[#334155] hover:bg-[#E7F0FF] cursor-pointer"
                >
                  <Minus size={11} />
                </button>
                <span
                  aria-label="Taille de police"
                  className="px-1.5 text-[11px] font-mono font-semibold tabular-nums text-[#050A38] min-w-[30px] text-center"
                >
                  {activeFontSize}
                </span>
                <button
                  type="button"
                  onMouseDown={preventBlur}
                  onClick={() => adjustFontSize(0.5)}
                  title="Augmenter la taille"
                  aria-label="Augmenter la taille"
                  className="h-7 w-6 flex items-center justify-center text-[#334155] hover:bg-[#E7F0FF] cursor-pointer"
                >
                  <Plus size={11} />
                </button>
              </div>

              <button
                type="button"
                aria-pressed={Boolean(zoneStyle.bold)}
                onMouseDown={preventBlur}
                onClick={() => applyInlineOrZone('bold', { bold: !zoneStyle.bold })}
                title="Gras (Ctrl+B)"
                aria-label="Gras"
                className={`${TOOL_BTN} ml-0.5 ${zoneStyle.bold ? TOOL_BTN_ACTIVE : ''}`}
              >
                <Bold size={13.5} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                aria-pressed={Boolean(zoneStyle.italic)}
                onMouseDown={preventBlur}
                onClick={() => applyInlineOrZone('italic', { italic: !zoneStyle.italic })}
                title="Italique (Ctrl+I)"
                aria-label="Italique"
                className={`${TOOL_BTN} ${zoneStyle.italic ? TOOL_BTN_ACTIVE : ''}`}
              >
                <Italic size={13.5} />
              </button>
              <button
                type="button"
                aria-pressed={Boolean(zoneStyle.underline)}
                onMouseDown={preventBlur}
                onClick={() => applyInlineOrZone('underline', { underline: !zoneStyle.underline })}
                title="Souligné (Ctrl+U)"
                aria-label="Souligné"
                className={`${TOOL_BTN} ${zoneStyle.underline ? TOOL_BTN_ACTIVE : ''}`}
              >
                <Underline size={13.5} />
              </button>
              <button
                type="button"
                aria-pressed={Boolean(zoneStyle.strikethrough)}
                onMouseDown={preventBlur}
                onClick={() =>
                  applyInlineOrZone('strikeThrough', { strikethrough: !zoneStyle.strikethrough })
                }
                title="Barré"
                aria-label="Barré"
                className={`${TOOL_BTN} ${zoneStyle.strikethrough ? TOOL_BTN_ACTIVE : ''}`}
              >
                <Strikethrough size={13.5} />
              </button>

              {/* Casse Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onMouseDown={preventBlur}
                  onClick={(e) => toggleMenu('case', e.currentTarget, 176)}
                  title="Modifier la casse"
                  aria-label="Modifier la casse"
                  aria-expanded={openMenu === 'case'}
                  className={`${TOOL_BTN} px-1 gap-0.5`}
                >
                  <CaseSensitive size={14} />
                  <ChevronDown size={10} />
                </button>
                {openMenu === 'case' && (
                  <div
                    className="fixed w-44 bg-white border border-[#E1EAF8] rounded-lg shadow-lg shadow-[#050A38]/10 p-1 z-50"
                    style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
                  >
                    {[
                      { id: 'upper' as const, label: 'MAJUSCULES' },
                      { id: 'lower' as const, label: 'minuscules' },
                      { id: 'title' as const, label: 'Première Lettre Maj.' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onMouseDown={preventBlur}
                        onClick={() => {
                          onTransformCase(opt.id);
                          setOpenMenu(null);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-md text-left text-xs text-[#050A38] hover:bg-[#E7F0FF] cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Couleur du texte */}
              <div className="relative">
                <button
                  type="button"
                  onMouseDown={preventBlur}
                  onClick={(e) => toggleMenu('color', e.currentTarget, 208)}
                  title="Couleur du texte"
                  aria-label="Couleur du texte"
                  aria-expanded={openMenu === 'color'}
                  className={`${TOOL_BTN} px-1 gap-0.5 flex-col leading-none`}
                >
                  <span className="text-[12px] font-bold leading-none text-[#050A38]">A</span>
                  <span
                    className="w-3.5 h-[2.5px] rounded-full mt-[1px]"
                    style={{ backgroundColor: zoneStyle.color || '#0B1F33' }}
                  />
                </button>
                {openMenu === 'color' && (
                  <div
                    className="fixed w-52 bg-white border border-[#E1EAF8] rounded-xl shadow-lg shadow-[#050A38]/10 p-2.5 z-50 space-y-2"
                    style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
                  >
                    <div className="text-[10.5px] font-semibold text-[#64748B]">
                      Couleur du texte
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {LETTER_TEXT_COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label}
                          aria-label={`Couleur texte ${sw.label}`}
                          onMouseDown={preventBlur}
                          onClick={() => {
                            if (hasTextSelection()) {
                              onExecCommand('foreColor', sw.hex);
                            } else {
                              onUpdateZoneStyle({ color: sw.hex });
                            }
                            setOpenMenu(null);
                          }}
                          className="w-6 h-6 rounded-full border border-white shadow-xs hover:scale-110 transition-transform cursor-pointer"
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onMouseDown={preventBlur}
                      onClick={() => {
                        onUpdateZoneStyle({ color: undefined });
                        setOpenMenu(null);
                      }}
                      className="w-full py-1 text-[11px] font-medium text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] rounded-md cursor-pointer"
                    >
                      Couleur automatique
                    </button>
                  </div>
                )}
              </div>

              {/* Surlignage */}
              <div className="relative">
                <button
                  type="button"
                  onMouseDown={preventBlur}
                  onClick={(e) => toggleMenu('highlight', e.currentTarget, 192)}
                  title="Surligner le texte"
                  aria-label="Surligner le texte"
                  aria-expanded={openMenu === 'highlight'}
                  className={`${TOOL_BTN} px-1 gap-0.5`}
                >
                  <Highlighter size={13} />
                </button>
                {openMenu === 'highlight' && (
                  <div
                    className="fixed w-48 bg-white border border-[#E1EAF8] rounded-xl shadow-lg shadow-[#050A38]/10 p-2.5 z-50 space-y-2"
                    style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
                  >
                    <div className="text-[10.5px] font-semibold text-[#64748B]">
                      Couleur de surlignage
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {LETTER_HIGHLIGHT_SWATCHES.map((sw) => (
                        <button
                          key={sw.label}
                          type="button"
                          title={sw.label}
                          aria-label={`Surlignage ${sw.label}`}
                          onMouseDown={preventBlur}
                          onClick={() => {
                            if (hasTextSelection()) {
                              onExecCommand('hiliteColor', sw.hex || 'transparent');
                            } else {
                              onUpdateZoneStyle({
                                backgroundColor: sw.hex || undefined,
                              });
                            }
                            setOpenMenu(null);
                          }}
                          className={`w-6 h-6 rounded-md border cursor-pointer hover:scale-105 transition-transform flex items-center justify-center ${
                            sw.hex ? 'border-[#CBD5E1]' : 'border-dashed border-[#94A3B8] bg-white'
                          }`}
                          style={sw.hex ? { backgroundColor: sw.hex } : undefined}
                        >
                          {!sw.hex && <Eraser size={11} className="text-[#64748B]" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onMouseDown={preventBlur}
                onClick={onClearZoneFormatting}
                title="Effacer toute la mise en forme de cette zone"
                aria-label="Effacer le formatage"
                className={TOOL_BTN}
              >
                <RemoveFormatting size={13.5} />
              </button>
            </RibbonGroup>

            <div className={GROUP_DIVIDER} aria-hidden="true" />

            {/* Paragraphe */}
            <RibbonGroup label="Paragraphe">
              {[
                { id: 'left' as const, label: 'Aligner à gauche', icon: AlignLeft },
                { id: 'center' as const, label: 'Centrer', icon: AlignCenter },
                { id: 'right' as const, label: 'Aligner à droite', icon: AlignRight },
                { id: 'justify' as const, label: 'Justifier', icon: AlignJustify },
              ].map((al) => {
                const Icon = al.icon;
                const active = activeAlign === al.id;
                return (
                  <button
                    key={al.id}
                    type="button"
                    aria-pressed={active}
                    onMouseDown={preventBlur}
                    onClick={() => onUpdateZoneStyle({ align: al.id })}
                    title={al.label}
                    aria-label={al.label}
                    className={`${TOOL_BTN} ${active ? TOOL_BTN_ACTIVE : ''}`}
                  >
                    <Icon size={13.5} />
                  </button>
                );
              })}

              <button
                type="button"
                onMouseDown={preventBlur}
                onClick={() => onExecCommand('insertUnorderedList')}
                title="Liste à puces"
                aria-label="Liste à puces"
                className={`${TOOL_BTN} ml-0.5`}
              >
                <List size={13.5} />
              </button>
              <button
                type="button"
                onMouseDown={preventBlur}
                onClick={() => onExecCommand('insertOrderedList')}
                title="Liste numérotée"
                aria-label="Liste numérotée"
                className={TOOL_BTN}
              >
                <ListOrdered size={13.5} />
              </button>
              <button
                type="button"
                aria-pressed={Boolean(zoneStyle.indent)}
                onMouseDown={preventBlur}
                onClick={() => onUpdateZoneStyle({ indent: !zoneStyle.indent })}
                title="Alinéa de première ligne"
                aria-label="Alinéa"
                className={`${TOOL_BTN} ${zoneStyle.indent ? TOOL_BTN_ACTIVE : ''}`}
              >
                <Indent size={13.5} />
              </button>

              {/* Interligne */}
              <select
                aria-label="Interligne de la zone"
                value={String(activeLineHeight)}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val)) {
                    onUpdateZoneStyle({ lineHeight: val });
                  }
                }}
                className="h-7 px-1 text-[11px] font-mono text-[#050A38] bg-[#F4F8FF] border border-[#E1EAF8] rounded-[5px] cursor-pointer focus:outline-none focus:border-[#0B56A4] ml-0.5"
              >
                <option value="1.25">1.25×</option>
                <option value="1.38">1.38×</option>
                <option value="1.46">1.46×</option>
                <option value="1.6">1.60×</option>
                <option value="1.8">1.80×</option>
              </select>
            </RibbonGroup>
          </>
        )}

        {ribbonTab === 'insertion' && (
          <>
            <RibbonGroup label="Éléments rapides">
              <button
                type="button"
                onClick={onInsertDate}
                title="Insérer la date du jour"
                className="h-7 px-2 rounded-[5px] inline-flex items-center gap-1.5 text-[11px] font-medium text-[#050A38] bg-[#F4F8FF] hover:bg-[#E7F0FF] hover:text-[#0B56A4] border border-[#E1EAF8] cursor-pointer whitespace-nowrap transition-colors"
              >
                <Calendar size={12.5} className="text-[#0B56A4]" />
                <span>Date</span>
              </button>
              <button
                type="button"
                onClick={onAddParagraph}
                title="Ajouter un paragraphe supplémentaire"
                className="h-7 px-2 rounded-[5px] inline-flex items-center gap-1.5 text-[11px] font-medium text-[#050A38] bg-[#F4F8FF] hover:bg-[#E7F0FF] hover:text-[#0B56A4] border border-[#E1EAF8] cursor-pointer whitespace-nowrap transition-colors ml-1"
              >
                <Plus size={12.5} className="text-[#0B56A4]" />
                <span>Paragraphe</span>
              </button>
              <button
                type="button"
                onClick={onInsertBulletBlock}
                title="Insérer un bloc à puces"
                className="h-7 px-2 rounded-[5px] inline-flex items-center gap-1.5 text-[11px] font-medium text-[#050A38] bg-[#F4F8FF] hover:bg-[#E7F0FF] hover:text-[#0B56A4] border border-[#E1EAF8] cursor-pointer whitespace-nowrap transition-colors ml-1"
              >
                <List size={12.5} className="text-[#0B56A4]" />
                <span>Puces</span>
              </button>
              <button
                type="button"
                onClick={onSyncFromCv}
                title="Importer les coordonnées et infos depuis le CV associé"
                className="h-7 px-2 rounded-[5px] inline-flex items-center gap-1.5 text-[11px] font-medium text-[#050A38] bg-[#F4F8FF] hover:bg-[#E7F0FF] hover:text-[#0B56A4] border border-[#E1EAF8] cursor-pointer whitespace-nowrap transition-colors ml-1"
              >
                <RefreshCw size={12} className="text-[#0B56A4]" />
                <span>Infos CV</span>
              </button>
            </RibbonGroup>

            <div className={GROUP_DIVIDER} aria-hidden="true" />

            <RibbonGroup label="Structures types">
              {COVER_LETTER_PRESETS.map((preset) => {
                const shortLabel =
                  preset.id === 'candidature-ciblee'
                    ? 'Réponse offre'
                    : preset.id === 'candidature-spontanee'
                    ? 'Spontanée'
                    : preset.id === 'stage-premier-emploi'
                    ? 'Stage / Junior'
                    : 'Senior / Mgmt';
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.label}
                    onClick={() => onApplyPreset(preset.id)}
                    className="h-7 px-2 rounded-[5px] text-[11px] font-medium text-[#334155] hover:bg-[#E7F0FF] hover:text-[#0B56A4] border border-[#E1EAF8] bg-white cursor-pointer whitespace-nowrap transition-colors ml-0.5 first:ml-0"
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </RibbonGroup>
          </>
        )}

        {ribbonTab === 'mise-en-page' && (
          <>
            <RibbonGroup label="Marges">
              {[
                { id: 'compact' as const, label: 'Compactes' },
                { id: 'normal' as const, label: 'Standard' },
                { id: 'wide' as const, label: 'Larges' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={activeMarginPreset === m.id}
                  onClick={() => onUpdatePagePrefs({ marginPreset: m.id })}
                  className={`h-7 px-2 rounded-[5px] text-[11px] font-medium border cursor-pointer whitespace-nowrap transition-colors ml-0.5 first:ml-0 ${
                    activeMarginPreset === m.id
                      ? 'bg-[#E7F0FF] border-[#0B56A4]/40 text-[#0B56A4]'
                      : 'bg-white border-[#E1EAF8] text-[#334155] hover:bg-[#F4F8FF]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </RibbonGroup>

            <div className={GROUP_DIVIDER} aria-hidden="true" />

            <RibbonGroup label="Espacement rédaction">
              <div className="flex items-center gap-1 text-[11px] text-[#334155]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePagePrefs({ paragraphGapPx: Math.max(0, paragraphGap - 1) })
                  }
                  aria-label="Réduire espace paragraphes"
                  className={TOOL_BTN}
                >
                  <Minus size={11} />
                </button>
                <span className="font-mono tabular-nums min-w-[30px] text-center">
                  {paragraphGap}px
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePagePrefs({ paragraphGapPx: Math.min(18, paragraphGap + 1) })
                  }
                  aria-label="Augmenter espace paragraphes"
                  className={TOOL_BTN}
                >
                  <Plus size={11} />
                </button>
              </div>
            </RibbonGroup>

            <div className={GROUP_DIVIDER} aria-hidden="true" />

            <RibbonGroup label="Espacement blocs">
              <div className="flex items-center gap-1 text-[11px] text-[#334155]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePagePrefs({ blockGapPx: Math.max(6, blockGap - 2) })
                  }
                  aria-label="Réduire espace blocs"
                  className={TOOL_BTN}
                >
                  <Minus size={11} />
                </button>
                <span className="font-mono tabular-nums min-w-[32px] text-center">
                  {blockGap}px
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePagePrefs({ blockGapPx: Math.min(28, blockGap + 2) })
                  }
                  aria-label="Augmenter espace blocs"
                  className={TOOL_BTN}
                >
                  <Plus size={11} />
                </button>
              </div>
            </RibbonGroup>

            <div className={GROUP_DIVIDER} aria-hidden="true" />

            <RibbonGroup label="Thème">
              <button
                type="button"
                onClick={() => onOpenTab('entetes')}
                className="h-7 px-2.5 rounded-[5px] inline-flex items-center gap-1.5 text-[11px] font-medium bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#050A38] border border-[#E1EAF8] cursor-pointer whitespace-nowrap"
              >
                <LayoutTemplate size={12.5} className="text-[#0B56A4]" />
                <span>En-têtes</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenTab('style')}
                className="h-7 px-2.5 rounded-[5px] inline-flex items-center gap-1.5 text-[11px] font-medium bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#050A38] border border-[#E1EAF8] cursor-pointer whitespace-nowrap ml-1"
              >
                <Palette size={12.5} className="text-[#0B56A4]" />
                <span>Couleurs</span>
              </button>
            </RibbonGroup>

            <div className={GROUP_DIVIDER} aria-hidden="true" />

            <RibbonGroup label="Export & Dossier">
              <button
                type="button"
                onClick={onOpenDossier}
                className="h-7 px-2.5 rounded-[5px] inline-flex items-center gap-1.5 text-[11px] font-medium bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#050A38] border border-[#E1EAF8] cursor-pointer whitespace-nowrap"
              >
                <Eye size={12.5} className="text-[#0B56A4]" />
                <span>Dossier</span>
              </button>
              <button
                type="button"
                onClick={onExportDocx}
                className="h-7 px-2.5 rounded-[5px] inline-flex items-center gap-1.5 text-[11px] font-medium bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#050A38] border border-[#E1EAF8] cursor-pointer whitespace-nowrap ml-1"
              >
                <Download size={12.5} className="text-[#0B56A4]" />
                <span>Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={onExportTxt}
                className="h-7 px-2.5 rounded-[5px] inline-flex items-center gap-1.5 text-[11px] font-medium bg-[#F4F8FF] hover:bg-[#E7F0FF] text-[#050A38] border border-[#E1EAF8] cursor-pointer whitespace-nowrap ml-1"
              >
                <FileText size={12.5} className="text-[#64748B]" />
                <span>.txt</span>
              </button>
            </RibbonGroup>
          </>
        )}
      </div>
    </div>
  );
}
