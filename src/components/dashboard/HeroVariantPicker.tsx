import React from 'react';
import { Check, LayoutTemplate, Sparkles } from 'lucide-react';
import {
  PORTFOLIO_HERO_VARIANTS,
  PortfolioHeroMeta,
  resolveHeroVariant,
} from '../../data/portfolioHeroes';
import { getPortfolioTemplateMeta } from '../../data/portfolioTemplates';
import type { PortfolioHeroVariant, PortfolioThemeId } from '../../types/wemantche';

function HeroMiniSchematic({
  variant,
  accent,
  bg,
  isDark,
}: {
  variant: PortfolioHeroVariant;
  accent: string;
  bg: string;
  isDark: boolean;
}) {
  const ink = isDark ? 'rgba(248,250,252,0.82)' : 'rgba(15,23,42,0.82)';
  const muted = isDark ? 'rgba(248,250,252,0.28)' : 'rgba(15,23,42,0.18)';
  const surface = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)';

  if (variant === 'centered-arch') {
    return (
      <div
        className="w-full aspect-[16/10] rounded-[3px] relative overflow-hidden flex flex-col items-center justify-end p-1.5 border border-black/10"
        style={{ backgroundColor: bg }}
      >
        <div
          className="w-8 h-9 rounded-t-full relative"
          style={{ backgroundColor: `color-mix(in srgb, ${accent} 32%, ${surface})` }}
        >
          <span
            className="absolute -right-2 top-0 w-3 h-3 rounded-full border"
            style={{ borderColor: accent, backgroundColor: bg }}
          />
          <span
            className="absolute -inset-x-1 top-4 h-[1.5px] -rotate-6 rounded-full"
            style={{ backgroundColor: accent }}
          />
        </div>
        <div className="w-12 h-1.5 rounded-xs mt-1" style={{ backgroundColor: ink }} />
        <div className="w-7 h-1 rounded-xs mt-0.5" style={{ backgroundColor: muted }} />
      </div>
    );
  }

  if (variant === 'editorial-glow') {
    return (
      <div
        className="w-full aspect-[16/10] rounded-[3px] relative overflow-hidden flex items-center justify-between gap-1.5 px-2 py-1.5 border border-black/10"
        style={{ backgroundColor: bg }}
      >
        <div className="flex-1 space-y-1">
          <div className="w-6 h-1 rounded-full" style={{ backgroundColor: surface }} />
          <div className="w-11 h-1.5 rounded-xs" style={{ backgroundColor: ink }} />
          <div className="w-8 h-1.5 rounded-xs" style={{ backgroundColor: accent }} />
          <div className="flex gap-1 pt-0.5">
            <div className="w-5 h-1.5 rounded-xs" style={{ backgroundColor: ink }} />
            <div className="w-4 h-1.5 rounded-xs border" style={{ borderColor: muted }} />
          </div>
        </div>
        <div className="relative w-8 h-10 flex items-end justify-center shrink-0">
          <span
            className="absolute inset-0 rounded-full blur-xs opacity-60"
            style={{ backgroundColor: accent }}
          />
          <div className="relative w-6 h-9 rounded-t-full" style={{ backgroundColor: ink, opacity: 0.55 }} />
        </div>
      </div>
    );
  }

  if (variant === 'geometric-circle') {
    return (
      <div
        className="w-full aspect-[16/10] rounded-[3px] relative overflow-hidden flex items-center justify-between gap-1.5 px-2 py-1.5 border border-black/10"
        style={{ backgroundColor: bg }}
      >
        <div className="flex-1 space-y-1">
          <div className="w-5 h-0.5 rounded-full" style={{ backgroundColor: accent }} />
          <div className="w-11 h-1.5 rounded-xs" style={{ backgroundColor: ink }} />
          <div className="w-9 h-1.5 rounded-xs" style={{ backgroundColor: ink }} />
          <div className="w-6 h-2 rounded-full mt-0.5" style={{ backgroundColor: accent }} />
        </div>
        <div className="relative w-9 h-9 flex items-end justify-center shrink-0">
          <div
            className="w-8 h-8 rounded-full"
            style={{ backgroundColor: `color-mix(in srgb, ${accent} 26%, ${surface})` }}
          />
          <span className="w-1.5 h-1.5 rounded-full absolute left-0 top-3" style={{ backgroundColor: accent }} />
          <span className="w-2 h-2 rotate-12 absolute -left-0.5 bottom-0.5 rounded-[1px]" style={{ backgroundColor: accent }} />
        </div>
      </div>
    );
  }

  if (variant === 'glass-showcase') {
    return (
      <div
        className="w-full aspect-[16/10] rounded-[3px] relative overflow-hidden flex items-center justify-between gap-1.5 px-2 py-1.5 border border-black/10"
        style={{ backgroundColor: bg }}
      >
        <div className="flex-1 space-y-1">
          <div className="w-8 h-1 rounded-full" style={{ backgroundColor: muted }} />
          <div className="w-11 h-2.5 rounded-xs" style={{ backgroundColor: ink }} />
          <div className="w-9 h-1 rounded-xs" style={{ backgroundColor: muted }} />
          <div className="w-5 h-1.5 rounded-full mt-0.5" style={{ backgroundColor: ink }} />
        </div>
        <div className="relative w-9 h-11 rounded-[4px] shrink-0" style={{ backgroundColor: accent }}>
          <div
            className="w-5 h-3 rounded-[2px] absolute -right-1 top-1 border border-white/50"
            style={{ backgroundColor: isDark ? 'rgba(15,15,15,0.75)' : 'rgba(255,255,255,0.85)' }}
          />
          <div
            className="w-6 h-2.5 rounded-[2px] absolute -right-1 bottom-1 border border-white/50"
            style={{ backgroundColor: isDark ? 'rgba(15,15,15,0.75)' : 'rgba(255,255,255,0.85)' }}
          />
        </div>
      </div>
    );
  }

  // theme-default
  return (
    <div
      className="w-full aspect-[16/10] rounded-[3px] relative overflow-hidden flex items-center justify-between gap-1.5 px-2 py-1.5 border border-black/10"
      style={{ backgroundColor: bg }}
    >
      <div className="flex-1 space-y-1">
        <div className="w-6 h-1 rounded-full" style={{ backgroundColor: accent }} />
        <div className="w-10 h-1.5 rounded-xs" style={{ backgroundColor: ink }} />
        <div className="w-8 h-1 rounded-xs" style={{ backgroundColor: muted }} />
      </div>
      <div className="w-6 h-8 rounded-[2px] border shrink-0" style={{ backgroundColor: surface, borderColor: muted }} />
    </div>
  );
}

