import React from 'react';
import { Check, Moon, Palette, RotateCcw, Sliders, Sun } from 'lucide-react';
import {
  PortfolioColorMode,
  PortfolioDensity,
  PortfolioFontPairing,
  PortfolioGridStyle,
  PortfolioRadiusStyle,
  PortfolioStyleConfig,
  PortfolioThemeId,
} from '../../types/wemantche';
import {
  getDefaultStyleForTheme,
  PORTFOLIO_DESIGN_PRESETS,
  PORTFOLIO_FONT_PAIRINGS,
  PORTFOLIO_PALETTES,
} from '../../utils/portfolioSchema';

interface PortfolioThemePanelProps {
  themeId: PortfolioThemeId;
  style: PortfolioStyleConfig;
  onChangeStyle: (next: PortfolioStyleConfig) => void;
  onApplyPreset: (themeId: PortfolioThemeId, style: PortfolioStyleConfig) => void;
  embedded?: boolean;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';

export function PortfolioThemePanel({
  themeId,
  style,
  onChangeStyle,
  onApplyPreset,
  embedded = false,
}: PortfolioThemePanelProps) {
  const update = <K extends keyof PortfolioStyleConfig>(key: K, value: PortfolioStyleConfig[K]) => {
    onChangeStyle({ ...style, [key]: value });
  };

  const activePalette =
    PORTFOLIO_PALETTES.find((p) => p.id === style.paletteId) || PORTFOLIO_PALETTES[0];
  const currentAccent = style.accentColor || activePalette.accent;

  return (
    <div className="space-y-6">
      {/* 1-Click Complete Design Presets */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
            <Sliders size={14} className="text-[#0057B8]" />
            <span>Préréglages complets en 1 clic</span>
          </div>
          <button
            type="button"
            onClick={() => onChangeStyle(getDefaultStyleForTheme(themeId))}
            className="text-[11px] font-semibold text-[#0057B8] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw size={11} />
            <span>Style par défaut</span>
          </button>
        </div>

        <div className={embedded ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5'}>
          {PORTFOLIO_DESIGN_PRESETS.map((preset) => {
            const pal = PORTFOLIO_PALETTES.find((p) => p.id === preset.style.paletteId);
            const isSelected =
              themeId === preset.themeId &&
              style.paletteId === preset.style.paletteId &&
              style.colorMode === preset.style.colorMode &&
              style.fontPairing === preset.style.fontPairing;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.themeId, preset.style)}
                className={`text-left p-3 rounded-lg border transition-all cursor-pointer space-y-1.5 ${FOCUS_RING} ${
                  isSelected
                    ? 'border-[#0057B8] bg-[#F4F8FF] ring-1 ring-[#0057B8]/25'
                    : 'border-[#DCE7F0] bg-white hover:border-[#94B8E0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/10"
                      style={{
                        backgroundColor:
                          preset.style.colorMode === 'dark' ? pal?.darkBg : pal?.lightBg,
                      }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: pal?.accent }}
                    />
                  </div>
                  {isSelected && <Check size={13} className="text-[#0057B8]" />}
                </div>
                <div className="text-xs font-bold text-[#0B1F33]">{preset.label}</div>
                <div className="text-[11px] text-[#64748B] leading-snug">
                  {preset.description}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Palettes & Custom Accent */}
      <div className={embedded ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 lg:grid-cols-12 gap-5'}>
        <div className={embedded ? 'space-y-2.5' : 'lg:col-span-8 space-y-2.5'}>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
            <Palette size={14} className="text-[#0057B8]" />
            <span>Palette de couleurs</span>
          </div>
          <div className={embedded ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-2 sm:grid-cols-3 gap-2'}>
            {PORTFOLIO_PALETTES.map((pal) => {
              const active = style.paletteId === pal.id;
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => onChangeStyle({ ...style, paletteId: pal.id, accentColor: undefined })}
                  className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-2.5 ${FOCUS_RING} ${
                    active
                      ? 'border-[#0057B8] bg-[#F4F8FF]'
                      : 'border-[#DCE7F0] bg-white hover:border-[#94B8E0]'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-md shrink-0 border border-black/10"
                    style={{ backgroundColor: pal.accent }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#0B1F33] truncate">{pal.name}</div>
                    <div className="text-[10px] text-[#64748B] truncate">{pal.accent}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className={embedded ? 'space-y-4' : 'lg:col-span-4 space-y-4'}>
          {/* Light / Dark / Auto */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-[#0B1F33]">Ambiance</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0]">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'light', label: 'Clair', icon: <Sun size={12} /> },
                  { id: 'dark', label: 'Sombre', icon: <Moon size={12} /> },
                ] as Array<{ id: PortfolioColorMode; label: string; icon?: React.ReactNode }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => update('colorMode', m.id)}
                  className={`h-8 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    style.colorMode === m.id
                      ? 'bg-white text-[#0B1F33] shadow-2xs'
                      : 'text-[#5B7083] hover:text-[#0B1F33]'
                  }`}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Accent Hex */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0B1F33]">Couleur d’accent libre</span>
              {style.accentColor && (
                <button
                  type="button"
                  onClick={() => update('accentColor', undefined)}
                  className="text-[11px] font-medium text-[#0057B8] hover:underline cursor-pointer"
                >
                  Auto
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={currentAccent}
                onChange={(e) => update('accentColor', e.target.value.toUpperCase())}
                aria-label="Choisir la couleur d'accent"
                className="w-10 h-9 rounded-lg border border-[#DCE7F0] bg-white p-0.5 cursor-pointer"
              />
              <input
                type="text"
                value={currentAccent}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  if (/^#[0-9a-fA-F]{0,6}$/.test(val)) {
                    update('accentColor', val.length === 7 ? val.toUpperCase() : style.accentColor);
                  }
                }}
                aria-label="Code couleur hexadécimal"
                className={`flex-1 h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs font-mono text-[#0B1F33] ${FOCUS_RING}`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Typography, Radius, Density, Layout */}
      <div className={embedded ? 'grid grid-cols-1 gap-3.5 pt-3 border-t border-[#E2E8F0]' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[#E2E8F0]'}>
        <div className="space-y-1.5">
          <label htmlFor="pf-font-select" className="block text-xs font-bold text-[#0B1F33]">
            Typographie
          </label>
          <select
            id="pf-font-select"
            value={style.fontPairing}
            onChange={(e) => update('fontPairing', e.target.value as PortfolioFontPairing)}
            className={`w-full h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] ${FOCUS_RING}`}
          >
            {(Object.keys(PORTFOLIO_FONT_PAIRINGS) as PortfolioFontPairing[]).map((fp) => (
              <option key={fp} value={fp}>
                {PORTFOLIO_FONT_PAIRINGS[fp].label} — {PORTFOLIO_FONT_PAIRINGS[fp].description}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-[#0B1F33]">Arrondis</span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0]">
            {(
              [
                { id: 'sharp', label: 'Strict' },
                { id: 'soft', label: 'Doux' },
                { id: 'rounded', label: 'Rond' },
              ] as Array<{ id: PortfolioRadiusStyle; label: string }>
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => update('radius', r.id)}
                className={`h-7 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                  style.radius === r.id ? 'bg-white text-[#0B1F33] shadow-2xs' : 'text-[#5B7083]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-[#0B1F33]">Espacement</span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0]">
            {(
              [
                { id: 'compact', label: 'Serré' },
                { id: 'normal', label: 'Normal' },
                { id: 'airy', label: 'Aéré' },
              ] as Array<{ id: PortfolioDensity; label: string }>
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => update('density', d.id)}
                className={`h-7 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                  style.density === d.id ? 'bg-white text-[#0B1F33] shadow-2xs' : 'text-[#5B7083]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-[#0B1F33]">Affichage projets</span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0]">
            {(
              [
                { id: 'grid', label: 'Grille' },
                { id: 'bento', label: 'Bento' },
                { id: 'list', label: 'Liste' },
              ] as Array<{ id: PortfolioGridStyle; label: string }>
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => update('projectLayout', l.id)}
                className={`h-7 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                  style.projectLayout === l.id
                    ? 'bg-white text-[#0B1F33] shadow-2xs'
                    : 'text-[#5B7083]'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grid columns */}
      <div className="flex items-center justify-between gap-4 pt-1">
        <div className="text-xs text-[#5B7083]">
          Nombre de colonnes pour les grilles de projets et services
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0]">
          {([2, 3] as Array<2 | 3>).map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => update('gridColumns', col)}
              className={`h-7 px-3 rounded-md text-xs font-semibold font-mono cursor-pointer transition-colors ${
                style.gridColumns === col
                  ? 'bg-white text-[#0B1F33] shadow-2xs'
                  : 'text-[#5B7083]'
              }`}
            >
              {col} col.
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
