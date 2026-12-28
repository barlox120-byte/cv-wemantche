import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Link2,
  Menu,
  PanelBottom,
  Pin,
  Plus,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import {
  PortfolioNavbarConfig,
  PortfolioNavbarCustomLink,
  PortfolioNavbarRadius,
  PortfolioNavbarStyle,
  PortfolioNavbarSurface,
  PortfolioSection,
} from '../../types/wemantche';
import {
  MAX_NAVBAR_CUSTOM_LINKS,
  getDefaultNavbarConfig,
  normalizeNavbarConfig,
  sanitizeNavbarHref,
} from '../../utils/portfolioNavbar';

interface PortfolioNavbarEditorProps {
  value: PortfolioNavbarConfig | undefined;
  sections: PortfolioSection[];
  brandFallback?: string;
  onChange: (next: PortfolioNavbarConfig) => void;
}

const STYLE_OPTIONS: Array<{
  id: PortfolioNavbarStyle;
  label: string;
  desc: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { id: 'floating', label: 'Flottant', desc: 'Capsule en haut', icon: Layers },
  { id: 'floating-dock', label: 'Dock bas', desc: 'Flottant en bas', icon: PanelBottom },
  { id: 'sticky', label: 'Collant', desc: 'Fixé pleine largeur', icon: Pin },
  { id: 'static', label: 'Standard', desc: 'En haut de page', icon: Square },
];

const SURFACE_OPTIONS: Array<{ id: PortfolioNavbarSurface; label: string }> = [
  { id: 'glass', label: 'Verre' },
  { id: 'solid', label: 'Plein' },
  { id: 'minimal', label: 'Épuré' },
];

const RADIUS_OPTIONS: Array<{ id: PortfolioNavbarRadius; label: string }> = [
  { id: 'pill', label: 'Pilule' },
  { id: 'rounded', label: 'Arrondi' },
  { id: 'square', label: 'Carré' },
];

