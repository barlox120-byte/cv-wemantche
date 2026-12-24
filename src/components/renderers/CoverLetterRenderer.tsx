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
  getReadableOn,
  mixHex,
  splitTwoToneName,
} from './LetterheadChrome';

interface CoverLetterRendererProps {
  letter: CoverLetterDocument;
  className?: string;
  onPageCountChange?: (count: number) => void;
  onlyPageIndex?: number;
}

interface ContactEntry {
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  label: string;
  value: string;
}

function getContactEntries(sender: CoverLetterDocument['sender']): ContactEntry[] {
  const out: ContactEntry[] = [];
  if (sender.phone?.trim()) out.push({ icon: Phone, label: 'Tél.', value: sender.phone.trim() });
  if (sender.email?.trim()) out.push({ icon: Mail, label: 'E-mail', value: sender.email.trim() });
  if (sender.linkedin?.trim()) out.push({ icon: Globe, label: 'Web', value: sender.linkedin.trim() });
  if (sender.location?.trim()) out.push({ icon: MapPin, label: 'Adresse', value: sender.location.trim() });
  return out;
}

function LetterProseBody({
  slice,
  salutation,
  fontSizePx,
  lineHeight,
  paragraphGapPx,
  textColor = '#334155',
  salutationColor = '#0F172A',
}: {
  slice: LetterPageSlice;
  salutation: string;
  fontSizePx: number;
  lineHeight: number;
  paragraphGapPx: number;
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
        <p className="font-semibold" style={{ color: salutationColor }}>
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

function ContinuationLine({
  fullName,
  objectLine,
  pageNumber,
  totalPages,
  accentText,
}: {
  fullName: string;
  objectLine: string;
  pageNumber: number;
  totalPages: number;
  accentText: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-2 mb-4 text-[7.8px] text-[#64748B]">
      <div className="min-w-0 truncate">
        <strong className="text-[#0F172A]">{fullName || 'Candidat'}</strong>
        {objectLine && (
          <>
            <span className="mx-1.5 text-[#CBD5E1]">·</span>
            <span>{objectLine}</span>
          </>
        )}
      </div>
      <span className="shrink-0 font-mono text-[7.3px] font-semibold tabular-nums" style={{ color: accentText }}>
        Page {pageNumber} / {totalPages}
      </span>
    </div>
  );
}

function LetterMetaBlock({
  letter,
  accentText,
  pageNumber,
  totalPages,
  variant,
}: {
  letter: CoverLetterDocument;
  accentText: string;
  pageNumber: number;
  totalPages: number;
  variant: 'rail' | 'labeled' | 'clean';
}) {
  const companyName =
    letter.recipient.company?.trim() ||
    letter.recipient.recipientName?.trim() ||
    'Direction des Ressources Humaines';
  const contactName =
    letter.recipient.company?.trim() && letter.recipient.recipientName?.trim()
      ? letter.recipient.recipientName.trim()
      : '';
  const roleLine = letter.recipient.recipientRole?.trim() || '';
  const addressLine = letter.recipient.companyAddress?.trim() || '';

  return (
    <div className="flex items-start justify-between gap-6 mb-4 text-[7.8px] text-[#475569]">
      <div
        className={`min-w-0 max-w-[275px] leading-snug ${variant === 'rail' ? 'pl-3 border-l-[1.5px]' : ''}`}
        style={variant === 'rail' ? { borderColor: accentText } : undefined}
      >
        <div className="text-[9.5px] font-extrabold uppercase tracking-[0.03em] text-[#0F172A] leading-tight">
          {companyName}
        </div>
        {(contactName || roleLine) && (
          <div className="text-[7.7px] uppercase tracking-[0.08em] text-[#64748B] mt-0.5">
            {[contactName, roleLine].filter(Boolean).join(' · ')}
          </div>
        )}

        <div className="mt-1.5 space-y-0.5">
          {addressLine && (
            <div>
              {variant !== 'clean' && (
                <span className="font-bold mr-1" style={{ color: accentText }}>
                  ADRESSE :
                </span>
              )}
              <span>{addressLine}</span>
            </div>
          )}
          {letter.meta.referenceCode && (
            <div>
              {variant !== 'clean' ? (
                <span className="font-bold mr-1" style={{ color: accentText }}>
                  RÉF. :
                </span>
              ) : (
                <span className="text-[#64748B] mr-1">Réf.</span>
              )}
              <span className="font-mono text-[7.4px]">{letter.meta.referenceCode}</span>
            </div>
          )}
        </div>
      </div>

      <div className="text-right shrink-0 space-y-0.5 pt-0.5 leading-snug">
        <div>
          <span className="font-bold uppercase tracking-[0.05em] mr-1" style={{ color: accentText }}>
            DATE :
          </span>
          <span className="text-[#1E293B] font-medium">{letter.meta.cityDate}</span>
        </div>
        {totalPages > 1 && (
          <div className="font-mono text-[7px] font-semibold tabular-nums" style={{ color: accentText }}>
            Page {pageNumber} / {totalPages}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * True full-width A4 corporate/personal letterhead renderer for all 20 CV templates.
 * Matches the 3 authentic stationery architectures (stepped, diagonal, parallel, + executive framed).
 * Zero logos, zero emblems, zero watermarks, zero QR codes.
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
  const pageBg = config.pageBg;
  const fontFamily = getFontFamily(config.font);
  const accentText = getAccentTextOnSurface(accent, pageBg);
  const twoTone = splitTwoToneName(letter.sender.fullName);
  const contacts = getContactEntries(letter.sender);

  // Harmonious stepped tones derived from the CV template palette
  const stepDeep = mixHex(accent, '#090D16', 0.44);
  const stepDark = mixHex(accent, secondary, 0.5);
  const stepMid = accent;
  const stepLight = mixHex(accent, '#FFFFFF', 0.34);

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
  const senderName = (letter.sender.fullName || 'Nom Prénom').trim();
  const senderRole = (letter.sender.title || '').trim();

  return (
    <div className={`cv-pages-stack flex flex-col gap-5 ${className}`}>
      {visiblePages.map((slice) => {
        // ──────────────────────────────────────────────────────────────────
        // FAMILY 1: STEPPED BAR LETTERHEAD (Reference 1 style)
        // mathew-gold, hanif-amber, anderson-terracotta, lime-bento, cobalt-studio
        // ──────────────────────────────────────────────────────────────────
        if (config.archetype === 'stepped') {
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
                style={{ fontFamily, backgroundColor: pageBg, color: '#0F172A' }}
              >
                {/* Top Header: Stepped gradient bar (left edge) + Pure Sender Wordmark */}
                <header className="pt-11 flex items-center gap-5 shrink-0">
                  <div className="w-[148px] h-[18px] flex shrink-0" aria-hidden="true">
                    <span className="flex-[4]" style={{ backgroundColor: stepDeep }} />
                    <span className="flex-[2]" style={{ backgroundColor: stepDark }} />
                    <span className="flex-[1.4]" style={{ backgroundColor: stepMid }} />
                    <span className="flex-[1]" style={{ backgroundColor: stepLight }} />
                  </div>
                  <div className="min-w-0 pr-10">
                    <h2
                      className="text-[16.5px] font-extrabold uppercase tracking-[0.04em] leading-none truncate"
                      style={{ color: secondary }}
                    >
                      {senderName}
                    </h2>
                    {senderRole && (
                      <div className="text-[7.8px] uppercase tracking-[0.22em] text-[#64748B] mt-1.5 truncate">
                        {senderRole}
                      </div>
                    )}
                  </div>
                </header>

                {/* Wide Full-Width Letter Body */}
                <main className="flex-1 px-11 pt-9 pb-4 flex flex-col justify-between">
                  <div>
                    {slice.isFirstPage ? (
                      <>
                        <LetterMetaBlock
                          letter={letter}
                          accentText={accentText}
                          pageNumber={slice.pageNumber}
                          totalPages={slice.totalPages}
                          variant="rail"
                        />

                        <div className="mb-4 pb-1.5 border-b border-[#E2E8F0] text-[8.8px]">
                          <span
                            className="font-bold uppercase tracking-[0.06em] mr-1.5"
                            style={{ color: accentText }}
                          >
                            Objet :
                          </span>
                          <span className="font-semibold text-[#0F172A]">{objectLine}</span>
                        </div>
                      </>
                    ) : (
                      <ContinuationLine
                        fullName={senderName}
                        objectLine={objectLine}
                        pageNumber={slice.pageNumber}
                        totalPages={slice.totalPages}
                        accentText={accentText}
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
                    <div className="pt-5">
                      <LetterSignatureBlock
                        name={letter.content.signatureName || senderName}
                        role={senderRole}
                        accent={accentText}
                        cursive={useCursive}
                        align="left"
                        uppercaseName
                      />
                    </div>
                  )}
                </main>

                {/* Bottom Footer: 3-column Icon Contacts + Full-Width Stepped Bar */}
                <footer className="shrink-0 pt-2 pb-6">
                  {contacts.length > 0 && (
                    <div className="px-11 pb-4 grid grid-cols-3 gap-3 text-[7.2px] text-[#334155]">
                      {letter.sender.phone?.trim() && (
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0"
                            style={{ backgroundColor: accentText, color: '#FFFFFF' }}
                          >
                            <Phone size={9} strokeWidth={2.2} />
                          </span>
                          <span className="truncate leading-tight">{letter.sender.phone.trim()}</span>
                        </div>
                      )}
                      {(letter.sender.email?.trim() || letter.sender.linkedin?.trim()) && (
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0"
                            style={{ backgroundColor: accentText, color: '#FFFFFF' }}
                          >
                            <Globe size={9} strokeWidth={2.2} />
                          </span>
                          <div className="min-w-0 flex flex-col leading-tight">
                            {letter.sender.email?.trim() && (
                              <span className="truncate">{letter.sender.email.trim()}</span>
                            )}
                            {letter.sender.linkedin?.trim() && (
                              <span className="truncate text-[#64748B]">{letter.sender.linkedin.trim()}</span>
                            )}
                          </div>
                        </div>
                      )}
                      {letter.sender.location?.trim() && (
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0"
                            style={{ backgroundColor: accentText, color: '#FFFFFF' }}
                          >
                            <MapPin size={9} strokeWidth={2.2} />
                          </span>
                          <span className="truncate leading-tight">{letter.sender.location.trim()}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="pl-11 h-[15px] flex" aria-hidden="true">
                    <span className="flex-[0.8]" style={{ backgroundColor: stepLight }} />
                    <span className="flex-[1.2]" style={{ backgroundColor: stepMid }} />
                    <span className="flex-[1.8]" style={{ backgroundColor: stepDark }} />
                    <span className="flex-[5]" style={{ backgroundColor: stepDeep }} />
                  </div>
                </footer>
              </div>
            </A4PageSheet>
          );
        }

        // ──────────────────────────────────────────────────────────────────
        // FAMILY 2: DIAGONAL SHARDS LETTERHEAD (Reference 2 style)
        // jon-waves, crimson-tabs, baxter-cyan, periwinkle-dark, confetti-bento
        // ──────────────────────────────────────────────────────────────────
        if (config.archetype === 'diagonal') {
          const tabColor = contrastRatio(stepDeep, '#FFFFFF') >= 4.2 ? stepDeep : secondary;
          const tabIconFg = getReadableOn(tabColor, '#0F172A');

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
                style={{ fontFamily, backgroundColor: pageBg, color: '#0F172A' }}
              >
                {/* Crisp Opposite Diagonal Corner Shards SVG (Reference 2 geometry) */}
                <svg
                  viewBox="0 0 495 700"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  {/* Top-right layered diagonal blades */}
                  <polygon points="342,0 495,0 495,126 426,56" fill={stepDeep} />
                  <polygon points="392,0 495,0 495,156" fill={accent} />
                  <line x1="364" y1="0" x2="495" y2="132" stroke="#FFFFFF" strokeWidth="3.2" />
                  <polygon points="366,64 446,64 495,112 495,134 402,94" fill={secondary} opacity="0.22" />
                  <line x1="358" y1="64" x2="452" y2="64" stroke="#FFFFFF" strokeWidth="2.5" />

                  {/* Bottom-left mirrored diagonal blades */}
                  <polygon points="0,584 74,700 0,700" fill={accent} />
                  <polygon points="0,626 112,700 0,700" fill={stepDeep} />
                  <line x1="0" y1="604" x2="90" y2="700" stroke="#FFFFFF" strokeWidth="3" />
                  <polygon points="0,664 56,664 88,700 62,700 0,680" fill={secondary} opacity="0.18" />
                </svg>

                {/* Top-Left Pure Typographic Identity (NO logo circle) */}
                <header className="relative z-10 px-10 pt-10 pb-3 shrink-0">
                  <div className="max-w-[295px]">
                    <div className="w-10 h-[2.5px] mb-2.5" style={{ backgroundColor: accentText }} />
                    <h2 className="text-[19px] font-extrabold tracking-tight leading-none text-[#0F172A]">
                      {twoTone.first}{' '}
                      <span style={{ color: accentText }}>{twoTone.rest}</span>
                    </h2>
                    {senderRole && (
                      <div className="text-[8px] uppercase tracking-[0.2em] text-[#64748B] font-semibold mt-1.5">
                        {senderRole}
                      </div>
                    )}
                  </div>
                </header>

                {/* Main Wide Letter Body */}
                <main className="relative z-10 flex-1 px-10 pt-5 pb-2 flex flex-col justify-between">
                  <div>
                    {slice.isFirstPage ? (
                      <>
                        <LetterMetaBlock
                          letter={letter}
                          accentText={accentText}
                          pageNumber={slice.pageNumber}
                          totalPages={slice.totalPages}
                          variant="labeled"
                        />

                        <div className="mb-3.5 pb-1.5 border-b border-[#E2E8F0] text-[8.8px]">
                          <span
                            className="font-bold mr-1.5"
                            style={{ color: accentText }}
                          >
                            Objet :
                          </span>
                          <span className="font-semibold text-[#0F172A]">{objectLine}</span>
                        </div>
                      </>
                    ) : (
                      <ContinuationLine
                        fullName={senderName}
                        objectLine={objectLine}
                        pageNumber={slice.pageNumber}
                        totalPages={slice.totalPages}
                        accentText={accentText}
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
                </main>

                {/* Bottom Row: Left Signature + Right Stacked Icon Contact Tabs */}
                <footer className="relative z-10 flex items-end justify-between gap-4 pl-14 pb-8 pt-3 shrink-0">
                  <div className="pb-16">
                    {slice.showClosingAndSignature && (
                      <LetterSignatureBlock
                        name={letter.content.signatureName || senderName}
                        role={senderRole}
                        accent={accentText}
                        cursive={useCursive}
                        align="left"
                        uppercaseName={false}
                      />
                    )}
                  </div>

                  {/* Right-edge stacked contact tabs (Reference 2 signature footer) */}
                  <div className="flex flex-col gap-1.5 items-end shrink-0">
                    {contacts.slice(0, 4).map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="text-[7.2px] text-[#334155] font-medium max-w-[185px] truncate">
                            {item.value}
                          </span>
                          <span
                            className="w-[26px] h-[17px] rounded-l-[3px] flex items-center justify-center shrink-0"
                            style={{ backgroundColor: tabColor, color: tabIconFg }}
                          >
                            <Icon size={9} strokeWidth={2.2} />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </footer>
              </div>
            </A4PageSheet>
          );
        }

        // ──────────────────────────────────────────────────────────────────
        // FAMILY 3: PARALLEL RULE LETTERHEAD (Reference 3 style)
        // ethan-atelier, sarah-bordeaux, amber-cream, henson-sable, sam-monochrome
        // ──────────────────────────────────────────────────────────────────
        if (config.archetype === 'parallel') {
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
                style={{ fontFamily, backgroundColor: pageBg, color: '#0F172A' }}
              >
                {/* Top Header: Editorial Wordmark (NO logo) + 4 Crisp Parallel Rules to right edge */}
                <header className="pt-11 pl-10 flex items-center gap-5 shrink-0">
                  <div className="min-w-0 max-w-[215px] shrink-0">
                    <h2
                      className="text-[19px] font-extrabold tracking-[0.02em] leading-none truncate"
                      style={{ color: accentText }}
                    >
                      {senderName}
                    </h2>
                    {senderRole && (
                      <div className="text-[7.4px] uppercase tracking-[0.2em] text-[#64748B] mt-1.5 truncate">
                        {senderRole}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 flex flex-col gap-[4px]" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-[2.4px] w-full"
                        style={{ backgroundColor: accentText }}
                      />
                    ))}
                  </div>
                </header>

                {/* Spacious Open Full-Width Prose Sheet (NO center watermark) */}
                <main className="flex-1 px-11 pt-9 pb-4 flex flex-col justify-between">
                  <div>
                    {slice.isFirstPage ? (
                      <>
                        <LetterMetaBlock
                          letter={letter}
                          accentText={accentText}
                          pageNumber={slice.pageNumber}
                          totalPages={slice.totalPages}
                          variant="clean"
                        />

                        <div
                          className="mb-4 pb-1.5 border-b text-[8.9px]"
                          style={{ borderColor: `${accentText}40` }}
                        >
                          <span
                            className="font-bold uppercase tracking-[0.06em] mr-1.5"
                            style={{ color: accentText }}
                          >
                            Objet :
                          </span>
                          <span className="font-semibold text-[#0F172A]">{objectLine}</span>
                        </div>
                      </>
                    ) : (
                      <ContinuationLine
                        fullName={senderName}
                        objectLine={objectLine}
                        pageNumber={slice.pageNumber}
                        totalPages={slice.totalPages}
                        accentText={accentText}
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
                    <div className="pt-5">
                      <LetterSignatureBlock
                        name={letter.content.signatureName || senderName}
                        role={senderRole}
                        accent={accentText}
                        cursive={useCursive}
                        align="left"
                        showRule
                      />
                    </div>
                  )}
                </main>

                {/* Bottom Full-Width Hairline Rule + 2-Column Icon Contact Footer (NO QR code) */}
                <footer className="shrink-0 pb-9">
                  <div className="h-[1.2px] w-full mb-4" style={{ backgroundColor: accentText }} />
                  <div className="px-11 grid grid-cols-2 gap-x-8 gap-y-2 text-[7.4px] text-[#334155]">
                    {contacts.map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <div key={idx} className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-[15px] h-[15px] rounded-full flex items-center justify-center shrink-0"
                            style={{ backgroundColor: accentText, color: '#FFFFFF' }}
                          >
                            <Icon size={8} strokeWidth={2.2} />
                          </span>
                          <span className="truncate leading-tight">{item.value}</span>
                        </div>
                      );
                    })}
                  </div>
                </footer>
              </div>
            </A4PageSheet>
          );
        }

        // ──────────────────────────────────────────────────────────────────
        // FAMILY 4: EXECUTIVE / ATS FRAMED LETTERHEAD
        // jonathan-navy, helene-grid, executive-bandeau, saleh-slate, morgan-royal
        // ──────────────────────────────────────────────────────────────────
        const headerBarColor = contrastRatio(accent, '#FFFFFF') >= 2.2 ? accent : secondary;
        const isHelene = layoutId === 'helene-grid';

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
              style={{ fontFamily, backgroundColor: pageBg, color: '#0F172A' }}
            >
              {/* Slim Top Stationery Edge Bar */}
              <div className="shrink-0">
                <div className="h-[12px] w-full" style={{ backgroundColor: headerBarColor }} />
                {isHelene && (
                  <div className="h-[6px] w-full" style={{ backgroundColor: accent }} />
                )}
              </div>

              {/* Clean Executive Typographic Header */}
              <header className="px-11 pt-7 pb-4 border-b border-[#E2E8F0] flex items-end justify-between gap-6 shrink-0">
                <div className="min-w-0">
                  <h2
                    className="text-[19.5px] font-extrabold tracking-tight leading-none truncate"
                    style={{ color: headerBarColor }}
                  >
                    {senderName}
                  </h2>
                  {senderRole && (
                    <div className="text-[8px] uppercase tracking-[0.18em] text-[#64748B] font-semibold mt-1.5 truncate">
                      {senderRole}
                    </div>
                  )}
                </div>

                <div className="text-right text-[7.3px] text-[#475569] space-y-0.5 shrink-0">
                  {contacts.slice(0, 3).map((item, idx) => (
                    <div key={idx}>{item.value}</div>
                  ))}
                </div>
              </header>

              {/* Main Full-Width Body */}
              <main className="flex-1 px-11 pt-6 pb-4 flex flex-col justify-between">
                <div>
                  {slice.isFirstPage ? (
                    <>
                      <LetterMetaBlock
                        letter={letter}
                        accentText={accentText}
                        pageNumber={slice.pageNumber}
                        totalPages={slice.totalPages}
                        variant="rail"
                      />

                      <div
                        className="mb-4 px-3 py-1.5 text-[8.8px] border-b"
                        style={{
                          backgroundColor: config.defaultHighlight || '#F8FAFC',
                          borderColor: `${headerBarColor}55`,
                        }}
                      >
                        <span
                          className="font-bold uppercase tracking-[0.06em] mr-1.5"
                          style={{ color: accentText }}
                        >
                          Objet :
                        </span>
                        <span className="font-semibold text-[#0F172A]">{objectLine}</span>
                      </div>
                    </>
                  ) : (
                    <ContinuationLine
                      fullName={senderName}
                      objectLine={objectLine}
                      pageNumber={slice.pageNumber}
                      totalPages={slice.totalPages}
                      accentText={accentText}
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
                  <div className="pt-5">
                    <LetterSignatureBlock
                      name={letter.content.signatureName || senderName}
                      role={senderRole}
                      accent={accentText}
                      cursive={useCursive}
                      align="left"
                      showRule
                    />
                  </div>
                )}
              </main>

              {/* Executive Double-Rule Contact Footer */}
              <footer className="px-11 pb-7 pt-2 shrink-0">
                <div className="h-[2px] w-full" style={{ backgroundColor: headerBarColor }} />
                <div className="h-[1px] w-full mt-[2px] mb-2.5" style={{ backgroundColor: isHelene ? accent : `${headerBarColor}45` }} />
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[7px] text-[#475569]">
                  {contacts.slice(0, 3).map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <span key={idx} className="inline-flex items-center gap-1.5 min-w-0">
                        <Icon size={8.5} strokeWidth={2.2} />
                        <span className="truncate">{item.value}</span>
                      </span>
                    );
                  })}
                  {slice.totalPages > 1 && (
                    <span className="font-mono tabular-nums font-semibold" style={{ color: accentText }}>
                      {slice.pageNumber} / {slice.totalPages}
                    </span>
                  )}
                </div>
              </footer>
            </div>
          </A4PageSheet>
        );
      })}
    </div>
  );
}
