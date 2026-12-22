import React, { useEffect, useMemo } from 'react';
import { Globe, Mail, MapPin, Phone } from 'lucide-react';
import { CoverLetterDocument } from '../../types/wemantche';
import { getLetterLayoutConfig, resolveLetterLayoutId } from '../../data/letterheads';
import { paginateCoverLetter, type LetterPageSlice } from '../../utils/coverLetterPagination';
import { A4PageSheet, getFontFamily } from './cvShared';
import {
  LetterSignatureBlock,
  contrastRatio,
  getAccentTextOnSurface,
  getAccentTextOnWhite,
  getReadableOn,
  mixHex,
  relativeLuminance,
  splitTwoToneName,
} from './LetterheadChrome';

interface CoverLetterRendererProps {
  letter: CoverLetterDocument;
  className?: string;
  onPageCountChange?: (count: number) => void;
  onlyPageIndex?: number;
}

function ContinuationHeader({
  fullName,
  objectLine,
  pageNumber,
  totalPages,
  accent,
  surfaceHex = '#FFFFFF',
}: {
  fullName: string;
  objectLine: string;
  pageNumber: number;
  totalPages: number;
  accent: string;
  surfaceHex?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-2 mb-4">
      <div className="min-w-0 truncate text-[8px] text-[#475569]">
        <strong className="text-[#0B1F33]">{fullName || 'Candidat'}</strong>
        {objectLine && (
          <>
            <span className="mx-1.5 text-[#CBD5E1]">·</span>
            <span className="truncate">{objectLine}</span>
          </>
        )}
      </div>
      <span
        className="shrink-0 font-mono text-[7.5px] font-semibold tabular-nums whitespace-nowrap"
        style={{ color: getAccentTextOnSurface(accent, surfaceHex) }}
      >
        Page {pageNumber} / {totalPages}
      </span>
    </div>
  );
}

function LetterProseBody({
  slice,
  salutation,
  fontSizePx,
  lineHeight,
  paragraphGapPx,
  boldSalutation = true,
  textColor = '#1E293B',
  salutationColor = '#0B1F33',
}: {
  slice: LetterPageSlice;
  salutation: string;
  fontSizePx: number;
  lineHeight: number;
  paragraphGapPx: number;
  boldSalutation?: boolean;
  textColor?: string;
  salutationColor?: string;
}) {
  return (
    <div
      lang="fr"
      className="flex flex-col"
      style={{
        fontSize: `${fontSizePx}px`,
        lineHeight,
        gap: `${paragraphGapPx}px`,
        color: textColor,
      }}
    >
      {slice.showSalutation && (
        <p
          className={boldSalutation ? 'font-bold' : 'font-medium'}
          style={{ color: salutationColor }}
        >
          {salutation || 'Madame, Monsieur,'}
        </p>
      )}

      {slice.paragraphs.map((p, idx) => (
        <p key={idx} className="text-justify [hyphens:auto] whitespace-pre-line">
          {p}
        </p>
      ))}

      {slice.showClosingAndSignature && slice.closingText && (
        <p className="text-justify [hyphens:auto] whitespace-pre-line">
          {slice.closingText}
        </p>
      )}
    </div>
  );
}

function ContactRow({
  sender,
  color,
  dotColor,
}: {
  sender: CoverLetterDocument['sender'];
  color: string;
  dotColor: string;
}) {
  const items = [
    sender.phone?.trim() ? { icon: Phone, text: sender.phone.trim() } : null,
    sender.email?.trim() ? { icon: Mail, text: sender.email.trim() } : null,
    sender.location?.trim() ? { icon: MapPin, text: sender.location.trim() } : null,
    sender.linkedin?.trim() ? { icon: Globe, text: sender.linkedin.trim() } : null,
  ].filter(Boolean) as Array<{ icon: React.ComponentType<{ size?: number }>; text: string }>;

  if (items.length === 0) return null;

  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[7.3px] leading-snug"
      style={{ color }}
    >
      {items.map((item, idx) => {
        const Icon = item.icon;
        return (
          <span key={idx} className="inline-flex items-center gap-1.5 min-w-0">
            <span className="shrink-0" style={{ color: dotColor }}>
              <Icon size={8.5} />
            </span>
            <span className="truncate">{item.text}</span>
          </span>
        );
      })}
    </div>
  );
}