export function HeroVariantPicker({
  themeId,
  value,
  onChange,
}: {
  themeId: PortfolioThemeId;
  value?: PortfolioHeroVariant;
  onChange: (next: PortfolioHeroVariant) => void;
}) {
  const activeVariant = resolveHeroVariant(value);
  const meta = getPortfolioTemplateMeta(themeId);

  if (themeId === 'classic-a4') {
    return (
      <div className="p-2.5 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0] text-[11px] text-[#50575e] flex items-start gap-2">
        <LayoutTemplate size={14} className="shrink-0 mt-0.5 text-[#3858e9]" />
        <span>
          Les styles de héro personnalisés s’appliquent aux 4 modèles portfolio web (Agence, Designer, Développeur, UI/UX).
        </span>
      </div>
    );
  }

  return (
    <div className="p-2.5 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0] space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1e1e1e]">
          <Sparkles size={12} className="text-[#3858e9]" />
          <span>Style du héro</span>
        </div>
        <span className="text-[10px] font-medium text-[#3858e9]">
          Adapté au modèle
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {PORTFOLIO_HERO_VARIANTS.map((heroOpt: PortfolioHeroMeta) => {
          const isSelected = activeVariant === heroOpt.id;
          return (
            <button
              key={heroOpt.id}
              type="button"
              onClick={() => onChange(heroOpt.id)}
              title={heroOpt.description}
              className={`group rounded-[4px] p-1.5 text-left border transition-all cursor-pointer flex flex-col gap-1.5 ${
                heroOpt.id === 'theme-default' ? 'col-span-2' : ''
              } ${
                isSelected
                  ? 'border-[#3858e9] bg-[#f4f6ff] ring-1 ring-[#3858e9]/30'
                  : 'border-[#dcdcde] bg-white hover:border-[#3858e9]/55'
              }`}
            >
              <div className="relative">
                <HeroMiniSchematic
                  variant={heroOpt.id}
                  accent={meta.defaultAccent}
                  bg={meta.canvasBg}
                  isDark={meta.isDark}
                />
                {isSelected && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#3858e9] text-white flex items-center justify-center shadow-xs">
                    <Check size={10} />
                  </span>
                )}
              </div>
              <div className="min-w-0 px-0.5">
                <div className="text-[10.5px] font-semibold text-[#1e1e1e] truncate leading-tight">
                  {heroOpt.name}
                </div>
                <div className="text-[9.5px] text-[#64748b] truncate">
                  {heroOpt.tagline}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
