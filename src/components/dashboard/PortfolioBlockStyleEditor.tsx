import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  RotateCcw,
} from 'lucide-react';
import { PortfolioSectionVisualStyle } from '../../types/wemantche';

interface PortfolioBlockStyleEditorProps {
  value?: PortfolioSectionVisualStyle;
  accentFallback?: string;
  onChange: (next: PortfolioSectionVisualStyle | undefined) => void;
}

const INPUT_CLS =
  'w-full h-7 px-2 rounded-[2px] border border-[#8c8f94] bg-white text-[11px] text-[#1e1e1e] focus:outline-none focus:border-[#3858e9]';

const QUICK_COLORS = [
  '#ffffff',
  '#f8fafc',
  '#0f172a',
  '#111827',
  '#fef3c7',
  '#dbeafe',
  '#dcfce7',
  '#3858e9',
  '#f59e0b',
  '#10b981',
  '#e11d48',
];

/**
 * Inspecteur de style visuel par bloc dans Blocs WP :
 * tailles, alignement, couleurs, espacements, largeur, arrondis, colonnes et réinitialisation.
 */
export function PortfolioBlockStyleEditor({
  value,
  accentFallback = '#3858e9',
  onChange,
}: PortfolioBlockStyleEditorProps) {
  const vs = value || {};

  const update = <K extends keyof PortfolioSectionVisualStyle>(
    key: K,
    val: PortfolioSectionVisualStyle[K]
  ) => {
    onChange({ ...vs, [key]: val });
  };

  const hasCustomStyle = Object.values(vs).some((v) => v !== undefined && v !== '');

  return (
    <div className="space-y-4">
      {/* Header + Reset */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#1e1e1e]">
          Apparence de ce bloc
        </span>
        <button
          type="button"
          disabled={!hasCustomStyle}
          onClick={() => onChange(undefined)}
          className="h-6 px-2 rounded-[2px] border border-[#dcdcde] bg-white hover:bg-[#f0f0f0] disabled:opacity-40 text-[10.5px] font-medium text-[#50575e] inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw size={10} />
          <span>Réinitialiser</span>
        </button>
      </div>

      {/* Text & Heading Scale */}
      <div className="space-y-2.5 pt-2 border-t border-[#e0e0e0]">
        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#757575]">
          Typographie
        </div>

        <div className="space-y-1">
          <label className="text-[11px] text-[#50575e]">Taille du titre</label>
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'sm', label: 'S' },
                { id: 'md', label: 'M' },
                { id: 'lg', label: 'L' },
                { id: 'xl', label: 'XL' },
              ] as const
            ).map((opt) => {
              const active = (vs.headingScale || 'md') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update('headingScale', opt.id)}
                  className={`h-7 rounded-[2px] border text-[11px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[#3858e9] bg-[#3858e9] text-white'
                      : 'border-[#dcdcde] bg-white text-[#1e1e1e] hover:bg-[#f0f0f0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#50575e]">
            <span>Taille du texte</span>
            <span className="font-mono text-[#1e1e1e]">{vs.bodySizePx || 15}px</span>
          </div>
          <input
            type="range"
            min={12}
            max={24}
            step={1}
            value={vs.bodySizePx || 15}
            onChange={(e) => update('bodySizePx', Number(e.target.value))}
            className="w-full accent-[#3858e9] cursor-pointer"
          />
          <div className="grid grid-cols-5 gap-1 pt-0.5">
            {(
              [
                { id: 'sm', label: 'XS', px: 13 },
                { id: 'md', label: 'S', px: 15 },
                { id: 'lg', label: 'M', px: 17 },
                { id: 'xl', label: 'L', px: 19 },
                { id: '2xl', label: 'XL', px: 22 },
              ] as const
            ).map((opt) => {
              const active = vs.fontScale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onChange({ ...vs, fontScale: opt.id, bodySizePx: opt.px })
                  }
                  className={`h-6 rounded-[2px] border text-[10px] font-medium cursor-pointer ${
                    active
                      ? 'border-[#3858e9] bg-[#f4f6ff] text-[#3858e9]'
                      : 'border-[#dcdcde] bg-white text-[#50575e] hover:bg-[#f0f0f0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Alignment */}
        <div className="space-y-1">
          <label className="text-[11px] text-[#50575e]">Alignement</label>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'left', label: 'Gauche', icon: AlignLeft },
                { id: 'center', label: 'Centre', icon: AlignCenter },
                { id: 'right', label: 'Droite', icon: AlignRight },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = (vs.alignment || 'left') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update('alignment', opt.id)}
                  className={`h-7 rounded-[2px] border text-[10.5px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer ${
                    active
                      ? 'border-[#3858e9] bg-[#3858e9] text-white'
                      : 'border-[#dcdcde] bg-white text-[#1e1e1e] hover:bg-[#f0f0f0]'
                  }`}
                >
                  <Icon size={12} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Colors */}
      <div className="space-y-2.5 pt-2 border-t border-[#e0e0e0]">
        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#757575]">
          Couleurs
        </div>

        {(
          [
            { key: 'backgroundColor', label: 'Fond du bloc', placeholder: 'Thème par défaut' },
            { key: 'textColor', label: 'Couleur du texte', placeholder: 'Thème par défaut' },
            { key: 'accentColor', label: 'Couleur d’accent', placeholder: accentFallback },
          ] as const
        ).map((c) => {
          const val = vs[c.key] || '';
          return (
            <div key={c.key} className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#50575e]">
                <span>{c.label}</span>
                {val && (
                  <button
                    type="button"
                    onClick={() => update(c.key, undefined)}
                    className="text-[10px] text-[#3858e9] hover:underline cursor-pointer"
                  >
                    Effacer
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(val) ? val : c.key === 'accentColor' ? accentFallback : '#ffffff'}
                  onChange={(e) => update(c.key, e.target.value)}
                  className="h-7 w-9 rounded-[2px] border border-[#8c8f94] bg-white p-0.5 cursor-pointer shrink-0"
                  aria-label={c.label}
                />
                <input
                  type="text"
                  value={val}
                  onChange={(e) => update(c.key, e.target.value || undefined)}
                  placeholder={c.placeholder}
                  className={INPUT_CLS}
                />
              </div>
            </div>
          );
        })}

        <div className="flex flex-wrap gap-1 pt-0.5">
          {QUICK_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              title={`Fond ${hex}`}
              onClick={() => update('backgroundColor', hex)}
              className="w-5 h-5 rounded-[2px] border border-black/20 cursor-pointer hover:scale-110 transition-transform"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>

      {/* Spacing, Width, Radius, Columns, Divider */}
      <div className="space-y-2.5 pt-2 border-t border-[#e0e0e0]">
        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#757575]">
          Espacements &amp; disposition
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10.5px] text-[#50575e]">Espacement vertical</label>
            <select
              value={vs.paddingY || 'normal'}
              onChange={(e) =>
                update('paddingY', e.target.value as PortfolioSectionVisualStyle['paddingY'])
              }
              className={INPUT_CLS}
            >
              <option value="compact">Compact</option>
              <option value="normal">Normal</option>
              <option value="spacious">Aéré</option>
              <option value="hero">Héro</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10.5px] text-[#50575e]">Largeur du contenu</label>
            <select
              value={vs.maxWidth || 'normal'}
              onChange={(e) =>
                update('maxWidth', e.target.value as PortfolioSectionVisualStyle['maxWidth'])
              }
              className={INPUT_CLS}
            >
              <option value="narrow">Étroite</option>
              <option value="normal">Normale</option>
              <option value="wide">Large</option>
              <option value="full">Pleine largeur</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10.5px] text-[#50575e]">Arrondis</label>
            <select
              value={vs.radius || 'md'}
              onChange={(e) =>
                update('radius', e.target.value as PortfolioSectionVisualStyle['radius'])
              }
              className={INPUT_CLS}
            >
              <option value="none">Aucun</option>
              <option value="sm">Léger</option>
              <option value="md">Moyen</option>
              <option value="lg">Arrondi</option>
              <option value="pill">Pilule</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10.5px] text-[#50575e]">Colonnes</label>
            <select
              value={vs.columns || ''}
              onChange={(e) =>
                update(
                  'columns',
                  e.target.value ? (Number(e.target.value) as 1 | 2 | 3 | 4) : undefined
                )
              }
              className={INPUT_CLS}
            >
              <option value="">Auto</option>
              <option value="1">1 colonne</option>
              <option value="2">2 colonnes</option>
              <option value="3">3 colonnes</option>
              <option value="4">4 colonnes</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10.5px] text-[#50575e]">Séparateur supérieur</label>
          <select
            value={vs.divider || 'line'}
            onChange={(e) =>
              update('divider', e.target.value as PortfolioSectionVisualStyle['divider'])
            }
            className={INPUT_CLS}
          >
            <option value="none">Aucun</option>
            <option value="line">Ligne fine</option>
            <option value="gradient-line">Ligne dégradée</option>
            <option value="double">Double ligne</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[10.5px] text-[#50575e]">Surtitre (Eyebrow)</label>
          <input
            type="text"
            value={vs.eyebrow || ''}
            onChange={(e) => update('eyebrow', e.target.value || undefined)}
            placeholder="Ex. Étude de cas"
            className={INPUT_CLS}
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10.5px] text-[#50575e]">Mention discrète</label>
          <input
            type="text"
            value={vs.badgeText || ''}
            onChange={(e) => update('badgeText', e.target.value || undefined)}
            placeholder="Ex. 2026"
            className={INPUT_CLS}
          />
        </div>
      </div>
    </div>
  );
}
