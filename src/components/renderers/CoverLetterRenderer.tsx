import React, { useEffect, useMemo } from 'react';
import { Globe, Phone } from 'lucide-react';
import { CoverLetterDocument } from '../../types/wemantche';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { getLetterLayoutConfig, isCorporateLetterhead } from '../../data/letterheads';
import { paginateCoverLetter, type LetterPageSlice } from '../../utils/coverLetterPagination';
import { A4PageSheet, getFontFamily } from './cvShared';
import {
  LetterheadBackgroundSvg,
  LetterheadContactsRow,
  LetterheadSideContacts,
  LetterSignatureBlock,
  contrastRatio,
  getAccentTextOnWhite,
  getReadableOn,
  relativeLuminance,
  splitTwoToneName,
} from './LetterheadChrome';

interface CoverLetterRendererProps {
  letter: CoverLetterDocument;
  className?: string;
  onPageCountChange?: (count: number) => void;
  /** Optional override to show a single page (e.g., compact preview). */
  onlyPageIndex?: number;
}

function ContinuationHeader({
  fullName,
  objectLine,
  pageNumber,
  totalPages,
  accent,
  compact = false,
}: {
  fullName: string;
  objectLine: string;
  pageNumber: number;
  totalPages: number;
  accent: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 border-b border-[#E2E8F0] ${
        compact ? 'pb-2 mb-4' : 'pb-2 mb-5'
      }`}
    >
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
        className="shrink-0 font-mono text-[7.6px] font-semibold tabular-nums whitespace-nowrap"
        style={{ color: getAccentTextOnWhite(accent) }}
      >
        Page {pageNumber} / {totalPages}
      </span>
    </div>
  );
}

function FormalRecipientBlock({
  recipient,
  primaryLabelColor,
  widthClass = 'w-[48%]',
  className = '',
}: {
  recipient: CoverLetterDocument['recipient'];
  primaryLabelColor?: string;
  widthClass?: string;
  className?: string;
}) {
  const company = recipient.company?.trim();
  const recipientName = recipient.recipientName?.trim();
  const recipientRole = recipient.recipientRole?.trim();
  const address = recipient.companyAddress?.trim();

  const heading = recipientName || company || 'Madame, Monsieur';
  const lines = [
    recipientName && recipientRole ? recipientRole : null,
    recipientName && company ? company : null,
    !recipientName && recipientRole ? recipientRole : null,
    address || null,
  ].filter(Boolean) as string[];

  return (
    <div className={`ml-auto ${widthClass} text-left text-[8.2px] leading-[1.35] text-[#1E293B] ${className}`}>
      <div
        className="font-semibold text-[#0B1F33]"
        style={primaryLabelColor ? { color: primaryLabelColor } : undefined}
      >
        {heading}
      </div>
      {lines.map((line, idx) => (
        <div key={idx} className="text-[#334155]">
          {line}
        </div>
      ))}
    </div>
  );
}

function LetterProseBody({
  slice,
  salutation,
  fontSizePx,
  lineHeight,
  paragraphGapPx,
  salutationGapPx,
  boldSalutation = false,
  salutationUppercase = false,
  indentParagraphs = false,
}: {
  slice: LetterPageSlice;
  salutation: string;
  fontSizePx: number;
  lineHeight: number;
  paragraphGapPx: number;
  salutationGapPx: number;
  boldSalutation?: boolean;
  salutationUppercase?: boolean;
  indentParagraphs?: boolean;
}) {
  const renderParagraph = (text: string, idx: number) => {
    const isBulletList = text
      .split('\n')
      .some((line) => /^\s*[-•–]\s+/.test(line));
    if (isBulletList) {
      return (
        <div key={idx} className="text-left space-y-0.5">
          {text.split('\n').map((line, lIdx) => {
            const trimmed = line.trim();
            const isItem = /^[-•–]\s+/.test(trimmed);
            return (
              <p
                key={lIdx}
                className={isItem ? 'pl-4 text-left whitespace-pre-line' : 'text-left whitespace-pre-line'}
              >
                {trimmed}
              </p>
            );
          })}
        </div>
      );
    }
    return (
      <p
        key={idx}
        className={`text-left text-pretty whitespace-pre-line ${
          indentParagraphs ? 'indent-[20px]' : ''
        }`}
      >
        {text}
      </p>
    );
  };

  return (
    <div
      lang="fr"
      className="flex flex-col text-[#1E293B]"
      style={{
        fontSize: `${fontSizePx}px`,
        lineHeight,
      }}
    >
      {slice.showSalutation && (
        <p
          className={`${boldSalutation ? 'font-semibold text-[#0B1F33]' : 'text-[#0B1F33]'} ${
            salutationUppercase ? 'uppercase tracking-wide text-[8.8px]' : ''
          }`}
          style={{ marginBottom: `${salutationGapPx}px` }}
        >
          {salutation || 'Madame, Monsieur,'}
        </p>
      )}

      <div className="flex flex-col" style={{ gap: `${paragraphGapPx}px` }}>
        {slice.paragraphs.map((p, idx) => renderParagraph(p, idx))}

        {slice.showClosingAndSignature && slice.closingText && (
          <p
            className={`text-left text-pretty whitespace-pre-line ${
              indentParagraphs ? 'indent-[20px]' : ''
            }`}
          >
            {slice.closingText}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Renders any of the 8 corporate vector letterheads across 1, 2, 3+ A4 pages cleanly.
 */
function CorporateLetterheadPage({
  letter,
  slice,
  primary,
  secondary,
  highlight,
}: {
  letter: CoverLetterDocument;
  slice: LetterPageSlice;
  primary: string;
  secondary: string;
  highlight?: string;
}) {
  const style = letter.layoutStyle;
  const config = getLetterLayoutConfig(style);
  const accentText = getAccentTextOnWhite(primary);
  const twoTone = splitTwoToneName(letter.sender.fullName);
  const useCursive =
    letter.content.showCursiveSignature !== undefined
      ? letter.content.showCursiveSignature
      : config.defaultCursiveSignature;

  // Horizontal & vertical safe content insets matched to each letterhead's SVG shapes
  const contentPaddingClass = (() => {
    if (style === 'charcoal-crimson') return 'px-[48px]';
    if (style === 'azure-frame') return 'px-[48px]';
    return 'px-[38px]';
  })();

  const topOffsetStyle = (() => {
    if (style === 'crimson-chevron') return { paddingTop: '32px' };
    if (style === 'charcoal-crimson') return { paddingTop: '32px' };
    if (style === 'azure-frame') return { paddingTop: '32px' };
    if (style === 'apex-sunset') return { paddingTop: '28px' };
    if (style === 'lime-diagonal') return { paddingTop: '50px' };
    if (style === 'forest-capsule') return { paddingTop: '90px' };
    if (style === 'emerald-origami') return { paddingTop: '48px' };
    return { paddingTop: slice.isFirstPage ? '60px' : '64px' }; // cyan-ribbon clears 3D Z-ribbon
  })();

  const bottomOffsetPx = (() => {
    if (style === 'crimson-chevron') return 62;
    if (style === 'charcoal-crimson') return 62;
    if (style === 'azure-frame') return 62;
    if (style === 'apex-sunset') return 78;
    if (style === 'lime-diagonal') return 48;
    if (style === 'forest-capsule') return 44;
    if (style === 'emerald-origami') return 76;
    return 86; // cyan-ribbon — strictly above the footer circle icons (y=615)
  })();

  const hasRightSideContactsInFooter =
    style === 'lime-diagonal' ||
    style === 'forest-capsule' ||
    style === 'emerald-origami';

  const senderSubLines = [
    letter.sender.title,
    letter.sender.location,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  const objectLine = letter.meta.objectLine?.trim() || 'Candidature';

  return (
    <div
      className="relative w-full h-full bg-white overflow-hidden"
      style={{ fontFamily: '"DM Sans", "Plus Jakarta Sans", system-ui, sans-serif', color: '#0B1F33' }}
    >
      {/* Full-bleed crisp SVG letterhead graphics */}
      <LetterheadBackgroundSvg
        style={style}
        primary={primary}
        secondary={secondary}
        highlight={highlight}
      />

      {/* Forest Capsule absolute header locked inside top protruding capsule & green bar */}
      {style === 'forest-capsule' && (
        <div className="absolute inset-x-0 top-[20px] h-[64px] flex items-center justify-between z-10">
          <div
            className="w-[196px] pl-6 pr-5 flex items-center min-w-0"
            style={{ color: getReadableOn(secondary) }}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-wide leading-tight truncate">
                {letter.sender.fullName || 'Nom Prénom'}
              </div>
              {letter.sender.title && (
                <div className="text-[7.2px] opacity-85 leading-tight truncate mt-0.5">
                  {letter.sender.title}
                </div>
              )}
            </div>
          </div>

          <div
            className="flex-1 h-[30px] -mt-[6px] pl-5 pr-6 flex items-center justify-end gap-4 text-[7.3px] font-medium min-w-0"
            style={{ color: getReadableOn(primary) }}
          >
            {letter.sender.phone && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-[15px] h-[15px] rounded-full border border-current flex items-center justify-center shrink-0">
                  <Phone size={7.5} />
                </span>
                <span>{letter.sender.phone}</span>
              </span>
            )}
            {(letter.sender.email || letter.sender.linkedin) && (
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <span className="w-[15px] h-[15px] rounded-full border border-current flex items-center justify-center shrink-0">
                  <Globe size={7.5} />
                </span>
                <span className="truncate">{letter.sender.email || letter.sender.linkedin}</span>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Content Flow Container */}
      <div
        className={`relative z-10 w-full h-full flex flex-col ${contentPaddingClass}`}
        style={{
          ...topOffsetStyle,
          paddingBottom: `${bottomOffsetPx}px`,
        }}
      >
        <div className="min-h-0 flex-1 flex flex-col">
          {/* === PAGE 1: UNIFIED FORMAL FRENCH LETTER FORMAT === */}
          {slice.isFirstPage ? (
            <>
              {/* Top Row: Sender Identity (LEFT, styled per template) + Place & Date (RIGHT) */}
              {style !== 'forest-capsule' ? (
                <header
                  className={`flex items-start justify-between gap-4 pb-2 mb-4 shrink-0 ${
                    style === 'crimson-chevron' || style === 'azure-frame'
                      ? 'border-b border-[#E2E8F0]'
                      : ''
                  }`}
                >
                  <div className="min-w-0 max-w-[56%]">
                    <div
                      className="text-[12px] font-extrabold tracking-tight text-[#0B1F33] leading-tight truncate"
                      style={style === 'cyan-ribbon' ? { color: accentText } : undefined}
                    >
                      {style === 'apex-sunset' || style === 'lime-diagonal' || style === 'cyan-ribbon' ? (
                        <>
                          {twoTone.first}{' '}
                          <span className={style === 'cyan-ribbon' ? 'font-normal text-[#475569]' : 'font-normal'}>
                            {twoTone.rest}
                          </span>
                        </>
                      ) : (
                        letter.sender.fullName || 'Nom Prénom'
                      )}
                    </div>
                    {senderSubLines.map((line, i) => (
                      <div
                        key={i}
                        className="text-[7.4px] text-[#475569] leading-snug truncate mt-0.5"
                      >
                        {line}
                      </div>
                    ))}
                    {letter.sender.email && (
                      <div className="text-[7.1px] text-[#64748B] leading-snug truncate">
                        {letter.sender.email}
                      </div>
                    )}
                    {style === 'charcoal-crimson' && (
                      <div
                        className="h-[1.5px] w-[52px] mt-1.5"
                        style={{ backgroundColor: primary }}
                      />
                    )}
                  </div>

                  <div
                    className={`text-right shrink-0 text-[7.9px] text-[#334155] leading-snug ${
                      style === 'apex-sunset' ? 'pr-[24px]' : ''
                    } ${style === 'emerald-origami' ? 'pt-7' : 'pt-0.5'}`}
                  >
                    <div>{letter.meta.cityDate}</div>
                    {letter.meta.referenceCode && (
                      <div className="font-mono text-[6.9px] text-[#64748B] mt-0.5">
                        Réf. {letter.meta.referenceCode}
                      </div>
                    )}
                    {slice.totalPages > 1 && (
                      <div
                        className="font-mono text-[6.9px] font-semibold mt-0.5 tabular-nums"
                        style={{ color: accentText }}
                      >
                        Page 1 / {slice.totalPages}
                      </div>
                    )}
                  </div>
                </header>
              ) : (
                <div className="flex items-start justify-end mb-4 text-right text-[7.9px] text-[#334155] leading-snug">
                  <div>
                    <div>{letter.meta.cityDate}</div>
                    {letter.meta.referenceCode && (
                      <div className="font-mono text-[6.9px] text-[#64748B] mt-0.5">
                        Réf. {letter.meta.referenceCode}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Recipient Block: Indented Right Half, Text Left-Aligned */}
              <FormalRecipientBlock
                recipient={letter.recipient}
                primaryLabelColor={
                  style === 'charcoal-crimson' ||
                  style === 'azure-frame' ||
                  style === 'lime-diagonal' ||
                  style === 'cyan-ribbon'
                    ? accentText
                    : '#0B1F33'
                }
                widthClass="w-[47%]"
                className="mb-5"
              />

              {/* Object Line: Full Width Left-Aligned, Bold Italic */}
              <div className="mb-[18px] pb-1.5 border-b border-[#E2E8F0] text-[8.7px] leading-snug">
                <span className="font-bold italic" style={{ color: accentText }}>
                  Objet :{' '}
                </span>
                <span className="font-bold italic text-[#0B1F33]">{objectLine}</span>
              </div>
            </>
          ) : (
            <ContinuationHeader
              fullName={letter.sender.fullName}
              objectLine={objectLine}
              pageNumber={slice.pageNumber}
              totalPages={slice.totalPages}
              accent={primary}
            />
          )}

          {/* Prose Body (Left-Aligned with indented dash bullets) */}
          <LetterProseBody
            slice={slice}
            salutation={letter.content.salutation}
            fontSizePx={slice.fontSizePx}
            lineHeight={slice.lineHeight}
            paragraphGapPx={slice.paragraphGapPx}
            salutationGapPx={slice.salutationGapPx}
            boldSalutation={false}
            salutationUppercase={false}
          />

          {/* Signature Block: Always on the Right Half (Optional side contact badges moved Left) */}
          {slice.showClosingAndSignature && (
            <div
              className={`flex items-end ${
                hasRightSideContactsInFooter ? 'justify-between gap-4' : 'justify-end'
              }`}
              style={{ marginTop: `${slice.signatureMarginTopPx}px` }}
            >
              {hasRightSideContactsInFooter && (
                <LetterheadSideContacts
                  sender={letter.sender}
                  style={style}
                  primary={primary}
                />
              )}

              <div className={hasRightSideContactsInFooter ? 'shrink-0' : 'w-[47%] flex justify-center'}>
                <LetterSignatureBlock
                  name={letter.content.signatureName || letter.sender.fullName}
                  role={letter.sender.title}
                  accent={
                    style === 'apex-sunset'
                      ? '#94A3B8'
                      : style === 'forest-capsule' || style === 'lime-diagonal'
                        ? '#334155'
                        : accentText
                  }
                  cursive={useCursive}
                  align="center"
                  showRule={
                    style === 'apex-sunset' ||
                    style === 'lime-diagonal' ||
                    style === 'forest-capsule' ||
                    style === 'cyan-ribbon'
                  }
                  showSignatureLabel={style === 'apex-sunset' || style === 'cyan-ribbon'}
                  fromPrefix={style === 'cyan-ribbon' ? 'De.' : undefined}
                  uppercaseName={style === 'emerald-origami' || style === 'lime-diagonal'}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* === FIXED BOTTOM CONTACT STRIPS INSIDE LETTERHEAD FOOTERS === */}
      {style === 'crimson-chevron' && (
        <div className="absolute inset-x-0 bottom-[34px] h-[20px] flex items-center z-10">
          <LetterheadContactsRow
            sender={letter.sender}
            style={style}
            primary={primary}
            secondary={secondary}
          />
        </div>
      )}

      {(style === 'charcoal-crimson' || style === 'azure-frame') && (
        <div className="absolute inset-x-0 bottom-[26px] h-[26px] flex items-center z-10">
          <LetterheadContactsRow
            sender={letter.sender}
            style={style}
            primary={primary}
            secondary={secondary}
          />
        </div>
      )}

      {style === 'apex-sunset' && (
        <div className="absolute inset-x-0 bottom-[20px] h-[50px] z-10">
          <LetterheadContactsRow
            sender={letter.sender}
            style={style}
            primary={primary}
            secondary={secondary}
          />
        </div>
      )}

      {style === 'cyan-ribbon' && (
        <div className="absolute inset-x-0 bottom-[24px] h-[40px] z-10">
          <LetterheadContactsRow
            sender={letter.sender}
            style={style}
            primary={primary}
            secondary={secondary}
          />
        </div>
      )}

      {/* Discreet page footer indicator placed inside safe margin away from diagonal ribbons */}
      {slice.totalPages > 1 &&
        (style === 'lime-diagonal' || style === 'forest-capsule' || style === 'emerald-origami') && (
          <div
            className={`absolute font-mono text-[7px] text-[#64748B] tabular-nums z-10 ${
              style === 'emerald-origami'
                ? 'right-[40px] top-[34px]'
                : 'right-[38px] bottom-[44px]'
            }`}
          >
            {slice.pageNumber} / {slice.totalPages}
          </div>
        )}
    </div>
  );
}

/**
 * Full multi-page cover letter renderer supporting all 12 A4 layouts
 * (8 corporate vector letterheads + 4 classic / CV-matched designs).
 */
export function CoverLetterRenderer({
  letter,
  className = '',
  onPageCountChange,
  onlyPageIndex,
}: CoverLetterRendererProps) {
  const template =
    CV_TEMPLATES.find((t) => t.id === letter.templateId) || DEFAULT_CV_TEMPLATE;
  const layoutConfig = getLetterLayoutConfig(letter.layoutStyle);
  const isLetterhead = isCorporateLetterhead(letter.layoutStyle);

  const primaryColor = isLetterhead
    ? letter.accentOverride || layoutConfig.defaultPrimary
    : letter.accentOverride || template.vars.accent || '#0057B8';
  const secondaryColor = isLetterhead
    ? layoutConfig.defaultSecondary
    : template.vars.side && template.vars.side !== '#FFFFFF' && template.vars.side !== '#ffffff'
      ? template.vars.side
      : '#0F172A';

  const isLightSide = relativeLuminance(secondaryColor) > 0.45;
  const sideFg = isLightSide ? '#0B1F33' : template.vars.sideFg || '#FFFFFF';
  const sideBorderColor = isLightSide
    ? 'rgba(11, 31, 51, 0.14)'
    : 'rgba(255, 255, 255, 0.18)';
  const sideAccentText =
    contrastRatio(primaryColor, secondaryColor) >= 3.2
      ? primaryColor
      : isLightSide
        ? '#0B1F33'
        : '#FFFFFF';
  const accentTextOnWhite = getAccentTextOnWhite(primaryColor);
  const fontFamily = getFontFamily(template.vars.font);

  const useCursive =
    letter.content.showCursiveSignature !== undefined
      ? letter.content.showCursiveSignature
      : layoutConfig.defaultCursiveSignature;

  const pages = useMemo(() => paginateCoverLetter(letter), [letter]);

  useEffect(() => {
    if (onPageCountChange) {
      onPageCountChange(pages.length);
    }
  }, [pages.length, onPageCountChange]);

  const contactItems = [
    letter.sender.phone,
    letter.sender.email,
    letter.sender.location,
    letter.sender.linkedin,
  ]
    .map((item) => (item || '').trim())
    .filter(Boolean);

  const visiblePages =
    onlyPageIndex !== undefined ? pages.slice(onlyPageIndex, onlyPageIndex + 1) : pages;

  return (
    <div className={`cv-pages-stack flex flex-col gap-5 ${className}`}>
      {visiblePages.map((slice) => {
        // === 8 CORPORATE VECTOR LETTERHEADS ===
        if (isLetterhead) {
          return (
            <A4PageSheet
              key={slice.pageNumber}
              pageNumber={slice.pageNumber}
              totalPages={slice.totalPages}
              isLastSheet={slice.isLastPage}
              density={0}
              backgroundColor="#FFFFFF"
            >
              <CorporateLetterheadPage
                letter={letter}
                slice={slice}
                primary={primaryColor}
                secondary={secondaryColor}
                highlight={layoutConfig.defaultHighlight}
              />
            </A4PageSheet>
          );
        }

        // === EDITORIAL BI-COLONNE ===
        if (letter.layoutStyle === 'editorial-bicolonne') {
          return (
            <A4PageSheet
              key={slice.pageNumber}
              pageNumber={slice.pageNumber}
              totalPages={slice.totalPages}
              isLastSheet={slice.isLastPage}
              density={0}
              backgroundColor="#FFFFFF"
            >
              <div className="w-full h-full flex" style={{ fontFamily, color: '#0B1F33' }}>
                <aside
                  className="w-[144px] shrink-0 px-4 py-7 flex flex-col justify-between"
                  style={{ backgroundColor: secondaryColor, color: sideFg }}
                >
                  <div className="space-y-5">
                    <div>
                      <div
                        className="w-7 h-1 rounded-full mb-2.5"
                        style={{ backgroundColor: primaryColor }}
                      />
                      <div className="text-[13px] font-extrabold leading-tight tracking-tight">
                        {letter.sender.fullName || 'Nom Prénom'}
                      </div>
                      {letter.sender.title && (
                        <div className="text-[8.5px] opacity-80 leading-snug mt-1">
                          {letter.sender.title}
                        </div>
                      )}
                    </div>

                    {slice.isFirstPage && (
                      <div className="space-y-1.5 pt-3 border-t" style={{ borderColor: sideBorderColor }}>
                        <div
                          className="text-[7.5px] font-bold uppercase tracking-wider"
                          style={{ color: sideAccentText }}
                        >
                          Coordonnées
                        </div>
                        <div className="space-y-1 text-[8px] opacity-90 leading-snug break-words">
                          {contactItems.map((line, i) => (
                            <div key={i}>{line}</div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {slice.totalPages > 1 && (
                    <div
                      className="text-[7.5px] opacity-75 pt-4 border-t leading-snug font-mono tabular-nums"
                      style={{ borderColor: sideBorderColor }}
                    >
                      Page {slice.pageNumber} / {slice.totalPages}
                    </div>
                  )}
                </aside>

                <main className="flex-1 px-7 py-7 flex flex-col bg-white min-w-0">
                  {slice.isFirstPage ? (
                    <>
                      <div className="flex items-start justify-end mb-4 text-right text-[8px] text-[#334155] leading-snug">
                        <div>
                          <div>{letter.meta.cityDate}</div>
                          {letter.meta.referenceCode && (
                            <div className="font-mono text-[7.2px] text-[#64748B] mt-0.5">
                              Réf. {letter.meta.referenceCode}
                            </div>
                          )}
                        </div>
                      </div>

                      <FormalRecipientBlock
                        recipient={letter.recipient}
                        widthClass="w-[56%]"
                        className="mb-5"
                      />

                      <div className="pb-2 mb-[18px] border-b border-[#E2E8F0] text-[9px] leading-snug">
                        <span className="font-bold italic" style={{ color: accentTextOnWhite }}>
                          Objet :{' '}
                        </span>
                        <span className="font-bold italic text-[#0B1F33]">
                          {letter.meta.objectLine || 'Candidature'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <ContinuationHeader
                      fullName={letter.sender.fullName}
                      objectLine={letter.meta.objectLine}
                      pageNumber={slice.pageNumber}
                      totalPages={slice.totalPages}
                      accent={primaryColor}
                    />
                  )}

                  <LetterProseBody
                    slice={slice}
                    salutation={letter.content.salutation}
                    fontSizePx={slice.fontSizePx}
                    lineHeight={slice.lineHeight}
                    paragraphGapPx={slice.paragraphGapPx}
                    salutationGapPx={slice.salutationGapPx}
                  />

                  {slice.showClosingAndSignature && (
                    <div
                      className="flex justify-end"
                      style={{ marginTop: `${slice.signatureMarginTopPx}px` }}
                    >
                      <div className="w-[56%] flex justify-center">
                        <LetterSignatureBlock
                          name={letter.content.signatureName || letter.sender.fullName}
                          role={letter.sender.title}
                          accent={accentTextOnWhite}
                          cursive={useCursive}
                          align="center"
                        />
                      </div>
                    </div>
                  )}
                </main>
              </div>
            </A4PageSheet>
          );
        }

        // === CLASSIQUE FRANCAIS ===
        if (letter.layoutStyle === 'classique-francais') {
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
                className="w-full h-full px-10 py-8 flex flex-col bg-white"
                style={{ fontFamily: '"Lora", Georgia, serif', color: '#0F172A' }}
              >
                <div className="flex-1 flex flex-col">
                  {slice.isFirstPage ? (
                    <>
                      {/* Top row: Sender LEFT + Place/Date RIGHT */}
                      <div className="flex justify-between items-start gap-6 mb-5">
                        <div className="space-y-0.5 text-[8.4px] leading-snug max-w-[52%]">
                          <div className="text-[11px] font-bold text-[#0B1F33]">
                            {letter.sender.fullName || 'Nom Prénom'}
                          </div>
                          {letter.sender.title && (
                            <div className="text-[8.1px] text-[#475569] italic">{letter.sender.title}</div>
                          )}
                          <div className="pt-0.5 space-y-0.5 text-[#334155]">
                            {contactItems.map((line, i) => (
                              <div key={i}>{line}</div>
                            ))}
                          </div>
                        </div>

                        <div className="text-right shrink-0 text-[8.5px] text-[#334155] leading-snug">
                          <div>{letter.meta.cityDate}</div>
                          {letter.meta.referenceCode && (
                            <div className="text-[7.5px] text-[#64748B] font-mono mt-0.5">
                              Réf. {letter.meta.referenceCode}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Recipient block indented right, text left-aligned */}
                      <FormalRecipientBlock
                        recipient={letter.recipient}
                        widthClass="w-[47%]"
                        className="mb-6"
                      />

                      {/* Object line left-aligned, bold italic */}
                      <div className="mb-5 text-[9px] leading-snug">
                        <span className="font-bold italic text-[#0B1F33]">Objet : </span>
                        <span className="font-bold italic" style={{ color: accentTextOnWhite }}>
                          {letter.meta.objectLine || 'Candidature'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <ContinuationHeader
                      fullName={letter.sender.fullName}
                      objectLine={letter.meta.objectLine}
                      pageNumber={slice.pageNumber}
                      totalPages={slice.totalPages}
                      accent={primaryColor}
                    />
                  )}

                  <LetterProseBody
                    slice={slice}
                    salutation={letter.content.salutation}
                    fontSizePx={slice.fontSizePx}
                    lineHeight={slice.lineHeight}
                    paragraphGapPx={slice.paragraphGapPx}
                    salutationGapPx={slice.salutationGapPx}
                    boldSalutation={false}
                    indentParagraphs
                  />

                  {slice.showClosingAndSignature && (
                    <div
                      className="flex justify-end"
                      style={{ marginTop: `${slice.signatureMarginTopPx}px` }}
                    >
                      <div className="w-[47%] flex justify-center">
                        <LetterSignatureBlock
                          name={letter.content.signatureName || letter.sender.fullName}
                          role={letter.sender.title}
                          accent={accentTextOnWhite}
                          cursive={useCursive}
                          align="center"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {slice.totalPages > 1 && (
                  <div className="mt-auto pt-3 flex items-end justify-start">
                    <span className="text-[7.5px] font-mono text-[#64748B] tabular-nums">
                      Page {slice.pageNumber} / {slice.totalPages}
                    </span>
                  </div>
                )}
              </div>
            </A4PageSheet>
          );
        }

        // === EXECUTIF EPURE ===
        if (letter.layoutStyle === 'executif-epure') {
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
                className="w-full h-full px-9 py-7 flex flex-col bg-white"
                style={{ fontFamily, color: '#0B1F33' }}
              >
                <div className="flex-1 flex flex-col">
                  {slice.isFirstPage ? (
                    <>
                      <header className="pb-3 mb-4 border-b-2" style={{ borderColor: primaryColor }}>
                        <div className="flex items-end justify-between gap-4">
                          <div>
                            <h2 className="text-[17px] font-extrabold tracking-tight text-[#0B1F33] leading-none">
                              {letter.sender.fullName || 'Nom Prénom'}
                            </h2>
                            {letter.sender.title && (
                              <div className="text-[9.2px] font-semibold mt-1" style={{ color: accentTextOnWhite }}>
                                {letter.sender.title}
                              </div>
                            )}
                          </div>
                          <div className="text-right text-[7.6px] text-[#475569] space-y-0.5 leading-snug">
                            {contactItems.map((line, i) => (
                              <div key={i}>{line}</div>
                            ))}
                          </div>
                        </div>
                      </header>

                      <div className="flex items-start justify-end mb-3.5 text-right text-[8.2px] text-[#5B7083]">
                        <div>
                          <div>{letter.meta.cityDate}</div>
                          {letter.meta.referenceCode && (
                            <div className="font-mono text-[7.4px] mt-0.5">Réf. {letter.meta.referenceCode}</div>
                          )}
                        </div>
                      </div>

                      <FormalRecipientBlock
                        recipient={letter.recipient}
                        widthClass="w-[47%]"
                        className="mb-5"
                      />

                      <div className="px-3.5 py-1.5 mb-[18px] rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[9px]">
                        <span className="font-bold italic text-[#0B1F33]">Objet : </span>
                        <span className="font-bold italic text-[#0B1F33]">
                          {letter.meta.objectLine || 'Candidature'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <ContinuationHeader
                      fullName={letter.sender.fullName}
                      objectLine={letter.meta.objectLine}
                      pageNumber={slice.pageNumber}
                      totalPages={slice.totalPages}
                      accent={primaryColor}
                    />
                  )}

                  <LetterProseBody
                    slice={slice}
                    salutation={letter.content.salutation}
                    fontSizePx={slice.fontSizePx}
                    lineHeight={slice.lineHeight}
                    paragraphGapPx={slice.paragraphGapPx}
                    salutationGapPx={slice.salutationGapPx}
                  />

                  {slice.showClosingAndSignature && (
                    <div
                      className="flex justify-end"
                      style={{ marginTop: `${slice.signatureMarginTopPx}px` }}
                    >
                      <div className="w-[47%] flex justify-center">
                        <LetterSignatureBlock
                          name={letter.content.signatureName || letter.sender.fullName}
                          role={letter.sender.title}
                          accent={accentTextOnWhite}
                          cursive={useCursive}
                          align="center"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-auto pt-2.5 flex items-center justify-between border-t border-[#E2E8F0]">
                  <span className="text-[7.5px] text-[#64748B]">
                    Dossier de candidature · {letter.sender.fullName}
                    {slice.totalPages > 1 && ` · Page ${slice.pageNumber} / ${slice.totalPages}`}
                  </span>
                </div>
              </div>
            </A4PageSheet>
          );
        }

        // === DEFAULT: ASSORTI-CV ===
        return (
          <A4PageSheet
            key={slice.pageNumber}
            pageNumber={slice.pageNumber}
            totalPages={slice.totalPages}
            isLastSheet={slice.isLastPage}
            density={0}
            backgroundColor="#FFFFFF"
          >
            <div className="w-full h-full flex flex-col bg-white" style={{ fontFamily, color: '#0B1F33' }}>
              <div className="flex-1 flex flex-col">
                <header
                  className={`px-9 flex items-center justify-between gap-4 ${slice.isFirstPage ? 'py-5' : 'py-3'}`}
                  style={{ backgroundColor: secondaryColor, color: sideFg }}
                >
                  <div className="min-w-0">
                    <div
                      className={`${slice.isFirstPage ? 'text-[16.5px]' : 'text-[12.5px]'} font-extrabold tracking-tight leading-tight truncate`}
                    >
                      {letter.sender.fullName || 'Nom Prénom'}
                    </div>
                    {letter.sender.title && slice.isFirstPage && (
                      <div className="text-[9.2px] font-semibold mt-0.5 truncate" style={{ color: sideAccentText }}>
                        {letter.sender.title}
                      </div>
                    )}
                  </div>

                  {slice.isFirstPage ? (
                    <div className="text-right text-[7.6px] opacity-90 space-y-0.5 leading-snug shrink-0">
                      {contactItems.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-right text-[8px] font-mono tabular-nums opacity-90 shrink-0">
                      Page {slice.pageNumber} / {slice.totalPages}
                    </div>
                  )}
                </header>

                <div className="h-[3px] w-full" style={{ backgroundColor: primaryColor }} />

                <div className="px-9 pt-5 pb-3 flex-1 flex flex-col">
                  {slice.isFirstPage ? (
                    <>
                      <div className="flex items-start justify-end mb-4 text-right text-[8.3px] text-[#334155]">
                        <div>
                          <div className="font-medium">{letter.meta.cityDate}</div>
                          {letter.meta.referenceCode && (
                            <div className="text-[7.4px] font-mono text-[#64748B] mt-0.5">
                              Réf. {letter.meta.referenceCode}
                            </div>
                          )}
                        </div>
                      </div>

                      <FormalRecipientBlock
                        recipient={letter.recipient}
                        widthClass="w-[47%]"
                        className="mb-5"
                      />

                      <div className="pt-1.5 pb-1.5 mb-[18px] border-y border-[#E2E8F0] text-[9px]">
                        <span className="font-bold italic" style={{ color: accentTextOnWhite }}>
                          Objet :{' '}
                        </span>
                        <span className="font-bold italic text-[#0B1F33]">
                          {letter.meta.objectLine || 'Candidature'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <ContinuationHeader
                      fullName={letter.sender.fullName}
                      objectLine={letter.meta.objectLine}
                      pageNumber={slice.pageNumber}
                      totalPages={slice.totalPages}
                      accent={primaryColor}
                    />
                  )}

                  <LetterProseBody
                    slice={slice}
                    salutation={letter.content.salutation}
                    fontSizePx={slice.fontSizePx}
                    lineHeight={slice.lineHeight}
                    paragraphGapPx={slice.paragraphGapPx}
                    salutationGapPx={slice.salutationGapPx}
                  />

                  {slice.showClosingAndSignature && (
                    <div
                      className="flex justify-end"
                      style={{ marginTop: `${slice.signatureMarginTopPx}px` }}
                    >
                      <div className="w-[47%] flex justify-center">
                        <LetterSignatureBlock
                          name={letter.content.signatureName || letter.sender.fullName}
                          role={letter.sender.title}
                          accent={accentTextOnWhite}
                          cursive={useCursive}
                          align="center"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-auto px-9 pb-6 pt-2 flex items-end justify-between">
                <div className="text-[7.5px] text-[#64748B]">
                  {slice.totalPages > 1
                    ? `Page ${slice.pageNumber} / ${slice.totalPages} · Pièce jointe : Curriculum Vitae`
                    : 'Pièce jointe : Curriculum Vitae'}
                </div>
              </div>
            </div>
          </A4PageSheet>
        );
      })}
    </div>
  );
}