function RecipientAndDateRow({
  letter,
  accentText,
  pageNumber,
  totalPages,
}: {
  letter: CoverLetterDocument;
  accentText: string;
  pageNumber: number;
  totalPages: number;
}) {
  const recipientLines = [
    letter.recipient.recipientName,
    letter.recipient.recipientRole,
    letter.recipient.companyAddress,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  return (
    <div className="flex items-start justify-between gap-4 text-[7.9px] text-[#475569] mb-3.5">
      <div className="space-y-0.5 leading-snug max-w-[260px]">
        <div
          className="text-[6.9px] font-bold uppercase tracking-[0.12em]"
          style={{ color: accentText }}
        >
          Destinataire
        </div>
        <div className="text-[9px] font-bold text-[#0B1F33] leading-tight">
          {letter.recipient.company || letter.recipient.recipientName || 'Direction des Ressources Humaines'}
        </div>
        {recipientLines.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>

      <div className="text-right shrink-0 space-y-0.5 leading-snug">
        <div className="font-medium text-[#334155]">{letter.meta.cityDate}</div>
        {letter.meta.referenceCode && (
          <div className="font-mono text-[7px] text-[#64748B]">Réf. {letter.meta.referenceCode}</div>
        )}
        {totalPages > 1 && (
          <div
            className="font-mono text-[7px] font-semibold tabular-nums pt-0.5"
            style={{ color: accentText }}
          >
            Page {pageNumber} / {totalPages}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * 1-to-1 matched cover letter renderer for all 20 CV templates.
 * Zero logos/emblems: pure geometry, typography, and colors faithful to each CV.
 */
export function CoverLetterRenderer({
  letter,
  className = '',
  onPageCountChange,
  onlyPageIndex,
}: CoverLetterRendererProps) {
  const layoutId = resolveLetterLayoutId(letter.layoutStyle, letter.templateId);
  const config = getLetterLayoutConfig(layoutId, letter.templateId);
  const accent = letter.accentOverride || config.defaultPrimary;
  const secondary = config.defaultSecondary;
  const highlight = config.defaultHighlight || '#F1F5F9';
  const pageBg = config.pageBg;
  const fontFamily = getFontFamily(config.font);
  const twoTone = splitTwoToneName(letter.sender.fullName);

  const useCursive =
    letter.content.showCursiveSignature !== undefined
      ? letter.content.showCursiveSignature
      : config.defaultCursiveSignature;

  const pages = useMemo(() => paginateCoverLetter(letter), [letter]);

  useEffect(() => {
    if (onPageCountChange) {
      onPageCountChange(pages.length);
    }
  }, [pages.length, onPageCountChange]);

  const visiblePages =
    onlyPageIndex !== undefined ? pages.slice(onlyPageIndex, onlyPageIndex + 1) : pages;

  const objectLine = letter.meta.objectLine?.trim() || 'Candidature';
  const contactItems = [
    letter.sender.phone,
    letter.sender.email,
    letter.sender.location,
    letter.sender.linkedin,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  const recipientSidebarLines = [
    letter.recipient.company,
    letter.recipient.recipientName,
    letter.recipient.recipientRole,
    letter.recipient.companyAddress,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  return (
    <div className={`cv-pages-stack flex flex-col gap-5 ${className}`}>
      {visiblePages.map((slice) => {
        // ──────────────────────────────────────────────────────────────────
        // FAMILY 1: SIDEBAR (7 CV twins)
        // mathew-gold, jonathan-navy, crimson-tabs, cobalt-studio,
        // ethan-atelier, sarah-bordeaux, saleh-slate
        // ──────────────────────────────────────────────────────────────────
        if (config.archetype === 'sidebar') {
          const isCobalt = layoutId === 'cobalt-studio';
          const isSaleh = layoutId === 'saleh-slate';
          const isJonathan = layoutId === 'jonathan-navy';
          const isMathew = layoutId === 'mathew-gold';
          const isCrimson = layoutId === 'crimson-tabs';
          const isEthan = layoutId === 'ethan-atelier';
          const isBordeaux = layoutId === 'sarah-bordeaux';

          const sideBg = isCobalt ? accent : secondary;
          const sideIsLight = relativeLuminance(sideBg) > 0.45;
          const sideFg = getReadableOn(sideBg, '#1F2937');
          const sideBorder = sideIsLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.18)';
          const sideAccent =
            contrastRatio(accent, sideBg) >= 3.2
              ? accent
              : sideIsLight
                ? '#0B1F33'
                : '#FFFFFF';
          const bodyAccent = getAccentTextOnSurface(accent, pageBg);

          return (
            <A4PageSheet
              key={slice.pageNumber}
              pageNumber={slice.pageNumber}
              totalPages={slice.totalPages}
              isLastSheet={slice.isLastPage}
              density={0}
              backgroundColor={pageBg}
            >
              <div
                className="relative w-full h-full flex overflow-hidden"
                style={{ fontFamily, backgroundColor: pageBg, color: '#0B1F33' }}
              >
                {/* Saleh Slate Top Charcoal Banner */}
                {isSaleh && (
                  <div
                    className="absolute top-0 inset-x-0 px-7 py-5 flex items-center justify-between z-20"
                    style={{ backgroundColor: '#454545', color: '#FFFFFF' }}
                  >
                    <div className="min-w-0">
                      <div className="text-[16px] font-extrabold tracking-tight leading-tight truncate">
                        {letter.sender.fullName || 'Nom Prénom'}
                      </div>
                      {letter.sender.title && (
                        <div className="text-[8.5px] uppercase tracking-[0.14em] opacity-80 mt-0.5 truncate">
                          {letter.sender.title}
                        </div>
                      )}
                    </div>
                    <div className="text-right text-[7.5px] opacity-80 shrink-0">
                      {letter.meta.cityDate}
                    </div>
                  </div>
                )}

                {/* Jonathan Navy Top-Right Curved Arch */}
                {isJonathan && (
                  <div
                    aria-hidden="true"
                    className="absolute top-0 right-0 w-[195px] h-[64px] rounded-bl-[64px] pointer-events-none z-0"
                    style={{ backgroundColor: accent }}
                  />
                )}

                {/* Sarah Bordeaux Subtle Gold Double Frame */}
                {isBordeaux && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-[10px] border pointer-events-none z-20"
                    style={{ borderColor: `${accent}55` }}
                  />
                )}

                {/* Left Architectural Sidebar */}
                <aside
                  className={`relative w-[148px] shrink-0 px-4 flex flex-col justify-between z-10 ${
                    isSaleh ? 'pt-[84px] pb-7' : 'py-7'
                  } ${isMathew ? 'rounded-tr-[44px]' : ''} ${isJonathan ? 'rounded-br-[44px]' : ''}`}
                  style={{
                    backgroundColor: sideBg,
                    color: sideFg,
                    backgroundImage: isBordeaux
                      ? 'repeating-linear-gradient(-45deg, rgba(255,255,255,0.045) 0, rgba(255,255,255,0.045) 3px, transparent 3px, transparent 9px)'
                      : undefined,
                  }}
                >
                  {/* Crimson Tabs Vertical Hinge Index Pills */}
                  {isCrimson && (
                    <div
                      aria-hidden="true"
                      className="absolute -right-[7px] top-[118px] flex flex-col gap-5"
                    >
                      {[0, 1, 2].map((i) => (
                        <span
                          key={i}
                          className="w-[14px] h-[34px] rounded-r-lg shadow-xs"
                          style={{ backgroundColor: accent }}
                        />
                      ))}
                    </div>
                  )}

                  <div className="space-y-5">
                    {!isSaleh && (
                      <div>
                        <div
                          className={`${
                            isCobalt ? 'rounded-full px-3 py-0.5 inline-block mb-2 text-[6.8px] font-bold uppercase tracking-wider' : 'w-8 h-[3px] rounded-full mb-2.5'
                          }`}
                          style={
                            isCobalt
                              ? { backgroundColor: '#FCFCE0', color: accent }
                              : { backgroundColor: sideAccent }
                          }
                        >
                          {isCobalt ? 'Lettre' : ''}
                        </div>
                        <div
                          className={`text-[13.5px] font-extrabold leading-tight tracking-tight ${
                            isEthan ? 'tracking-normal' : ''
                          }`}
                          style={isEthan ? { color: sideAccent } : undefined}
                        >
                          {letter.sender.fullName || 'Nom Prénom'}
                        </div>
                        {letter.sender.title && (
                          <div className="text-[8.1px] opacity-80 leading-snug mt-1">
                            {letter.sender.title}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Mathew Gold Diagonal Gold Tab */}
                    {isMathew && (
                      <div
                        className="h-[2px] w-full"
                        style={{ backgroundColor: accent }}
                      />
                    )}

                    {/* Contacts */}
                    <div className="space-y-1.5 pt-2.5 border-t" style={{ borderColor: sideBorder }}>
                      <div
                        className={`text-[7.2px] font-bold uppercase tracking-[0.12em] ${
                          isMathew ? 'px-2 py-0.5 rounded-r-full -ml-4 w-fit' : ''
                        }`}
                        style={
                          isMathew
                            ? { backgroundColor: accent, color: '#1E1F24' }
                            : { color: sideAccent }
                        }
                      >
                        Coordonnées
                      </div>
                      <div className="space-y-1.5 text-[7.7px] leading-snug opacity-90 break-words">
                        {contactItems.map((line, i) => (
                          <div key={i}>{line}</div>
                        ))}
                      </div>
                    </div>

                    {/* Recipient in sidebar on page 1 */}
                    {slice.isFirstPage && recipientSidebarLines.length > 0 && (
                      <div className="space-y-1.5 pt-2.5 border-t" style={{ borderColor: sideBorder }}>
                        <div
                          className={`text-[7.2px] font-bold uppercase tracking-[0.12em] ${
                            isMathew ? 'px-2 py-0.5 rounded-r-full -ml-4 w-fit' : ''
                          }`}
                          style={
                            isMathew
                              ? { backgroundColor: accent, color: '#1E1F24' }
                              : { color: sideAccent }
                          }
                        >
                          Destinataire
                        </div>
                        <div className="space-y-0.5 text-[7.7px] leading-snug opacity-90">
                          {recipientSidebarLines.map((line, i) => (
                            <div key={i} className={i === 0 ? 'font-bold opacity-100' : ''}>
                              {line}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    className="text-[7.3px] opacity-75 pt-3 border-t leading-snug"
                    style={{ borderColor: sideBorder }}
                  >
                    <div>{letter.meta.cityDate}</div>
                    {letter.meta.referenceCode && (
                      <div className="mt-0.5 font-mono">Réf. {letter.meta.referenceCode}</div>
                    )}
                    {slice.totalPages > 1 && (
                      <div className="mt-1 font-mono tabular-nums">
                        Page {slice.pageNumber} / {slice.totalPages}
                      </div>
                    )}
                  </div>
                </aside>

                {/* Right Main Content Column */}
                <main
                  className={`relative z-10 flex-1 min-w-0 px-7 flex flex-col justify-between ${
                    isSaleh ? 'pt-[90px] pb-8' : 'py-8'
                  }`}
                >
                  <div className="flex-1">
                    {slice.isFirstPage ? (
                      <div className="mb-4">
                        <div
                          className="text-[7.2px] font-bold uppercase tracking-[0.14em]"
                          style={{ color: bodyAccent }}
                        >
                          Lettre de motivation
                        </div>
                        <h2
                          className={`text-[12.5px] font-bold text-[#0B1F33] leading-snug mt-1 ${
                            isMathew ? 'pb-2 border-b-2' : 'pb-2 border-b border-[#E2E8F0]'
                          }`}
                          style={isMathew || isEthan ? { borderColor: accent } : undefined}
                        >
                          {objectLine}
                        </h2>
                        {isEthan && (
                          <div className="flex items-center gap-1 -mt-[5px]">
                            <span className="w-2 h-2 rotate-45 inline-block" style={{ backgroundColor: accent }} />
                          </div>
                        )}
                      </div>
                    ) : (
                      <ContinuationHeader
                        fullName={letter.sender.fullName}
                        objectLine={objectLine}
                        pageNumber={slice.pageNumber}
                        totalPages={slice.totalPages}
                        accent={accent}
                        surfaceHex={pageBg}
                      />
                    )}

                    <LetterProseBody
                      slice={slice}
                      salutation={letter.content.salutation}
                      fontSizePx={config.metrics.fontSizePx}
                      lineHeight={config.metrics.lineHeight}
                      paragraphGapPx={config.metrics.paragraphGapPx}
                    />
                  </div>

                  {slice.showClosingAndSignature && (
                    <div className="pt-4 flex justify-end">
                      <LetterSignatureBlock
                        name={letter.content.signatureName || letter.sender.fullName}
                        role={letter.sender.title}
                        accent={bodyAccent}
                        cursive={useCursive}
                        align="right"
                        showRule={isEthan || isBordeaux}
                      />
                    </div>
                  )}
                </main>
              </div>
            </A4PageSheet>
          );
        }

        // ──────────────────────────────────────────────────────────────────
        // FAMILY 2: TOP BAND (3 CV twins)
        // jon-waves, hanif-amber, anderson-terracotta
        // ──────────────────────────────────────────────────────────────────
        if (config.archetype === 'top-band') {
          const isJonWaves = layoutId === 'jon-waves';
          const isHanif = layoutId === 'hanif-amber';
          const isAnderson = layoutId === 'anderson-terracotta';
          const accentText = getAccentTextOnWhite(accent);

          return (
            <A4PageSheet
              key={slice.pageNumber}
              pageNumber={slice.pageNumber}
              totalPages={slice.totalPages}
              isLastSheet={slice.isLastPage}
              density={0}
              backgroundColor="#FFFFFF"
            >
              <div
                className="relative w-full h-full flex flex-col justify-between bg-white overflow-hidden"
                style={{ fontFamily, color: '#0B1F33' }}
              >
                {/* Jon Waves Faceted Navy Polygons */}
                {isJonWaves && (
                  <svg
                    viewBox="0 0 495 700"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <rect x="0" y="0" width="495" height="92" fill={secondary} />
                    <polygon points="315,0 495,0 495,126 376,72" fill={accent} />
                    <polygon points="315,0 321,0 382,74 374,76" fill="#FFFFFF" opacity="0.6" />
                    <polygon points="0,636 220,700 0,700" fill={accent} />
                    <polygon points="150,700 495,650 495,700" fill={highlight} />
                  </svg>
                )}

                {/* Header Band */}
                {isJonWaves && (
                  <header className="relative z-10 px-9 pt-7 pb-6 flex items-end justify-between gap-4">
                    <div className="min-w-0 max-w-[290px]">
                      <h2 className="text-[18px] font-extrabold tracking-tight leading-none text-[#162447] truncate">
                        {twoTone.first}{' '}
                        <span className="font-normal">{twoTone.rest}</span>
                      </h2>
                      {letter.sender.title && (
                        <div className="text-[8.5px] uppercase tracking-[0.12em] font-semibold mt-1.5 text-[#475569] truncate">
                          {letter.sender.title}
                        </div>
                      )}
                    </div>
                  </header>
                )}

                {isHanif && (
                  <header className="relative z-10 shrink-0">
                    <div
                      className="px-9 py-6 flex items-center justify-between gap-4"
                      style={{ backgroundColor: secondary, color: '#FFFFFF' }}
                    >
                      <div className="min-w-0">
                        <h2 className="text-[18px] font-extrabold tracking-tight leading-none truncate">
                          {letter.sender.fullName || 'Nom Prénom'}
                        </h2>
                        {letter.sender.title && (
                          <div
                            className="text-[8.5px] font-semibold uppercase tracking-[0.12em] mt-1.5 truncate"
                            style={{ color: accent }}
                          >
                            {letter.sender.title}
                          </div>
                        )}
                      </div>
                      <div className="text-right text-[7.5px] opacity-85 space-y-0.5 shrink-0">
                        {contactItems.slice(0, 3).map((line, i) => (
                          <div key={i}>{line}</div>
                        ))}
                      </div>
                    </div>
                    <div className="h-[5px] w-full" style={{ backgroundColor: accent }} />
                  </header>
                )}

                {isAnderson && (
                  <header className="relative z-10 shrink-0">
                    <div
                      className="px-9 py-5 flex items-end justify-between gap-4"
                      style={{ backgroundColor: accent, color: '#FFFFFF' }}
                    >
                      <div className="min-w-0">
                        <h2 className="text-[18px] font-extrabold uppercase tracking-[0.04em] leading-none truncate">
                          {letter.sender.fullName || 'Nom Prénom'}
                        </h2>
                        {letter.sender.title && (
                          <div className="text-[8.5px] uppercase tracking-[0.14em] opacity-90 mt-1.5 truncate">
                            {letter.sender.title}
                          </div>
                        )}
                      </div>
                    </div>
                    <div
                      className="px-9 py-2"
                      style={{ backgroundColor: secondary }}
                    >
                      <ContactRow sender={letter.sender} color="#F8FAFC" dotColor={mixHex(accent, '#FFFFFF', 0.25)} />
                    </div>
                  </header>
                )}

                {/* Main Content Area */}
                <main
                  className={`relative z-10 flex-1 flex flex-col justify-between ${
                    isHanif || isAnderson ? 'pl-14 pr-9 pt-6 pb-8' : 'px-9 pt-6 pb-16'
                  }`}
                >
                  {/* Hanif Amber Vertical Timeline Rule */}
                  {isHanif && (
                    <div
                      aria-hidden="true"
                      className="absolute left-[34px] top-[24px] bottom-[34px] w-[1.8px]"
                      style={{ backgroundColor: accent }}
                    />
                  )}
                  {/* Anderson Terracotta Slim Left Accent Rail */}
                  {isAnderson && (
                    <div
                      aria-hidden="true"
                      className="absolute left-[34px] top-[24px] bottom-[34px] w-[2px]"
                      style={{ backgroundColor: mixHex(accent, '#FFFFFF', 0.55) }}
                    />
                  )}

                  <div className="flex-1">
                    {slice.isFirstPage ? (
                      <>
                        <div className="relative">
                          {isHanif && (
                            <span
                              aria-hidden="true"
                              className="absolute -left-[25.5px] top-[2px] w-[9px] h-[9px] rounded-full border-2 border-white"
                              style={{ backgroundColor: accent }}
                            />
                          )}
                          <RecipientAndDateRow
                            letter={letter}
                            accentText={accentText}
                            pageNumber={slice.pageNumber}
                            totalPages={slice.totalPages}
                          />
                        </div>

                        <div
                          className="relative mb-4 px-3 py-2 rounded-md text-[9.2px]"
                          style={{
                            backgroundColor: isHanif ? '#F8FAFC' : highlight,
                            borderLeft: `3px solid ${accent}`,
                          }}
                        >
                          {isHanif && (
                            <span
                              aria-hidden="true"
                              className="absolute -left-[28.5px] top-[9px] w-[9px] h-[9px] rounded-full border-2 border-white"
                              style={{ backgroundColor: accent }}
                            />
                          )}
                          <span className="font-bold" style={{ color: accentText }}>
                            Objet :{' '}
                          </span>
                          <span className="font-semibold text-[#0B1F33]">{objectLine}</span>
                        </div>
                      </>
                    ) : (
                      <ContinuationHeader
                        fullName={letter.sender.fullName}
                        objectLine={objectLine}
                        pageNumber={slice.pageNumber}
                        totalPages={slice.totalPages}
                        accent={accent}
                      />
                    )}

                    <LetterProseBody
                      slice={slice}
                      salutation={letter.content.salutation}
                      fontSizePx={config.metrics.fontSizePx}
                      lineHeight={config.metrics.lineHeight}
                      paragraphGapPx={config.metrics.paragraphGapPx}
                    />
                  </div>

                  {slice.showClosingAndSignature && (
                    <div className="relative pt-4 flex items-end justify-between gap-4">
                      {isHanif && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-[25.5px] bottom-[16px] w-[9px] h-[9px] rounded-full border-2 border-white"
                          style={{ backgroundColor: accent }}
                        />
                      )}
                      {isJonWaves ? (
                        <div className="pb-1 max-w-[230px]">
                          <ContactRow sender={letter.sender} color="#F8FAFC" dotColor="#FFFFFF" />
                        </div>
                      ) : (
                        <span className="text-[7px] font-mono text-[#94A3B8] tabular-nums">
                          {slice.totalPages > 1 ? `Page ${slice.pageNumber} / ${slice.totalPages}` : ''}
                        </span>
                      )}
                      <LetterSignatureBlock
                        name={letter.content.signatureName || letter.sender.fullName}
                        role={letter.sender.title}
                        accent={accentText}
                        cursive={useCursive}
                        align="right"
                        showRule={isAnderson}
                      />
                    </div>
                  )}
                </main>
              </div>
            </A4PageSheet>
          );
        }

        // ──────────────────────────────────────────────────────────────────
        // FAMILY 3: FRAMED / BENTO / CREATIVE (8 CV twins)
        // sam-monochrome, helene-grid, lime-bento, confetti-bento,
        // periwinkle-dark, amber-cream, henson-sable, baxter-cyan
        // ──────────────────────────────────────────────────────────────────
        if (config.archetype === 'framed') {
          const isSam = layoutId === 'sam-monochrome';
          const isHelene = layoutId === 'helene-grid';
          const isLime = layoutId === 'lime-bento';
          const isConfetti = layoutId === 'confetti-bento';
          const isPeriwinkle = layoutId === 'periwinkle-dark';
          const isAmber = layoutId === 'amber-cream';
          const isHenson = layoutId === 'henson-sable';
          const isBaxter = layoutId === 'baxter-cyan';

          const innerSurface =
            isHelene || isLime || isConfetti || isPeriwinkle ? '#FFFFFF' : pageBg;
          const accentText = getAccentTextOnSurface(accent, innerSurface);

          return (
            <A4PageSheet
              key={slice.pageNumber}
              pageNumber={slice.pageNumber}
              totalPages={slice.totalPages}
              isLastSheet={slice.isLastPage}
              density={0}
              backgroundColor={pageBg}
            >
              <div
                className="relative w-full h-full flex flex-col justify-between overflow-hidden"
                style={{
                  fontFamily,
                  backgroundColor: pageBg,
                  color: '#0B1F33',
                  backgroundImage: isHelene
                    ? 'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)'
                    : undefined,
                  backgroundSize: isHelene ? '18px 18px' : undefined,
                }}
              >
                {/* Sam Monochrome Bottom Dome */}
                {isSam && (
                  <>
                    <div
                      aria-hidden="true"
                      className="absolute bottom-0 inset-x-0 h-[78px] rounded-t-[180px] pointer-events-none"
                      style={{ backgroundColor: accent }}
                    />
                  </>
                )}

                {/* Periwinkle Organic Top Wave */}
                {isPeriwinkle && (
                  <div
                    aria-hidden="true"
                    className="absolute top-0 right-0 w-[260px] h-[140px] rounded-bl-[130px] pointer-events-none"
                    style={{ backgroundColor: accent }}
                  />
                )}

                {/* Baxter Cyan Outer Frame SVG */}
                {isBaxter && (
                  <svg
                    viewBox="0 0 495 700"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <rect x="0" y="0" width="495" height="22" fill={accent} />
                    <polygon points="0,0 184,0 108,76 0,76" fill={secondary} />
                    <rect x="0" y="0" width="18" height="700" fill={accent} />
                    <rect x="0" y="666" width="495" height="34" fill={secondary} />
                  </svg>
                )}

                {/* Content Wrapper */}
                <div
                  className={`relative z-10 flex-1 flex flex-col justify-between ${
                    isBaxter
                      ? 'pl-11 pr-9 pt-10 pb-12'
                      : isPeriwinkle
                        ? 'px-8 pt-7 pb-7'
                        : isHelene
                          ? 'px-8 pt-7 pb-7'
                          : isSam
                            ? 'px-0 pt-0 pb-4'
                            : 'px-8 pt-7 pb-6'
                  }`}
                >
                  {/* Sam Monochrome Pearl Top Header */}
                  {isSam && (
                    <header
                      className="px-9 py-6 mb-4 text-center"
                      style={{ backgroundColor: secondary }}
                    >
                      <h2 className="text-[18px] font-extrabold uppercase tracking-[0.08em] text-[#1F2937] leading-none">
                        {letter.sender.fullName || 'Nom Prénom'}
                      </h2>
                      {letter.sender.title && (
                        <div className="text-[8.5px] uppercase tracking-[0.16em] text-[#52525B] mt-1.5">
                          {letter.sender.title}
                        </div>
                      )}
                    </header>
                  )}

                  {/* Helene Grid Tilted Neon Yellow Sticker Header */}
                  {isHelene && (
                    <header className="mb-4 shrink-0">
                      <div
                        className="inline-block px-5 py-2.5 border-2 border-[#1E293B] shadow-[3px_3px_0_#1E293B] -rotate-1"
                        style={{ backgroundColor: accent }}
                      >
                        <h2 className="text-[15px] font-extrabold tracking-tight text-[#111827] leading-none">
                          {letter.sender.fullName || 'Nom Prénom'}
                        </h2>
                        {letter.sender.title && (
                          <div className="text-[8px] font-semibold text-[#1E293B] mt-1">
                            {letter.sender.title}
                          </div>
                        )}
                      </div>
                    </header>
                  )}

                  {/* Lime Bento / Confetti Bento / Amber Cream / Henson Sable Card Headers */}
                  {(isLime || isConfetti || isAmber || isHenson) && (
                    <header
                      className={`relative px-5 py-4 mb-4 flex items-end justify-between gap-4 shrink-0 ${
                        isLime
                          ? 'rounded-2xl'
                          : isConfetti
                            ? 'rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_6px_18px_rgba(15,23,42,0.05)]'
                            : isAmber
                              ? 'rounded-2xl'
                              : 'rounded-sm'
                      }`}
                      style={{
                        backgroundColor: isConfetti ? '#FFFFFF' : highlight,
                        borderTop: isConfetti ? `3px solid ${accent}` : undefined,
                        border: isAmber ? `1px solid ${mixHex(accent, '#FFFFFF', 0.65)}` : undefined,
                      }}
                    >
                      {isHenson && (
                        <>
                          <span aria-hidden="true" className="absolute top-1.5 left-1.5 w-3.5 h-3.5 border-t-2 border-l-2" style={{ borderColor: accent }} />
                          <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 border-b-2 border-r-2" style={{ borderColor: accent }} />
                        </>
                      )}
                      {isLime && (
                        <span
                          aria-hidden="true"
                          className="w-3 h-3 rounded-sm absolute top-3 right-3"
                          style={{ backgroundColor: accent }}
                        />
                      )}
                      <div className="min-w-0">
                        <h2 className="text-[16.5px] font-extrabold tracking-tight text-[#111827] leading-none truncate">
                          {letter.sender.fullName || 'Nom Prénom'}
                        </h2>
                        {letter.sender.title && (
                          <div
                            className="text-[8.3px] font-semibold mt-1.5 truncate"
                            style={{ color: accentText }}
                          >
                            {letter.sender.title}
                          </div>
                        )}
                      </div>
                      <div className="text-right text-[7.3px] text-[#475569] shrink-0 space-y-0.5">
                        {contactItems.slice(0, 2).map((line, i) => (
                          <div key={i}>{line}</div>
                        ))}
                      </div>
                    </header>
                  )}

                  {/* Periwinkle Header on dark band above white sheet */}
                  {isPeriwinkle && (
                    <header className="mb-3 flex items-end justify-between gap-4 text-white shrink-0">
                      <div className="min-w-0">
                        <h2 className="text-[16.5px] font-extrabold tracking-tight leading-none truncate">
                          {letter.sender.fullName || 'Nom Prénom'}
                        </h2>
                        {letter.sender.title && (
                          <div
                            className="text-[8.2px] font-semibold mt-1 truncate"
                            style={{ color: accent }}
                          >
                            {letter.sender.title}
                          </div>
                        )}
                      </div>
                      <div className="text-right text-[7.2px] text-[#1E1F24] font-semibold shrink-0 max-w-[175px] truncate pr-1">
                        {letter.sender.email || letter.sender.phone || ''}
                      </div>
                    </header>
                  )}

                  {/* Baxter Cyan Clean Header */}
                  {isBaxter && (
                    <header className="mb-4 pb-3 border-b-2 flex items-end justify-between gap-4" style={{ borderColor: accent }}>
                      <div className="min-w-0">
                        <h2 className="text-[16.5px] font-extrabold tracking-tight text-[#0F273B] leading-none truncate">
                          {letter.sender.fullName || 'Nom Prénom'}
                        </h2>
                        {letter.sender.title && (
                          <div className="text-[8.2px] font-semibold mt-1 truncate" style={{ color: accentText }}>
                            {letter.sender.title}
                          </div>
                        )}
                      </div>
                      <div className="text-right text-[7.3px] text-[#475569] shrink-0">
                        {letter.meta.cityDate}
                      </div>
                    </header>
                  )}

                  {/* Body Sheet */}
                  <div
                    className={`relative flex-1 flex flex-col justify-between ${
                      isSam
                        ? 'px-9 pb-14'
                        : isHelene
                          ? 'bg-white border-2 border-[#1E293B] rounded-xl p-6 shadow-[4px_4px_0_rgba(30,41,59,0.12)]'
                          : isLime
                            ? 'bg-white border border-[#E5E7EB] rounded-2xl p-6'
                            : isConfetti
                              ? 'bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-[0_8px_22px_rgba(15,23,42,0.04)]'
                              : isPeriwinkle
                                ? 'bg-white rounded-2xl p-6 shadow-md'
                                : isAmber
                                  ? 'pl-5 border-l-2 border-dashed'
                                  : ''
                    }`}
                    style={isAmber ? { borderColor: accent } : undefined}
                  >
                    <div className="flex-1">
                      {slice.isFirstPage ? (
                        <>
                          <RecipientAndDateRow
                            letter={letter}
                            accentText={accentText}
                            pageNumber={slice.pageNumber}
                            totalPages={slice.totalPages}
                          />

                          <div
                            className="mb-3.5 pb-1.5 border-b text-[9.2px]"
                            style={{
                              borderColor: isHelene || isLime || isHenson ? accent : '#E2E8F0',
                            }}
                          >
                            <span className="font-bold" style={{ color: accentText }}>
                              Objet :{' '}
                            </span>
                            <span className="font-semibold text-[#0B1F33]">{objectLine}</span>
                          </div>
                        </>
                      ) : (
                        <ContinuationHeader
                          fullName={letter.sender.fullName}
                          objectLine={objectLine}
                          pageNumber={slice.pageNumber}
                          totalPages={slice.totalPages}
                          accent={accent}
                          surfaceHex={innerSurface}
                        />
                      )}

                      <LetterProseBody
                        slice={slice}
                        salutation={letter.content.salutation}
                        fontSizePx={config.metrics.fontSizePx}
                        lineHeight={config.metrics.lineHeight}
                        paragraphGapPx={config.metrics.paragraphGapPx}
                      />
                    </div>

                    {slice.showClosingAndSignature && (
                      <div className="pt-4 flex items-end justify-between gap-4">
                        <span className="text-[7px] font-mono text-[#94A3B8] tabular-nums">
                          {slice.totalPages > 1 ? `Page ${slice.pageNumber} / ${slice.totalPages}` : ''}
                        </span>
                        <LetterSignatureBlock
                          name={letter.content.signatureName || letter.sender.fullName}
                          role={letter.sender.title}
                          accent={accentText}
                          cursive={useCursive}
                          align="right"
                          showRule={isHenson || isBaxter}
                        />
                      </div>
                    )}
                  </div>

                  {/* Confetti Bento Dock Footer */}
                  {isConfetti && (
                    <footer
                      className="mt-3 mx-auto px-4 py-1.5 rounded-full border bg-white shadow-xs"
                      style={{ borderColor: `${accent}35` }}
                    >
                      <ContactRow sender={letter.sender} color="#334155" dotColor={accent} />
                    </footer>
                  )}

                  {/* Lime Bento / Amber / Henson / Helene Quiet Contact Footer */}
                  {(isLime || isAmber || isHenson || isHelene) && (
                    <footer
                      className="mt-3 pt-2 border-t flex items-center justify-center"
                      style={{ borderColor: isHenson ? accent : `${accent}55` }}
                    >
                      <ContactRow sender={letter.sender} color="#334155" dotColor={accentText} />
                    </footer>
                  )}
                </div>

                {/* Sam Monochrome Contacts inside Bottom Dome */}
                {isSam && (
                  <div className="absolute inset-x-0 bottom-[18px] z-20 flex justify-center px-10">
                    <ContactRow sender={letter.sender} color="#F8FAFC" dotColor="#D1D5DB" />
                  </div>
                )}

                {/* Baxter Cyan Contacts inside Bottom Navy Bar */}
                {isBaxter && (
                  <div className="absolute inset-x-0 bottom-[9px] z-20 flex justify-center pl-10 pr-6">
                    <ContactRow sender={letter.sender} color="#F8FAFC" dotColor={accent} />
                  </div>
                )}
              </div>
            </A4PageSheet>
          );
        }

        // ──────────────────────────────────────────────────────────────────
        // FAMILY 4: MINIMAL ATS (2 CV twins)
        // executive-bandeau, morgan-royal
        // ──────────────────────────────────────────────────────────────────
        const isRoyal = layoutId === 'morgan-royal';
        const accentText = getAccentTextOnWhite(accent);

        return (
          <A4PageSheet
            key={slice.pageNumber}
            pageNumber={slice.pageNumber}
            totalPages={slice.totalPages}
            isLastSheet={slice.isLastPage}
            density={0}
            backgroundColor="#FFFFFF"
          >
            <div
              className="w-full h-full flex flex-col justify-between bg-white"
              style={{ fontFamily, color: '#0B1F33' }}
            >
              <div className="flex-1 flex flex-col">
                {isRoyal ? (
                  <header
                    className="px-9 py-6 flex items-end justify-between gap-4 text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <div className="min-w-0">
                      <h2 className="text-[18.5px] font-extrabold tracking-tight leading-none truncate">
                        {letter.sender.fullName || 'Nom Prénom'}
                      </h2>
                      {letter.sender.title && (
                        <div className="text-[9px] font-medium opacity-90 mt-1.5 truncate">
                          {letter.sender.title}
                        </div>
                      )}
                    </div>
                    <div className="text-right text-[7.5px] opacity-90 space-y-0.5 shrink-0">
                      {contactItems.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  </header>
                ) : (
                  <header className="px-9 pt-8">
                    <div
                      className="px-5 py-4 border-b-2 flex items-end justify-between gap-4"
                      style={{ backgroundColor: secondary, borderColor: accent }}
                    >
                      <div className="min-w-0">
                        <h2
                          className="text-[19px] font-extrabold tracking-tight leading-none truncate"
                          style={{ color: accent }}
                        >
                          {letter.sender.fullName || 'Nom Prénom'}
                        </h2>
                        {letter.sender.title && (
                          <div className="text-[8.8px] uppercase tracking-[0.12em] text-[#475569] font-semibold mt-1.5 truncate">
                            {letter.sender.title}
                          </div>
                        )}
                      </div>
                      <div className="text-right text-[7.5px] text-[#334155] space-y-0.5 shrink-0">
                        {contactItems.map((line, i) => (
                          <div key={i}>{line}</div>
                        ))}
                      </div>
                    </div>
                  </header>
                )}

                <main className="flex-1 px-9 py-6 flex flex-col justify-between">
                  <div className="flex-1">
                    {slice.isFirstPage ? (
                      <>
                        <RecipientAndDateRow
                          letter={letter}
                          accentText={accentText}
                          pageNumber={slice.pageNumber}
                          totalPages={slice.totalPages}
                        />
                        <div
                          className="mb-4 px-3.5 py-2 text-[9.4px]"
                          style={{
                            backgroundColor: isRoyal ? highlight : secondary,
                            borderLeft: `3px solid ${accent}`,
                          }}
                        >
                          <span className="font-bold" style={{ color: accent }}>
                            Objet :{' '}
                          </span>
                          <span className="font-semibold text-[#0B1F33]">{objectLine}</span>
                        </div>
                      </>
                    ) : (
                      <ContinuationHeader
                        fullName={letter.sender.fullName}
                        objectLine={objectLine}
                        pageNumber={slice.pageNumber}
                        totalPages={slice.totalPages}
                        accent={accent}
                      />
                    )}

                    <LetterProseBody
                      slice={slice}
                      salutation={letter.content.salutation}
                      fontSizePx={config.metrics.fontSizePx}
                      lineHeight={config.metrics.lineHeight}
                      paragraphGapPx={config.metrics.paragraphGapPx}
                    />
                  </div>

                  {slice.showClosingAndSignature && (
                    <div
                      className="pt-4 mt-4 border-t flex items-end justify-between"
                      style={{ borderColor: isRoyal ? `${accent}33` : '#E2E8F0' }}
                    >
                      <span className="text-[7.5px] text-[#64748B]">
                        Dossier de candidature · {letter.sender.fullName}
                        {slice.totalPages > 1 && ` · Page ${slice.pageNumber} / ${slice.totalPages}`}
                      </span>
                      <LetterSignatureBlock
                        name={letter.content.signatureName || letter.sender.fullName}
                        role={letter.sender.title}
                        accent={accentText}
                        cursive={useCursive}
                        align="right"
                      />
                    </div>
                  )}
                </main>
              </div>
            </div>
          </A4PageSheet>
        );
      })}
    </div>
  );
}
