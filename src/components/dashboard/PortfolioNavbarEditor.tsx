import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Layers,
  Menu,
  Pin,
  Square,
} from 'lucide-react';
import {
  PortfolioNavbarConfig,
  PortfolioNavbarStyle,
  PortfolioSection,
} from '../../types/wemantche';
import { normalizeNavbarConfig } from '../../utils/portfolioNavbar';

interface PortfolioNavbarEditorProps {
  value: PortfolioNavbarConfig | undefined;
  sections: PortfolioSection[];
  onChange: (next: PortfolioNavbarConfig) => void;
}

const STYLE_OPTIONS: Array<{
  id: PortfolioNavbarStyle;
  label: string;
  desc: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { id: 'sticky', label: 'Collante', desc: 'Fixée en haut au défilement', icon: Pin },
  { id: 'floating', label: 'Flottante', desc: 'Capsule centrée moderne', icon: Layers },
  { id: 'static', label: 'Standard', desc: 'Reste en haut de page', icon: Square },
];

export function PortfolioNavbarEditor({
  value,
  sections,
  onChange,
}: PortfolioNavbarEditorProps) {
  const config = normalizeNavbarConfig(value, sections);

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

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-xs font-bold text-[#0B1F33] flex items-center gap-1.5">
            <Menu size={13} className="text-[#0057B8]" />
            <span>Barre de navigation</span>
          </h3>
          <p className="text-[11px] text-[#5B7083] leading-relaxed">
            Choisissez un menu collant, flottant ou standard, puis renommez, masquez ou réordonnez vos ancres.
          </p>
        </div>
        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0B1F33] cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => updateField('enabled', e.target.checked)}
            className="accent-[#0057B8]"
          />
          <span>Active</span>
        </label>
      </div>

      {config.enabled && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {STYLE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = config.style === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateField('style', opt.id)}
                  className={`p-2 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                    active
                      ? 'border-[#0057B8] bg-[#F4F8FF] ring-2 ring-[#0057B8]/15'
                      : 'border-[#DCE7F0] bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <Icon
                    size={14}
                    className={active ? 'text-[#0057B8]' : 'text-[#64748B]'}
                  />
                  <div className="text-[11px] font-bold text-[#0B1F33]">{opt.label}</div>
                  <div className="text-[9.5px] text-[#64748B] leading-tight">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2">
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs cursor-pointer">
              <span className="font-medium text-[#0B1F33]">Afficher mon nom / marque</span>
              <input
                type="checkbox"
                checked={config.showBrand !== false}
                onChange={(e) => updateField('showBrand', e.target.checked)}
                className="accent-[#0057B8]"
              />
            </label>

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
        </>
      )}
    </div>
  );
}
