import React, { useEffect } from 'react';
import { ExternalLink, Mail, X } from 'lucide-react';
import { safeExternalUrl, safeImageSrc } from '../../utils/portfolioHelpers';

export interface LightboxProjectItem {
  title: string;
  category?: string;
  role?: string;
  period?: string;
  description?: string;
  tags?: string[];
  imageUrl?: string | null;
  linkUrl?: string | null;
}

interface PortfolioLightboxProps {
  item: LightboxProjectItem | null;
  onClose: () => void;
  isDark?: boolean;
  accentColor?: string;
  contactEmail?: string;
  showContact?: boolean;
}

export function PortfolioLightbox({
  item,
  onClose,
  isDark = false,
  accentColor = '#0057B8',
  contactEmail,
  showContact = true,
}: PortfolioLightboxProps) {
  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const validImg = safeImageSrc(item.imageUrl);
  const validLink = safeExternalUrl(item.linkUrl);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div
        className={`relative w-full max-w-2xl rounded-2xl overflow-hidden border shadow-2xl max-h-[90vh] flex flex-col ${
          isDark
            ? 'bg-[#141614] border-white/15 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-3 right-3 z-10 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
            isDark
              ? 'bg-black/60 hover:bg-black/80 text-white'
              : 'bg-white/90 hover:bg-slate-100 text-slate-800 border border-slate-200'
          }`}
          aria-label="Fermer l’aperçu"
        >
          <X size={18} />
        </button>

        {validImg && (
          <div className="bg-black/10 aspect-[16/9] w-full overflow-hidden shrink-0">
            <img
              src={validImg}
              alt={item.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="space-y-1.5 pr-8">
            <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1">
              {item.category && (
                <span
                  className="text-[11px] font-mono font-bold uppercase tracking-[0.14em]"
                  style={{ color: accentColor }}
                >
                  {item.category}
                </span>
              )}
              {item.category && item.period && (
                <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`} aria-hidden="true">
                  ·
                </span>
              )}
              {item.period && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {item.period}
                </span>
              )}
            </div>
            <h3 className="text-xl font-bold leading-tight">{item.title}</h3>
            {item.role && (
              <p className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {item.role}
              </p>
            )}
          </div>

          {item.description && (
            <p
              className={`text-sm leading-relaxed whitespace-pre-line ${
                isDark ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              {item.description}
            </p>
          )}

          {item.tags && item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.tags.map((tag, i) => (
                <span
                  key={`${tag}-${i}`}
                  className={`text-xs font-medium px-2.5 py-1 rounded-md border ${
                    isDark
                      ? 'bg-white/5 border-white/10 text-slate-200'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-current/10">
            {validLink && (
              <a
                href={validLink}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90"
                style={{ backgroundColor: accentColor, color: '#0D0E0D' }}
              >
                <ExternalLink size={14} />
                <span>Voir le lien du projet</span>
              </a>
            )}
            {showContact && contactEmail && (
              <a
                href={`mailto:${contactEmail}?subject=${encodeURIComponent(`À propos de : ${item.title}`)}`}
                className={`h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                  isDark
                    ? 'border-white/20 text-white hover:bg-white/10'
                    : 'border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Mail size={14} />
                <span>Discuter de ce projet</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
