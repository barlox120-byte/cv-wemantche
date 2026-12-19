import React from 'react';
import { CoverLetterDocument } from '../../types/wemantche';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { A4PageSheet, getFontFamily } from './cvShared';

interface CoverLetterRendererProps {
  letter: CoverLetterDocument;
  className?: string;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.5;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function CoverLetterRenderer({
  letter,
  className = '',
}: CoverLetterRendererProps) {
  const template =
    CV_TEMPLATES.find((t) => t.id === letter.templateId) || DEFAULT_CV_TEMPLATE;
  const accent = letter.accentOverride || template.vars.accent || '#0057B8';
  const sideBg =
    template.vars.side && template.vars.side !== '#FFFFFF' && template.vars.side !== '#ffffff'
      ? template.vars.side
      : '#0F172A';
  const isLightSide = relativeLuminance(sideBg) > 0.45;
  const sideFg = isLightSide ? '#0B1F33' : template.vars.sideFg || '#FFFFFF';
  const sideBorderColor = isLightSide
    ? 'rgba(11, 31, 51, 0.14)'
    : 'rgba(255, 255, 255, 0.18)';
  const sideAccentText =
    contrastRatio(accent, sideBg) >= 3.2
      ? accent
      : isLightSide
        ? '#0B1F33'
        : '#FFFFFF';
  const accentTextOnWhite =
    contrastRatio(accent, '#FFFFFF') >= 3.5 ? accent : '#0B1F33';
  const fontFamily = getFontFamily(template.vars.font);

  const paragraphs = [
    letter.content.hook,
    letter.content.valuePitch,
    letter.content.companyFit,
  ]
    .map((p) => p.trim())
    .filter(Boolean);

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

  if (letter.layoutStyle === 'editorial-bicolonne') {
    return (
      <A4PageSheet
        pageNumber={1}
        totalPages={1}
        isLastSheet={true}
        density={0}
        className={className}
        backgroundColor="#FFFFFF"
      >
        <div
          className="w-full h-full flex"
          style={{ fontFamily, color: '#0B1F33' }}
        >
          {/* Left Coordinate Column */}
          <aside
            className="w-[144px] shrink-0 px-4 py-7 flex flex-col justify-between"
            style={{ backgroundColor: sideBg, color: sideFg }}
          >
            <div className="space-y-5">
              <div>
                <div
                  className="w-7 h-1 rounded-full mb-2.5"
                  style={{ backgroundColor: accent }}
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

              <div
                className="space-y-1.5 pt-3 border-t"
                style={{ borderColor: sideBorderColor }}
              >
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
                <div
                  className="space-y-1.5 pt-3 border-t"
                  style={{ borderColor: sideBorderColor }}
                >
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
            </div>

            <div
              className="text-[7.5px] opacity-70 pt-4 border-t leading-snug"
              style={{ borderColor: sideBorderColor }}
            >
              <div>{letter.meta.cityDate}</div>
              {letter.meta.referenceCode && (
                <div className="mt-1">Réf. {letter.meta.referenceCode}</div>
              )}
            </div>
          </aside>

          {/* Right Main Body */}
          <main className="flex-1 px-7 py-8 flex flex-col justify-between bg-white">
            <div className="space-y-4">
              <div className="pb-3 border-b border-[#E2E8F0]">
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

              <div className="space-y-3.5 text-[9.6px] leading-[1.62] text-[#1E293B] pt-1">
                <p className="font-semibold text-[#0B1F33]">
                  {letter.content.salutation || 'Madame, Monsieur,'}
                </p>

                {paragraphs.map((p, idx) => (
                  <p key={idx} className="text-justify whitespace-pre-line">
                    {p}
                  </p>
                ))}

                {letter.content.closing && (
                  <p className="text-justify whitespace-pre-line pt-1">
                    {letter.content.closing}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <div className="text-right space-y-0.5">
                <div className="text-[10.5px] font-bold text-[#0B1F33]">
                  {letter.content.signatureName || letter.sender.fullName}
                </div>
                {letter.sender.title && (
                  <div className="text-[8px] text-[#5B7083]">
                    {letter.sender.title}
                  </div>
                )}
              </div>
            </div>
          </main>
        </div>
      </A4PageSheet>
    );
  }

  if (letter.layoutStyle === 'classique-francais') {
    return (
      <A4PageSheet
        pageNumber={1}
        totalPages={1}
        isLastSheet={true}
        density={0}
        className={className}
        backgroundColor="#FFFFFF"
      >
        <div
          className="w-full h-full px-10 py-9 flex flex-col justify-between bg-white"
          style={{
            fontFamily: '"Lora", Georgia, serif',
            color: '#0F172A',
          }}
        >
          <div className="space-y-5">
            {/* Top Sender (Left) + Recipient (Right below) */}
            <div className="flex justify-between items-start gap-6">
              <div className="space-y-0.5 text-[8.8px] leading-snug max-w-[205px]">
                <div className="text-[11.5px] font-bold text-[#0B1F33]">
                  {letter.sender.fullName || 'Nom Prénom'}
                </div>
                {letter.sender.title && (
                  <div className="text-[8.5px] text-[#475569] italic">
                    {letter.sender.title}
                  </div>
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

            {/* City & Date right aligned */}
            <div className="text-right text-[8.8px] text-[#334155] pt-1">
              {letter.meta.cityDate}
            </div>

            {/* Object Line */}
            <div className="pt-1 pb-2 border-b border-[#CBD5E1] text-[9.5px]">
              <span className="font-bold text-[#0B1F33]">Objet : </span>
              <span className="font-semibold" style={{ color: accentTextOnWhite }}>
                {letter.meta.objectLine || 'Candidature'}
              </span>
              {letter.meta.referenceCode && (
                <span className="text-[8.5px] text-[#64748B]">
                  {' '}
                  · Réf. {letter.meta.referenceCode}
                </span>
              )}
            </div>

            {/* Letter Prose */}
            <div className="space-y-3.5 text-[9.6px] leading-[1.64] text-[#1E293B]">
              <p>{letter.content.salutation || 'Madame, Monsieur,'}</p>

              {paragraphs.map((p, idx) => (
                <p key={idx} className="text-justify whitespace-pre-line indent-5">
                  {p}
                </p>
              ))}

              {letter.content.closing && (
                <p className="text-justify whitespace-pre-line indent-5">
                  {letter.content.closing}
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 pr-6 flex justify-end">
            <div className="text-left min-w-[140px]">
              <div className="text-[10px] font-bold text-[#0B1F33]">
                {letter.content.signatureName || letter.sender.fullName}
              </div>
            </div>
          </div>
        </div>
      </A4PageSheet>
    );
  }

  if (letter.layoutStyle === 'executif-epure') {
    return (
      <A4PageSheet
        pageNumber={1}
        totalPages={1}
        isLastSheet={true}
        density={0}
        className={className}
        backgroundColor="#FFFFFF"
      >
        <div
          className="w-full h-full px-9 py-8 flex flex-col justify-between bg-white"
          style={{ fontFamily, color: '#0B1F33' }}
        >
          <div className="space-y-5">
            {/* Clean Executive Top Rule Header */}
            <header className="pb-3.5 border-b-2" style={{ borderColor: accent }}>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-[18px] font-extrabold tracking-tight text-[#0B1F33] leading-none">
                    {letter.sender.fullName || 'Nom Prénom'}
                  </h2>
                  {letter.sender.title && (
                    <div
                      className="text-[9.5px] font-semibold mt-1.5"
                      style={{ color: accentTextOnWhite }}
                    >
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

            {/* Recipient + Date Row */}
            <div className="flex items-start justify-between gap-6 text-[8.6px] text-[#334155]">
              <div className="space-y-0.5 leading-snug">
                <div className="font-bold text-[#0B1F33]">
                  {letter.recipient.company || 'Entreprise'}
                </div>
                {letter.recipient.recipientName && (
                  <div>{letter.recipient.recipientName}</div>
                )}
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
                  <div className="font-mono text-[7.8px] mt-0.5">
                    Réf. {letter.meta.referenceCode}
                  </div>
                )}
              </div>
            </div>

            {/* Object Line */}
            <div className="px-3.5 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[9.5px]">
              <span className="font-bold text-[#0B1F33]">Objet : </span>
              <span className="font-semibold text-[#0B1F33]">
                {letter.meta.objectLine || 'Candidature'}
              </span>
            </div>

            {/* Prose */}
            <div className="space-y-3.5 text-[9.5px] leading-[1.64] text-[#1E293B]">
              <p className="font-semibold text-[#0B1F33]">
                {letter.content.salutation || 'Madame, Monsieur,'}
              </p>
              {paragraphs.map((p, idx) => (
                <p key={idx} className="text-justify whitespace-pre-line">
                  {p}
                </p>
              ))}
              {letter.content.closing && (
                <p className="text-justify whitespace-pre-line pt-1">
                  {letter.content.closing}
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 flex items-center justify-between border-t border-[#E2E8F0]">
            <span className="text-[7.8px] text-[#64748B]">
              Dossier de candidature · {letter.sender.fullName}
            </span>
            <span className="text-[10.5px] font-bold text-[#0B1F33]">
              {letter.content.signatureName || letter.sender.fullName}
            </span>
          </div>
        </div>
      </A4PageSheet>
    );
  }

  // Default: 'assorti-cv' — matches the linked CV template's accent, palette and font
  return (
    <A4PageSheet
      pageNumber={1}
      totalPages={1}
      isLastSheet={true}
      density={0}
      className={className}
      backgroundColor="#FFFFFF"
    >
      <div
        className="w-full h-full flex flex-col justify-between bg-white"
        style={{ fontFamily, color: '#0B1F33' }}
      >
        <div>
          {/* Matching CV Header Band */}
          <header
            className="px-9 py-6 flex items-center justify-between gap-4"
            style={{ backgroundColor: sideBg, color: sideFg }}
          >
            <div className="min-w-0">
              <div className="text-[17px] font-extrabold tracking-tight leading-tight truncate">
                {letter.sender.fullName || 'Nom Prénom'}
              </div>
              {letter.sender.title && (
                <div
                  className="text-[9.5px] font-semibold mt-1 truncate"
                  style={{ color: sideAccentText }}
                >
                  {letter.sender.title}
                </div>
              )}
            </div>

            <div className="text-right text-[7.8px] opacity-90 space-y-0.5 leading-snug shrink-0">
              {contactItems.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          </header>

          {/* Subtle Accent Strip */}
          <div className="h-[3px] w-full" style={{ backgroundColor: accent }} />

          {/* Main Letter Content */}
          <div className="px-9 pt-6 pb-4 space-y-4">
            {/* Recipient & Date */}
            <div className="flex items-start justify-between gap-6 text-[8.6px] text-[#334155]">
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
                <div className="text-[8.6px] font-medium text-[#334155]">
                  {letter.meta.cityDate}
                </div>
                {letter.meta.referenceCode && (
                  <div className="text-[7.8px] font-mono text-[#64748B]">
                    Réf. {letter.meta.referenceCode}
                  </div>
                )}
              </div>
            </div>

            {/* Object Line */}
            <div className="pt-2 pb-2 border-y border-[#E2E8F0] text-[9.5px]">
              <span className="font-bold" style={{ color: accentTextOnWhite }}>
                Objet :{' '}
              </span>
              <span className="font-bold text-[#0B1F33]">
                {letter.meta.objectLine || 'Candidature'}
              </span>
            </div>

            {/* Body Paragraphs */}
            <div className="space-y-3.5 text-[9.6px] leading-[1.63] text-[#1E293B] pt-1">
              <p className="font-semibold text-[#0B1F33]">
                {letter.content.salutation || 'Madame, Monsieur,'}
              </p>
              {paragraphs.map((p, idx) => (
                <p key={idx} className="text-justify whitespace-pre-line">
                  {p}
                </p>
              ))}
              {letter.content.closing && (
                <p className="text-justify whitespace-pre-line pt-1">
                  {letter.content.closing}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Footer Signature */}
        <div className="px-9 pb-8 pt-3 flex items-end justify-between">
          <div className="text-[7.5px] text-[#64748B]">
            Pièce jointe : Curriculum Vitae
          </div>
          <div className="text-right space-y-0.5">
            <div className="text-[10.5px] font-extrabold text-[#0B1F33]">
              {letter.content.signatureName || letter.sender.fullName}
            </div>
            <div
              className="h-[2px] w-16 ml-auto rounded-full"
              style={{ backgroundColor: accent }}
            />
          </div>
        </div>
      </div>
    </A4PageSheet>
  );
}
