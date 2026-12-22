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
  LetterheadEmblem,
  LetterheadSideContacts,
  LetterSignatureBlock,
  contrastRatio,
  getAccentTextOnWhite,
  getInitials,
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
        compact ? 'pb-2 mb-3.5' : 'pb-2 mb-4'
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

function LetterProseBody({
  slice,
  salutation,
  fontSizePx,
  lineHeight,
  paragraphGapPx,
  indent = false,
  boldSalutation = true,
  salutationUppercase = false,
  justify = true,
}: {
  slice: LetterPageSlice;
  salutation: string;
  fontSizePx: number;
  lineHeight: number;
  paragraphGapPx: number;
  indent?: boolean;
  boldSalutation?: boolean;
  salutationUppercase?: boolean;
  justify?: boolean;
}) {
  const alignCls = justify ? 'text-justify [hyphens:auto]' : 'text-left text-pretty';
  return (
    <div
      lang="fr"
      className="flex flex-col text-[#1E293B]"
      style={{
        fontSize: `${fontSizePx}px`,
        lineHeight,
        gap: `${paragraphGapPx}px`,
      }}
    >
      {slice.showSalutation && (
        <p
          className={`${boldSalutation ? 'font-bold text-[#050A38]' : 'text-[#050A38]'} ${
            salutationUppercase ? 'uppercase tracking-wide text-[8.8px]' : ''
          }`}
        >
          {salutation || 'Madame, Monsieur,'}
        </p>
      )}

      {slice.paragraphs.map((p, idx) => (
        <p
          key={idx}
          className={`${alignCls} whitespace-pre-line ${indent ? 'indent-6' : ''}`}
        >
          {p}
        </p>
      ))}

      {slice.showClosingAndSignature && slice.closingText && (
        <p className={`${alignCls} whitespace-pre-line ${indent ? 'indent-6' : ''}`}>
          {slice.closingText}
        </p>
      )}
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
  const initials = getInitials(letter.sender.fullName);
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
    if (style === 'crimson-chevron') return { paddingTop: '34px' };
    if (style === 'charcoal-crimson') return { paddingTop: '34px' };
    if (style === 'azure-frame') return { paddingTop: '36px' };
    if (style === 'apex-sunset') return { paddingTop: '30px' };
    if (style === 'lime-diagonal') return { paddingTop: '54px' };
    if (style === 'forest-capsule') return { paddingTop: '92px' };
    if (style === 'emerald-origami') return { paddingTop: '52px' };
    return { paddingTop: slice.isFirstPage ? '52px' : '68px' }; // cyan-ribbon
  })();

  const bottomOffsetPx = (() => {
    if (style === 'crimson-chevron') return 64;
    if (style === 'charcoal-crimson') return 64;
    if (style === 'azure-frame') return 62;
    if (style === 'apex-sunset') return 78;
    if (style === 'lime-diagonal') return 48;
    if (style === 'forest-capsule') return 44;
    if (style === 'emerald-origami') return 90;
    return 74; // cyan-ribbon
  })();

  const hasRightSideContactsInFooter =
    style === 'lime-diagonal' ||
    style === 'forest-capsule' ||
    style === 'emerald-origami';

  const hasSignatureRight =
    style === 'charcoal-crimson' || style === 'azure-frame';

  const recipientLines = [
    letter.recipient.recipientName,
    letter.recipient.recipientRole,
    letter.recipient.company,
    letter.recipient.companyAddress,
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
            className="w-[196px] pl-6 pr-5 flex items-center gap-2.5 min-w-0"
            style={{ color: getReadableOn(secondary) }}
          >
            <LetterheadEmblem
              style={style}
              primary={primary}
              secondary={secondary}
              initials={initials}
              size={28}
            />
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
        className={`relative z-10 w-full h-full flex flex-col justify-between ${contentPaddingClass}`}
        style={{
          ...topOffsetStyle,
          paddingBottom: `${bottomOffsetPx}px`,
        }}
      >
        <div className="min-h-0 flex-1 flex flex-col">
          {/* === PAGE 1 HEADER & META === */}
          {slice.isFirstPage ? (
            <>
              {/* Charcoal-crimson centered header with responsive crimson rule */}
              {style === 'charcoal-crimson' && (
                <header className="flex items-center justify-center gap-3 pb-4 mb-3 shrink-0">
                  <span
                    className="flex-1 h-[1.5px] max-w-[92px] -ml-10"
                    style={{ backgroundColor: primary }}
                  />
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LetterheadEmblem
                      style={style}
                      primary={primary}
                      secondary={secondary}
                      initials={initials}
                      size={30}
                    />
                    <div className="text-left min-w-0">
                      <div className="text-[12.5px] font-extrabold tracking-tight text-[#0B1F33] leading-tight truncate">
                        {letter.sender.fullName || 'Nom Prénom'}
                      </div>
                      {letter.sender.title && (
                        <div className="text-[7px] uppercase tracking-[0.14em] text-[#64748B] truncate mt-0.5">
                          {letter.sender.title}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="flex-1 max-w-[92px]" aria-hidden="true" />
                </header>
              )}

              {/* Azure-frame left emblem + hairline rule */}
              {style === 'azure-frame' && (
                <header className="flex items-center gap-2.5 pb-3.5 mb-3.5 border-b border-[#DCE7F0]">
                  <LetterheadEmblem
                    style={style}
                    primary={primary}
                    secondary={secondary}
                    initials={initials}
                    size={30}
                  />
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-extrabold tracking-tight text-[#0B1F33] leading-tight truncate">
                      {letter.sender.fullName || 'Nom Prénom'}
                    </div>
                    {letter.sender.title && (
                      <div className="text-[7px] uppercase tracking-[0.14em] text-[#64748B] truncate mt-0.5">
                        {letter.sender.title}
                      </div>
                    )}
                  </div>
                </header>
              )}

              {/* Crimson-chevron clean top identity (contacts rendered cleanly in footer bar) */}
              {style === 'crimson-chevron' && (
                <header className="flex items-center justify-between gap-4 pb-3 mb-4 border-b border-[#E2E8F0] shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LetterheadEmblem
                      style={style}
                      primary={primary}
                      secondary={secondary}
                      initials={initials}
                      size={28}
                    />
                    <div className="min-w-0">
                      <div className="text-[13px] font-extrabold tracking-tight text-[#0B1F33] leading-tight truncate">
                        {letter.sender.fullName || 'Nom Prénom'}
                      </div>
                      {letter.sender.title && (
                        <div className="text-[7.6px] uppercase tracking-[0.1em] font-semibold truncate mt-0.5" style={{ color: accentText }}>
                          {letter.sender.title}
                        </div>
                      )}
                    </div>
                  </div>
                  {letter.sender.linkedin && (
                    <div className="text-right text-[7.3px] text-[#64748B] leading-snug shrink-0 max-w-[165px] truncate">
                      {letter.sender.linkedin}
                    </div>
                  )}
                </header>
              )}

              {/* Apex-sunset split header: brand left + FROM block right */}
              {style === 'apex-sunset' && (
                <header className="flex items-start justify-between gap-4 pb-5 mb-2">
                  <div className="flex items-center gap-2.5 min-w-0 pt-1">
                    <LetterheadEmblem
                      style={style}
                      primary={primary}
                      secondary={secondary}
                      initials={initials}
                      size={32}
                    />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-extrabold tracking-tight text-[#0B1F33] leading-tight truncate">
                        {twoTone.first}{' '}
                        <span className="font-normal">{twoTone.rest}</span>
                      </div>
                      {letter.sender.title && (
                        <div className="text-[6.8px] uppercase tracking-[0.14em] text-[#64748B] truncate mt-0.5">
                          {letter.sender.title}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right pr-[24px] shrink-0 leading-snug">
                    <div className="text-[6.8px] uppercase tracking-wider text-[#64748B]">De</div>
                    <div className="text-[8.2px] font-bold text-[#0B1F33]">
                      {letter.sender.fullName || 'Nom Prénom'}
                    </div>
                    {letter.sender.title && (
                      <div className="text-[7px] text-[#64748B] max-w-[130px] truncate">
                        {letter.sender.title}
                      </div>
                    )}
                  </div>
                </header>
              )}

              {/* Lime-diagonal top-left emblem lockup */}
              {style === 'lime-diagonal' && (
                <header className="flex items-center gap-2.5 pb-4 mb-2">
                  <LetterheadEmblem
                    style={style}
                    primary={primary}
                    secondary={secondary}
                    initials={initials}
                    size={30}
                  />
                  <div className="min-w-0">
                    <div className="text-[13px] font-extrabold tracking-tight text-[#0B1F33] leading-tight truncate">
                      {twoTone.first}{' '}
                      <span className="font-normal">{twoTone.rest}</span>
                    </div>
                    {letter.sender.title && (
                      <div className="text-[7px] uppercase tracking-[0.14em] text-[#64748B] truncate mt-0.5">
                        {letter.sender.title}
                      </div>
                    )}
                  </div>
                </header>
              )}

              {/* Emerald-origami left badge emblem */}
              {style === 'emerald-origami' && (
                <header className="flex items-center gap-2.5 pb-4 mb-2">
                  <LetterheadEmblem
                    style={style}
                    primary={primary}
                    secondary={secondary}
                    initials={initials}
                    size={30}
                  />
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-extrabold tracking-tight text-[#0B1F33] leading-tight truncate">
                      {letter.sender.fullName || 'Nom Prénom'}
                    </div>
                    {letter.sender.title && (
                      <div className="text-[7.2px] text-[#64748B] truncate mt-0.5">
                        {letter.sender.title}
                      </div>
                    )}
                  </div>
                </header>
              )}

              {/* Cyan-ribbon top-right two-tone identity */}
              {style === 'cyan-ribbon' && (
                <header className="flex items-center justify-end gap-2.5 pb-4 mb-2">
                  <LetterheadEmblem
                    style={style}
                    primary={primary}
                    secondary={secondary}
                    initials={initials}
                    size={30}
                  />
                  <div className="min-w-0 text-left">
                    <div className="text-[12.5px] font-extrabold tracking-tight leading-tight truncate">
                      <span style={{ color: accentText }}>{twoTone.first}</span>
                      {twoTone.rest && (
                        <span className="font-normal text-[#475569]"> {twoTone.rest}</span>
                      )}
                    </div>
                    {letter.sender.title && (
                      <div className="text-[6.8px] uppercase tracking-[0.14em] text-[#64748B] truncate mt-0.5">
                        {letter.sender.title}
                      </div>
                    )}
                  </div>
                </header>
              )}

              {/* Recipient + Date Row */}
              <div className="flex items-start justify-between gap-4 text-[7.8px] text-[#475569] mb-3.5">
                <div className="space-y-0.5 leading-snug max-w-[265px]">
                  <div className="text-[7px] font-bold uppercase tracking-wider text-[#64748B]">
                    {style === 'emerald-origami' ? 'Candidat' : 'À'}
                  </div>
                  {style === 'emerald-origami' ? (
                    <>
                      <div className="text-[9.2px] font-extrabold uppercase tracking-wide" style={{ color: accentText }}>
                        {letter.sender.fullName || 'Nom Prénom'}
                      </div>
                      {letter.sender.title && <div className="text-[#475569]">{letter.sender.title}</div>}
                      <div className="pt-1 space-y-0.5 text-[7.3px]">
                        {letter.sender.location && <div><strong style={{ color: accentText }}>A :</strong> {letter.sender.location}</div>}
                        {letter.sender.email && <div><strong style={{ color: accentText }}>E :</strong> {letter.sender.email}</div>}
                        {letter.sender.phone && <div><strong style={{ color: accentText }}>T :</strong> {letter.sender.phone}</div>}
                      </div>
                      {(letter.recipient.company || letter.recipient.recipientName) && (
                        <div className="pt-1.5 text-[7.3px] text-[#334155]">
                          <strong style={{ color: accentText }}>À : </strong>
                          {[letter.recipient.recipientName, letter.recipient.company]
                            .filter(Boolean)
                            .join(' — ')}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div
                        className="text-[9px] font-bold leading-tight"
                        style={{
                          color:
                            style === 'charcoal-crimson' ||
                            style === 'azure-frame' ||
                            style === 'lime-diagonal' ||
                            style === 'cyan-ribbon'
                              ? accentText
                              : '#0B1F33',
                        }}
                      >
                        {letter.recipient.recipientName || letter.recipient.company || 'Direction des Ressources Humaines'}
                      </div>
                      {recipientLines
                        .filter((l) => l !== (letter.recipient.recipientName || letter.recipient.company))
                        .slice(0, 3)
                        .map((line, i) => (
                          <div key={i} className={style === 'cyan-ribbon' && i === 0 ? 'italic' : ''}>
                            {line}
                          </div>
                        ))}
                      {(style === 'apex-sunset' || style === 'lime-diagonal' || style === 'cyan-ribbon') && (
                        <div className="pt-1 space-y-0.5 text-[7.2px]">
                          {letter.sender.email && (
                            <div>
                              <strong style={style !== 'apex-sunset' ? { color: accentText } : undefined}>E : </strong>
                              {letter.sender.email}
                            </div>
                          )}
                          {letter.sender.phone && (
                            <div>
                              <strong style={style !== 'apex-sunset' ? { color: accentText } : undefined}>T : </strong>
                              {letter.sender.phone}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="text-right shrink-0 text-[7.8px] text-[#475569] leading-snug">
                  {style === 'forest-capsule' || style === 'cyan-ribbon' ? (
                    <div>
                      <strong
                        className="uppercase tracking-wider text-[7.2px]"
                        style={style === 'cyan-ribbon' ? { color: accentText } : { color: '#0B1F33' }}
                      >
                        Date :{' '}
                      </strong>
                      {letter.meta.cityDate}
                    </div>
                  ) : (
                    <div>{letter.meta.cityDate}</div>
                  )}
                  {letter.meta.referenceCode && (
                    <div className="font-mono text-[7px] text-[#64748B] mt-0.5">
                      Réf. {letter.meta.referenceCode}
                    </div>
                  )}
                  {slice.totalPages > 1 && (
                    <div
                      className="font-mono text-[7px] font-semibold mt-1 tabular-nums"
                      style={{ color: accentText }}
                    >
                      Page 1 / {slice.totalPages}
                    </div>
                  )}
                </div>
              </div>

              {/* Clean Object Line */}
              <div className="mb-3.5 pb-1.5 border-b border-[#E2E8F0] text-[8.8px] leading-snug">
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
              accent={primary}
            />
          )}

          {/* Prose Body */}
          <LetterProseBody
            slice={slice}
            salutation={letter.content.salutation}
            fontSizePx={config.metrics.fontSizePx}
            lineHeight={config.metrics.lineHeight}
            paragraphGapPx={config.metrics.paragraphGapPx}
            boldSalutation={style !== 'emerald-origami'}
            salutationUppercase={style === 'cyan-ribbon'}
          />

          {/* Signature & Optional Side Contacts Row (final page only) */}
          {slice.showClosingAndSignature && (
            <div
              className={`mt-auto pt-4 flex items-end ${
                hasRightSideContactsInFooter
                  ? 'justify-between gap-4'
                  : hasSignatureRight
                    ? 'justify-end'
                    : 'justify-start'
              }`}
            >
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
                align={hasSignatureRight ? 'right' : 'left'}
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

              {hasRightSideContactsInFooter && (
                <LetterheadSideContacts
                  sender={letter.sender}
                  style={style}
                  primary={primary}
                />
              )}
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

  const recipientLines = [
    letter.recipient.company,
    letter.recipient.recipientName,
    letter.recipient.recipientRole,
    letter.recipient.companyAddress,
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
                      <>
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

                        {recipientLines.length > 0 && (
                          <div className="space-y-1.5 pt-3 border-t" style={{ borderColor: sideBorderColor }}>
                            <div
                              className="text-[7.5px] font-bold uppercase tracking-wider"
                              style={{ color: sideAccentText }}
                            >
                              Destinataire
                            </div>
                            <div className="space-y-0.5 text-[8px] opacity-90 leading-snug">
                              {recipientLines.map((line, i) => (
                                <div key={i} className={i === 0 ? 'font-bold opacity-100' : ''}>
                                  {line}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div className="text-[7.5px] opacity-75 pt-4 border-t leading-snug" style={{ borderColor: sideBorderColor }}>
                    <div>{letter.meta.cityDate}</div>
                    {letter.meta.referenceCode && <div className="mt-1">Réf. {letter.meta.referenceCode}</div>}
                    {slice.totalPages > 1 && (
                      <div className="mt-1.5 font-mono tabular-nums">
                        Page {slice.pageNumber} / {slice.totalPages}
                      </div>
                    )}
                  </div>
                </aside>

                <main className="flex-1 px-7 py-8 flex flex-col justify-between bg-white min-w-0">
                  <div className="flex-1">
                    {slice.isFirstPage ? (
                      <div className="pb-3 mb-4 border-b border-[#E2E8F0]">
                        <div
                          className="text-[8px] font-bold uppercase tracking-[0.14em]"
                          style={{ color: accentTextOnWhite }}
                        >
                          Lettre de motivation
                        </div>
                        <h2 className="text-[12.5px] font-bold text-[#0B1F33] leading-snug mt-1">
                          {letter.meta.objectLine || 'Candidature'}
                        </h2>
                      </div>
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
                      fontSizePx={layoutConfig.metrics.fontSizePx}
                      lineHeight={layoutConfig.metrics.lineHeight}
                      paragraphGapPx={layoutConfig.metrics.paragraphGapPx}
                    />
                  </div>

                  {slice.showClosingAndSignature && (
                    <div className="pt-4 flex justify-end">
                      <LetterSignatureBlock
                        name={letter.content.signatureName || letter.sender.fullName}
                        role={letter.sender.title}
                        accent={accentTextOnWhite}
                        cursive={useCursive}
                        align="right"
                      />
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
                className="w-full h-full px-10 py-9 flex flex-col justify-between bg-white"
                style={{ fontFamily: '"Lora", Georgia, serif', color: '#0F172A' }}
              >
                <div className="flex-1">
                  {slice.isFirstPage ? (
                    <>
                      <div className="flex justify-between items-start gap-6 mb-4">
                        <div className="space-y-0.5 text-[8.8px] leading-snug max-w-[205px]">
                          <div className="text-[11.5px] font-bold text-[#0B1F33]">
                            {letter.sender.fullName || 'Nom Prénom'}
                          </div>
                          {letter.sender.title && (
                            <div className="text-[8.5px] text-[#475569] italic">{letter.sender.title}</div>
                          )}
                          <div className="pt-1.5 space-y-0.5 text-[#334155]">
                            {contactItems.map((line, i) => (
                              <div key={i}>{line}</div>
                            ))}
                          </div>
                        </div>

                        <div className="text-right space-y-0.5 text-[8.8px] leading-snug max-w-[205px] pt-8">
                          <div className="font-bold text-[#0B1F33]">
                            {letter.recipient.company || 'Entreprise'}
                          </div>
                          {letter.recipient.recipientName && (
                            <div>À l&apos;attention de {letter.recipient.recipientName}</div>
                          )}
                          {letter.recipient.recipientRole && (
                            <div className="text-[#475569]">{letter.recipient.recipientRole}</div>
                          )}
                          {letter.recipient.companyAddress && (
                            <div className="text-[#475569]">{letter.recipient.companyAddress}</div>
                          )}
                        </div>
                      </div>

                      <div className="text-right text-[8.8px] text-[#334155] mb-3">
                        {letter.meta.cityDate}
                      </div>

                      <div className="pt-1 pb-2 mb-4 border-b border-[#CBD5E1] text-[9.5px]">
                        <span className="font-bold text-[#0B1F33]">Objet : </span>
                        <span className="font-semibold" style={{ color: accentTextOnWhite }}>
                          {letter.meta.objectLine || 'Candidature'}
                        </span>
                        {letter.meta.referenceCode && (
                          <span className="text-[8.5px] text-[#64748B]">
                            {' '}· Réf. {letter.meta.referenceCode}
                          </span>
                        )}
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
                    fontSizePx={layoutConfig.metrics.fontSizePx}
                    lineHeight={layoutConfig.metrics.lineHeight}
                    paragraphGapPx={layoutConfig.metrics.paragraphGapPx}
                    indent={true}
                    boldSalutation={false}
                  />
                </div>

                <div className="pt-4 flex items-end justify-between">
                  <span className="text-[7.5px] font-mono text-[#64748B] tabular-nums">
                    {slice.totalPages > 1 ? `Page ${slice.pageNumber} / ${slice.totalPages}` : ''}
                  </span>
                  {slice.showClosingAndSignature && (
                    <div className="pr-4">
                      <LetterSignatureBlock
                        name={letter.content.signatureName || letter.sender.fullName}
                        accent={accentTextOnWhite}
                        cursive={useCursive}
                        align="left"
                      />
                    </div>
                  )}
                </div>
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
                className="w-full h-full px-9 py-8 flex flex-col justify-between bg-white"
                style={{ fontFamily, color: '#0B1F33' }}
              >
                <div className="flex-1">
                  {slice.isFirstPage ? (
                    <>
                      <header className="pb-3.5 mb-4 border-b-2" style={{ borderColor: primaryColor }}>
                        <div className="flex items-end justify-between gap-4">
                          <div>
                            <h2 className="text-[18px] font-extrabold tracking-tight text-[#0B1F33] leading-none">
                              {letter.sender.fullName || 'Nom Prénom'}
                            </h2>
                            {letter.sender.title && (
                              <div className="text-[9.5px] font-semibold mt-1.5" style={{ color: accentTextOnWhite }}>
                                {letter.sender.title}
                              </div>
                            )}
                          </div>
                          <div className="text-right text-[7.8px] text-[#475569] space-y-0.5 leading-snug">
                            {contactItems.map((line, i) => (
                              <div key={i}>{line}</div>
                            ))}
                          </div>
                        </div>
                      </header>

                      <div className="flex items-start justify-between gap-6 text-[8.6px] text-[#334155] mb-3.5">
                        <div className="space-y-0.5 leading-snug">
                          <div className="font-bold text-[#0B1F33]">{letter.recipient.company || 'Entreprise'}</div>
                          {letter.recipient.recipientName && <div>{letter.recipient.recipientName}</div>}
                          {letter.recipient.recipientRole && (
                            <div className="text-[#5B7083]">{letter.recipient.recipientRole}</div>
                          )}
                          {letter.recipient.companyAddress && (
                            <div className="text-[#5B7083]">{letter.recipient.companyAddress}</div>
                          )}
                        </div>
                        <div className="text-right text-[8.4px] text-[#5B7083] shrink-0">
                          <div>{letter.meta.cityDate}</div>
                          {letter.meta.referenceCode && (
                            <div className="font-mono text-[7.8px] mt-0.5">Réf. {letter.meta.referenceCode}</div>
                          )}
                        </div>
                      </div>

                      <div className="px-3.5 py-2 mb-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[9.5px]">
                        <span className="font-bold text-[#0B1F33]">Objet : </span>
                        <span className="font-semibold text-[#0B1F33]">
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
                    fontSizePx={layoutConfig.metrics.fontSizePx}
                    lineHeight={layoutConfig.metrics.lineHeight}
                    paragraphGapPx={layoutConfig.metrics.paragraphGapPx}
                  />
                </div>

                <div className="pt-4 flex items-center justify-between border-t border-[#E2E8F0]">
                  <span className="text-[7.8px] text-[#64748B]">
                    Dossier de candidature · {letter.sender.fullName}
                    {slice.totalPages > 1 && ` · Page ${slice.pageNumber} / ${slice.totalPages}`}
                  </span>
                  {slice.showClosingAndSignature && (
                    <LetterSignatureBlock
                      name={letter.content.signatureName || letter.sender.fullName}
                      accent={accentTextOnWhite}
                      cursive={useCursive}
                      align="right"
                    />
                  )}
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
            <div className="w-full h-full flex flex-col justify-between bg-white" style={{ fontFamily, color: '#0B1F33' }}>
              <div className="flex-1 flex flex-col">
                <header
                  className={`px-9 flex items-center justify-between gap-4 ${slice.isFirstPage ? 'py-6' : 'py-3.5'}`}
                  style={{ backgroundColor: secondaryColor, color: sideFg }}
                >
                  <div className="min-w-0">
                    <div
                      className={`${slice.isFirstPage ? 'text-[17px]' : 'text-[12.5px]'} font-extrabold tracking-tight leading-tight truncate`}
                    >
                      {letter.sender.fullName || 'Nom Prénom'}
                    </div>
                    {letter.sender.title && slice.isFirstPage && (
                      <div className="text-[9.5px] font-semibold mt-1 truncate" style={{ color: sideAccentText }}>
                        {letter.sender.title}
                      </div>
                    )}
                  </div>

                  {slice.isFirstPage ? (
                    <div className="text-right text-[7.8px] opacity-90 space-y-0.5 leading-snug shrink-0">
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

                <div className="px-9 pt-6 pb-4 flex-1">
                  {slice.isFirstPage ? (
                    <>
                      <div className="flex items-start justify-between gap-6 text-[8.6px] text-[#334155] mb-3.5">
                        <div className="space-y-0.5 leading-snug">
                          <div className="text-[7.5px] font-bold uppercase tracking-wider text-[#64748B]">
                            Destinataire
                          </div>
                          <div className="font-bold text-[9.5px] text-[#0B1F33]">
                            {letter.recipient.company || 'Entreprise'}
                          </div>
                          {letter.recipient.recipientName && (
                            <div>À l&apos;attention de {letter.recipient.recipientName}</div>
                          )}
                          {letter.recipient.recipientRole && (
                            <div className="text-[#5B7083]">{letter.recipient.recipientRole}</div>
                          )}
                          {letter.recipient.companyAddress && (
                            <div className="text-[#5B7083]">{letter.recipient.companyAddress}</div>
                          )}
                        </div>

                        <div className="text-right shrink-0 space-y-0.5">
                          <div className="text-[8.6px] font-medium text-[#334155]">{letter.meta.cityDate}</div>
                          {letter.meta.referenceCode && (
                            <div className="text-[7.8px] font-mono text-[#64748B]">
                              Réf. {letter.meta.referenceCode}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 pb-2 mb-4 border-y border-[#E2E8F0] text-[9.5px]">
                        <span className="font-bold" style={{ color: accentTextOnWhite }}>
                          Objet :{' '}
                        </span>
                        <span className="font-bold text-[#0B1F33]">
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
                    fontSizePx={layoutConfig.metrics.fontSizePx}
                    lineHeight={layoutConfig.metrics.lineHeight}
                    paragraphGapPx={layoutConfig.metrics.paragraphGapPx}
                  />
                </div>
              </div>

              <div className="px-9 pb-8 pt-3 flex items-end justify-between">
                <div className="text-[7.5px] text-[#64748B]">
                  {slice.totalPages > 1
                    ? `Page ${slice.pageNumber} / ${slice.totalPages} · Pièce jointe : Curriculum Vitae`
                    : 'Pièce jointe : Curriculum Vitae'}
                </div>
                {slice.showClosingAndSignature && (
                  <LetterSignatureBlock
                    name={letter.content.signatureName || letter.sender.fullName}
                    accent={accentTextOnWhite}
                    cursive={useCursive}
                    align="right"
                  />
                )}
              </div>
            </div>
          </A4PageSheet>
        );
      })}
    </div>
  );
}