export function PortfolioNavbarEditor({
  value,
  sections,
  brandFallback = 'Votre Nom',
  onChange,
}: PortfolioNavbarEditorProps) {
  const config = normalizeNavbarConfig(value, sections);
  const [newLabel, setNewLabel] = useState('');
  const [newHref, setNewHref] = useState('');
  const [newError, setNewError] = useState('');

  const sectionTypeMap = new Map<string, PortfolioSection>();
  sections.forEach((s) => sectionTypeMap.set(s.id, s));

  const updateField = <K extends keyof PortfolioNavbarConfig>(
    key: K,
    val: PortfolioNavbarConfig[K]
  ) => {
    onChange({ ...config, [key]: val });
  };

  const updateItem = (idx: number, patch: Partial<PortfolioNavbarConfig['items'][number]>) => {
    const nextItems = config.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    onChange({ ...config, items: nextItems });
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= config.items.length) return;
    const nextItems = [...config.items];
    const [moved] = nextItems.splice(idx, 1);
    nextItems.splice(target, 0, moved);
    onChange({ ...config, items: nextItems });
  };

  const customLinks = config.customLinks || [];

  const handleAddCustomLink = () => {
    const label = newLabel.trim().slice(0, 28);
    const safeHref = sanitizeNavbarHref(newHref);
    if (!label) {
      setNewError('Indiquez un libellé court pour ce lien.');
      return;
    }
    if (!safeHref) {
      setNewError('URL invalide (utilisez https://, mailto:, tel: ou #section).');
      return;
    }
    if (customLinks.length >= MAX_NAVBAR_CUSTOM_LINKS) {
      setNewError(`Maximum ${MAX_NAVBAR_CUSTOM_LINKS} liens personnalisés.`);
      return;
    }
    const id = `link-${Date.now().toString(36).slice(-6)}`;
    const nextLink: PortfolioNavbarCustomLink = {
      id,
      label,
      href: safeHref,
      openInNewTab: /^https?:\/\//i.test(safeHref),
      hidden: false,
    };
    onChange({ ...config, customLinks: [...customLinks, nextLink] });
    setNewLabel('');
    setNewHref('');
    setNewError('');
  };

  const updateCustomLink = (id: string, patch: Partial<PortfolioNavbarCustomLink>) => {
    const next = customLinks.map((lnk) => (lnk.id === id ? { ...lnk, ...patch } : lnk));
    onChange({ ...config, customLinks: next });
  };

  const removeCustomLink = (id: string) => {
    onChange({ ...config, customLinks: customLinks.filter((lnk) => lnk.id !== id) });
  };

  const previewVisibleLinks = config.items
    .filter((it) => !it.hidden && sectionTypeMap.get(it.sectionId)?.enabled !== false)
    .slice(0, 3);
  const previewRadius =
    config.radius === 'square'
      ? 'rounded-md'
      : config.radius === 'rounded'
        ? 'rounded-xl'
        : 'rounded-full';
  const previewSurface =
    config.surface === 'solid'
      ? 'bg-white border border-[#CBD5E1] shadow-md'
      : config.surface === 'minimal'
        ? 'bg-white/60 border border-[#CBD5E1]/70 backdrop-blur-xs'
        : 'bg-white/82 border border-white/90 shadow-md backdrop-blur-md';
  const displayBrand = config.brandLabel?.trim() || brandFallback;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-xs font-bold text-[#0B1F33] flex items-center gap-1.5">
            <Menu size={13} className="text-[#0057B8]" />
            <span>Menu flottant & navigation</span>
          </h3>
          <p className="text-[11px] text-[#5B7083] leading-relaxed">
            Personnalisez le menu flottant en haut ou en dock bas, son apparence et ses liens.
          </p>
        </div>
        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0B1F33] cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => updateField('enabled', e.target.checked)}
            className="accent-[#0057B8]"
          />
          <span>Actif</span>
        </label>
      </div>

      {/* Live Mini Preview */}
      {config.enabled && (
        <div
          aria-label="Aperçu miniature du menu"
          className={`relative h-24 rounded-xl bg-gradient-to-br from-[#DCE8F7] via-[#EEF4FB] to-[#E2ECF8] border border-[#C9DAEE] overflow-hidden p-2.5 flex flex-col ${
            config.style === 'floating-dock' ? 'justify-end' : 'justify-start'
          }`}
        >
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 space-y-1.5 pointer-events-none opacity-45">
            <div className="h-2 w-2/3 rounded-full bg-[#94A3B8]" />
            <div className="h-1.5 w-1/2 rounded-full bg-[#CBD5E1]" />
          </div>

          <div
            className={`relative z-10 w-full flex items-center justify-between gap-2 px-2.5 py-1.5 ${
              config.style === 'floating' || config.style === 'floating-dock'
                ? `${previewRadius} ${previewSurface}`
                : 'rounded-md bg-white/95 border-b border-[#CBD5E1]'
            }`}
          >
            {config.style === 'floating-dock' ? (
              <span className={`px-1.5 py-0.5 text-[9.5px] font-bold bg-[#EAF2F8] text-[#0B1F33] ${previewRadius}`}>
                ↑
              </span>
            ) : config.showBrand !== false ? (
              <span className="text-[10px] font-bold text-[#0B1F33] truncate max-w-[72px]">
                {displayBrand}
              </span>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-1 min-w-0 overflow-hidden">
              {previewVisibleLinks.map((it, i) => (
                <span
                  key={it.sectionId}
                  className={`px-1.5 py-0.5 text-[9px] font-medium truncate max-w-[54px] ${previewRadius} ${
                    i === 0 && config.showScrollSpy !== false
                      ? 'bg-[#0057B8]/15 text-[#0057B8] font-semibold'
                      : 'text-[#475569]'
                  }`}
                >
                  {it.label}
                </span>
              ))}
              {customLinks.filter((l) => !l.hidden).slice(0, 1).map((l) => (
                <span
                  key={l.id}
                  className="px-1 py-0.5 text-[9px] font-medium text-[#0057B8] truncate max-w-[44px]"
                >
                  {l.label}
                </span>
              ))}
            </div>

            {config.showContactButton !== false && (
              <span
                className={`px-2 py-0.5 text-[9px] font-semibold bg-[#0057B8] text-white whitespace-nowrap shrink-0 ${previewRadius}`}
              >
                {config.contactLabel || 'Contact'}
              </span>
            )}
          </div>
        </div>
      )}

      {config.enabled && (
        <>
          {/* 4 Menu Style Options */}
          <div className="grid grid-cols-2 gap-2">
            {STYLE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = config.style === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateField('style', opt.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                    active
                      ? 'border-[#0057B8] bg-[#F4F8FF] ring-2 ring-[#0057B8]/15'
                      : 'border-[#DCE7F0] bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Icon
                      size={14}
                      className={active ? 'text-[#0057B8]' : 'text-[#64748B]'}
                    />
                    <span className="text-[11px] font-bold text-[#0B1F33]">{opt.label}</span>
                  </div>
                  <div className="text-[10px] text-[#64748B] leading-tight">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          {/* Appearance: Surface & Radius */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <div className="text-[10.5px] font-bold text-[#0B1F33]">Style visuel</div>
              <div className="flex rounded-lg border border-[#DCE7F0] bg-[#F4F8FC] p-0.5 gap-0.5">
                {SURFACE_OPTIONS.map((opt) => {
                  const active = (config.surface || 'glass') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField('surface', opt.id)}
                      className={`flex-1 h-7 rounded-md text-[10.5px] font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-white text-[#0057B8] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0B1F33]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10.5px] font-bold text-[#0B1F33]">Forme</div>
              <div className="flex rounded-lg border border-[#DCE7F0] bg-[#F4F8FC] p-0.5 gap-0.5">
                {RADIUS_OPTIONS.map((opt) => {
                  const active = (config.radius || 'pill') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField('radius', opt.id)}
                      className={`flex-1 h-7 rounded-md text-[10.5px] font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-white text-[#0057B8] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0B1F33]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Scroll-spy toggle */}
          <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs cursor-pointer">
            <span className="font-medium text-[#0B1F33]">Surligner la section active</span>
            <input
              type="checkbox"
              checked={config.showScrollSpy !== false}
              onChange={(e) => updateField('showScrollSpy', e.target.checked)}
              className="accent-[#0057B8]"
            />
          </label>

          {/* Brand & CTA */}
          <div className="grid grid-cols-1 gap-2">
            <div className="px-3 py-2 rounded-lg border border-[#E2E8F0] space-y-2">
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span className="font-medium text-[#0B1F33]">Afficher mon nom / marque</span>
                <input
                  type="checkbox"
                  checked={config.showBrand !== false}
                  onChange={(e) => updateField('showBrand', e.target.checked)}
                  className="accent-[#0057B8]"
                />
              </label>
              {config.showBrand !== false && (
                <input
                  type="text"
                  maxLength={32}
                  value={config.brandLabel || ''}
                  onChange={(e) =>
                    updateField('brandLabel', e.target.value ? e.target.value : undefined)
                  }
                  placeholder={`Texte personnalisé (défaut : ${brandFallback})`}
                  className="w-full h-8 px-2.5 rounded-lg border border-[#DCE7F0] text-xs text-[#0B1F33] outline-none focus:border-[#0057B8]"
                />
              )}
            </div>

            <div className="px-3 py-2 rounded-lg border border-[#E2E8F0] space-y-2">
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span className="font-medium text-[#0B1F33]">Afficher le bouton Contact</span>
                <input
                  type="checkbox"
                  checked={config.showContactButton !== false}
                  onChange={(e) => updateField('showContactButton', e.target.checked)}
                  className="accent-[#0057B8]"
                />
              </label>
              {config.showContactButton !== false && (
                <input
                  type="text"
                  maxLength={28}
                  value={config.contactLabel || 'Contact'}
                  onChange={(e) => updateField('contactLabel', e.target.value)}
                  placeholder="Libellé du bouton"
                  className="w-full h-8 px-2.5 rounded-lg border border-[#DCE7F0] text-xs text-[#0B1F33] outline-none focus:border-[#0057B8]"
                />
              )}
            </div>
          </div>

          {/* Section Links */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-[#0B1F33]">
              Liens vers les sections ({config.items.filter((it) => !it.hidden).length} visibles)
            </div>
            {config.items.length === 0 ? (
              <div className="p-3 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0] text-[11px] text-[#5B7083]">
                Aucune section configurée sur ce modèle.
              </div>
            ) : (
              <ul className="space-y-1.5">
                {config.items.map((item, idx) => {
                  const sec = sectionTypeMap.get(item.sectionId);
                  const secDisabled = sec ? !sec.enabled : false;
                  return (
                    <li
                      key={item.sectionId}
                      className={`p-2 rounded-lg border flex items-center gap-2 ${
                        item.hidden || secDisabled
                          ? 'border-[#E2E8F0] bg-[#F8FAFC] opacity-75'
                          : 'border-[#DCE7F0] bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => updateItem(idx, { hidden: !item.hidden })}
                        title={item.hidden ? 'Afficher dans le menu' : 'Masquer du menu'}
                        className={`h-7 w-7 rounded-md flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          item.hidden
                            ? 'text-[#94A3B8] hover:bg-slate-200'
                            : 'text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0]'
                        }`}
                      >
                        {item.hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>

                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          maxLength={32}
                          value={item.label}
                          onChange={(e) => updateItem(idx, { label: e.target.value })}
                          className="w-full h-7 px-2 rounded border border-transparent hover:border-[#DCE7F0] focus:border-[#0057B8] bg-transparent text-xs font-medium text-[#0B1F33] outline-none"
                        />
                        {secDisabled && (
                          <div className="text-[9.5px] text-amber-700 px-2">
                            Section masquée sur la page
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          aria-label="Monter"
                          className="h-6 w-6 rounded hover:bg-[#EAF2F8] text-[#5B7083] flex items-center justify-center cursor-pointer disabled:opacity-30"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === config.items.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          aria-label="Descendre"
                          className="h-6 w-6 rounded hover:bg-[#EAF2F8] text-[#5B7083] flex items-center justify-center cursor-pointer disabled:opacity-30"
                        >
                          <ArrowDown size={12} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Custom External / Anchor Links */}
          <div className="pt-3 border-t border-[#E6EEF5] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold text-[#0B1F33] flex items-center gap-1.5">
                <Link2 size={12} className="text-[#0057B8]" />
                <span>Liens personnalisés ({customLinks.length}/{MAX_NAVBAR_CUSTOM_LINKS})</span>
              </div>
            </div>

            {customLinks.length > 0 && (
              <ul className="space-y-1.5">
                {customLinks.map((lnk) => (
                  <li
                    key={lnk.id}
                    className={`p-2 rounded-lg border flex items-center gap-2 ${
                      lnk.hidden
                        ? 'border-[#E2E8F0] bg-[#F8FAFC] opacity-75'
                        : 'border-[#DCE7F0] bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => updateCustomLink(lnk.id, { hidden: !lnk.hidden })}
                      title={lnk.hidden ? 'Afficher ce lien' : 'Masquer ce lien'}
                      className={`h-7 w-7 rounded-md flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        lnk.hidden
                          ? 'text-[#94A3B8] hover:bg-slate-200'
                          : 'text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0]'
                      }`}
                    >
                      {lnk.hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-[#0B1F33] truncate flex items-center gap-1">
                        <span className="truncate">{lnk.label}</span>
                        {/^https?:\/\//i.test(lnk.href) && (
                          <ExternalLink size={10} className="text-[#64748B] shrink-0" />
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-[#64748B] truncate">{lnk.href}</div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCustomLink(lnk.id)}
                      aria-label={`Supprimer ${lnk.label}`}
                      className="h-7 w-7 rounded-md hover:bg-red-50 text-[#94A3B8] hover:text-red-600 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {customLinks.length < MAX_NAVBAR_CUSTOM_LINKS && (
              <div className="p-2.5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] space-y-2">
                <div className="grid grid-cols-1 gap-1.5">
                  <input
                    type="text"
                    maxLength={28}
                    value={newLabel}
                    onChange={(e) => {
                      setNewLabel(e.target.value);
                      if (newError) setNewError('');
                    }}
                    placeholder="Libellé (ex: GitHub, LinkedIn, Blog)"
                    className="w-full h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] outline-none focus:border-[#0057B8]"
                  />
                  <input
                    type="text"
                    maxLength={320}
                    value={newHref}
                    onChange={(e) => {
                      setNewHref(e.target.value);
                      if (newError) setNewError('');
                    }}
                    placeholder="https://... ou mailto:... ou #pf-contact"
                    className="w-full h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white text-xs font-mono text-[#0B1F33] outline-none focus:border-[#0057B8]"
                  />
                </div>
                {newError && <p className="text-[10.5px] text-red-600">{newError}</p>}
                <button
                  type="button"
                  onClick={handleAddCustomLink}
                  className="w-full h-8 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus size={13} />
                  <span>Ajouter un lien au menu</span>
                </button>
              </div>
            )}
          </div>

          {/* Reset to default floating menu */}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => onChange(getDefaultNavbarConfig(sections))}
              className="text-[11px] font-semibold text-[#5B7083] hover:text-[#0057B8] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Réinitialiser le menu par défaut</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
