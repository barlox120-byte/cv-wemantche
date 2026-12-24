import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import type { PortfolioFaviconConfig } from '../../types/wemantche';
import {
  FAVICON_CATEGORY_LABELS,
  PORTFOLIO_FAVICON_PRESETS,
  buildPresetFaviconDataUri,
  compressFaviconImage,
  resolvePortfolioFavicon,
  sanitizeFaviconUrl,
  type FaviconCategory,
} from '../../data/portfolioFavicons';

interface PortfolioFaviconPickerProps {
  value?: PortfolioFaviconConfig;
  siteTitle: string;
  onChange: (next: PortfolioFaviconConfig) => void;
  onUploadImage: (dataUrl: string) => Promise<{ url: string; storage: 'upload' | 'inline' }>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';

const DEFAULT_FAVICON_PREVIEW = '/images/wemantche-logo.jpg';

const CATEGORY_ORDER: Array<'all' | FaviconCategory> = [
  'all',
  'business',
  'tech',
  'design',
  'finance',
  'education',
  'minimal',
];

export function PortfolioFaviconPicker({
  value,
  siteTitle,
  onChange,
  onUploadImage,
  onNotify,
}: PortfolioFaviconPickerProps) {
  const mode = value?.mode ?? 'default';
  const [category, setCategory] = useState<'all' | FaviconCategory>('all');
  const [query, setQuery] = useState('');
  const [urlInput, setUrlInput] = useState(value?.mode === 'custom' ? value.customUrl || '' : '');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resolvedPreview = resolvePortfolioFavicon(value);
  const previewSrc = resolvedPreview?.href || DEFAULT_FAVICON_PREVIEW;

  const filteredPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PORTFOLIO_FAVICON_PRESETS.filter((preset) => {
      if (category !== 'all' && preset.category !== category) return false;
      if (!q) return true;
      return (
        preset.label.toLowerCase().includes(q) ||
        preset.id.toLowerCase().includes(q) ||
        FAVICON_CATEGORY_LABELS[preset.category].toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploading(true);
    try {
      const compressed = await compressFaviconImage(file);
      const uploaded = await onUploadImage(compressed);
      const cleanUrl = sanitizeFaviconUrl(uploaded.url);
      if (!cleanUrl && uploaded.url.startsWith('data:image/')) {
        onNotify('Impossible d’enregistrer le favicon sur le serveur pour le moment.', 'error');
        return;
      }
      const finalUrl = cleanUrl || uploaded.url;
      setUrlInput(finalUrl);
      onChange({ mode: 'custom', customUrl: finalUrl });
      onNotify('Favicon personnalisé importé. Pensez à publier pour mettre à jour le lien.', 'success');
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : 'Erreur lors de l’import du favicon.',
        'error'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const clean = sanitizeFaviconUrl(urlInput);
    if (!clean) {
      onNotify('Entrez une URL sécurisée en https:// (ou importez une image JPG, PNG ou WebP).', 'error');
      return;
    }
    setUrlInput(clean);
    onChange({ mode: 'custom', customUrl: clean });
    onNotify('URL du favicon appliquée.', 'success');
  };

  const handleSwitchMode = (nextMode: PortfolioFaviconConfig['mode']) => {
    if (nextMode === 'default') {
      onChange({ mode: 'default' });
      return;
    }
    if (nextMode === 'preset') {
      const nextPresetId =
        value?.mode === 'preset' && value.presetId
          ? value.presetId
          : PORTFOLIO_FAVICON_PRESETS[0].id;
      onChange({ mode: 'preset', presetId: nextPresetId });
      return;
    }
    const existingUrl = sanitizeFaviconUrl(urlInput || value?.customUrl || '');
    if (existingUrl) {
      onChange({ mode: 'custom', customUrl: existingUrl });
    } else {
      onChange({ mode: 'custom', customUrl: '' });
    }
  };

  return (
    <div className="pt-3 border-t border-[#E6EEF5] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-[#0B1F33] flex items-center gap-1.5">
            <Globe size={13} className="text-[#0057B8]" />
            <span>Favicon de l’onglet navigateur</span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-0.5">
            Choisissez parmi 50 modèles ou importez votre propre icône.
          </p>
        </div>
        {mode !== 'default' && (
          <button
            type="button"
            onClick={() => handleSwitchMode('default')}
            className={`h-7 px-2 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[10.5px] font-semibold text-[#5B7083] inline-flex items-center gap-1 cursor-pointer shrink-0 ${FOCUS_RING}`}
          >
            <RotateCcw size={11} />
            <span>Réinitialiser</span>
          </button>
        )}
      </div>

      {/* Live browser-tab preview */}
      <div className="rounded-xl bg-[#EEF3F9] border border-[#DCE7F0] px-2.5 pt-2 pb-1">
        <div className="inline-flex items-center gap-2 max-w-full bg-white rounded-t-lg border border-b-0 border-[#DCE7F0] px-2.5 py-1.5 shadow-sm">
          <img
            src={previewSrc}
            alt="Aperçu du favicon"
            className="w-4 h-4 rounded-[4px] object-cover shrink-0 bg-[#F4F8FC]"
          />
          <span className="text-[11px] font-medium text-[#0B1F33] truncate max-w-[190px]">
            {siteTitle || 'Mon CV en ligne'}
          </span>
        </div>
      </div>

      {/* Mode selector */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => handleSwitchMode('default')}
          className={`h-7 px-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
            mode === 'default'
              ? 'bg-white text-[#0B1F33] shadow-sm'
              : 'text-[#5B7083] hover:text-[#0B1F33]'
          }`}
        >
          Par défaut
        </button>
        <button
          type="button"
          onClick={() => handleSwitchMode('preset')}
          className={`h-7 px-2 rounded-md text-[11px] font-semibold transition-colors inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING} ${
            mode === 'preset'
              ? 'bg-white text-[#0057B8] shadow-sm'
              : 'text-[#5B7083] hover:text-[#0B1F33]'
          }`}
        >
          <ImagePlus size={11} />
          <span>50 modèles</span>
        </button>
        <button
          type="button"
          onClick={() => handleSwitchMode('custom')}
          className={`h-7 px-2 rounded-md text-[11px] font-semibold transition-colors inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING} ${
            mode === 'custom'
              ? 'bg-white text-[#0057B8] shadow-sm'
              : 'text-[#5B7083] hover:text-[#0B1F33]'
          }`}
        >
          <Upload size={11} />
          <span>Perso</span>
        </button>
      </div>

      {/* Preset library (50 icons) */}
      {mode === 'preset' && (
        <div className="space-y-2.5">
          <div className="relative">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un favicon…"
              className={`w-full h-8 pl-7 pr-3 rounded-lg border border-[#DCE7F0] bg-white text-[11.5px] text-[#0B1F33] ${FOCUS_RING}`}
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {CATEGORY_ORDER.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2 py-1 rounded-md text-[10.5px] font-semibold border transition-colors cursor-pointer ${FOCUS_RING} ${
                    active
                      ? 'bg-[#0057B8] border-[#0057B8] text-white'
                      : 'bg-white border-[#DCE7F0] text-[#5B7083] hover:bg-[#F4F8FC]'
                  }`}
                >
                  {FAVICON_CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-[210px] overflow-y-auto pr-1">
            {filteredPresets.map((preset) => {
              const selected = value?.mode === 'preset' && value.presetId === preset.id;
              const uri = buildPresetFaviconDataUri(preset);
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.label}
                  aria-label={preset.label}
                  aria-pressed={selected}
                  onClick={() => onChange({ mode: 'preset', presetId: preset.id })}
                  className={`relative aspect-square rounded-lg p-1.5 border flex items-center justify-center transition-all cursor-pointer ${FOCUS_RING} ${
                    selected
                      ? 'border-[#0057B8] bg-[#EAF2F8] ring-2 ring-[#0057B8]/25'
                      : 'border-[#E2E8F0] bg-white hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <img
                    src={uri}
                    alt={preset.label}
                    className="w-7 h-7 rounded-md object-contain"
                    loading="lazy"
                  />
                  {selected && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0057B8] text-white flex items-center justify-center shadow-sm">
                      <Check size={9} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {filteredPresets.length === 0 && (
            <p className="text-[11px] text-[#64748B] text-center py-3">
              Aucun modèle trouvé pour « {query} ».
            </p>
          )}
        </div>
      )}

      {/* Custom favicon upload or HTTPS URL */}
      {mode === 'custom' && (
        <div className="space-y-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full h-9 px-3 rounded-lg border border-dashed border-[#0057B8]/50 bg-[#F4F8FF] hover:bg-[#EAF2F8] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${FOCUS_RING}`}
          >
            {uploading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Upload size={14} />
            )}
            <span>
              {uploading ? 'Import en cours…' : 'Téléverser une image (JPG, PNG, WebP)'}
            </span>
          </button>

          <div className="space-y-1">
            <label
              htmlFor="custom-favicon-url"
              className="block text-[10.5px] font-semibold text-[#5B7083]"
            >
              Ou coller une URL d’icône sécurisée (https://)
            </label>
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Link2
                  size={12}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                />
                <input
                  id="custom-favicon-url"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://mon-site.com/favicon.png"
                  maxLength={500}
                  className={`w-full h-8 pl-7 pr-2.5 rounded-lg border border-[#DCE7F0] bg-white text-[11px] font-mono text-[#0B1F33] ${FOCUS_RING}`}
                />
              </div>
              <button
                type="button"
                onClick={handleApplyUrl}
                className={`h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-[11px] font-semibold shrink-0 cursor-pointer ${FOCUS_RING}`}
              >
                Appliquer
              </button>
            </div>
          </div>

          <p className="text-[10.5px] text-[#64748B] leading-snug">
            L’image importée est automatiquement recadrée en carré 128×128 px pour un rendu net dans tous les onglets.
          </p>
        </div>
      )}
    </div>
  );
}
