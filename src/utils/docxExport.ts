import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import type { CVDocument, CoverLetterDocument, LetterZoneStyle } from '../types/wemantche';
import { getLetterLayoutConfig } from '../data/letterheads';
import {
  getLetterDocxFont,
  parseRichHtmlToRuns,
  stripHtmlToPlainText,
} from './coverLetterFormatting';

function safeHex(hex: string | undefined, fallback = '0B56A4'): string {
  const clean = (hex || '').trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : fallback;
}

function slugifyFilename(value: string, fallback: string): string {
  const slug = (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || fallback;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mapDocxAlignment(
  align?: LetterZoneStyle['align']
): (typeof AlignmentType)[keyof typeof AlignmentType] {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'justify') return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

function buildZoneTextRuns(
  plainText: string,
  richHtml: string | undefined,
  font: string,
  size: number,
  color: string,
  zoneStyle?: LetterZoneStyle
): TextRun[] {
  if (richHtml && richHtml.trim()) {
    const parsed = parseRichHtmlToRuns(richHtml);
    if (parsed.length > 0) {
      return parsed.map(
        (r) =>
          new TextRun({
            text: r.text,
            font,
            size: zoneStyle?.fontSizePx ? Math.round(zoneStyle.fontSizePx * 2.2) : size,
            color: r.color ? r.color.replace(/^#/, '') : safeHex(zoneStyle?.color, color),
            bold: r.bold || zoneStyle?.bold || false,
            italics: r.italic || zoneStyle?.italic || false,
            strike: r.strikethrough || zoneStyle?.strikethrough || false,
            underline: r.underline || zoneStyle?.underline ? {} : undefined,
          })
      );
    }
  }
  return [
    new TextRun({
      text: plainText,
      font,
      size: zoneStyle?.fontSizePx ? Math.round(zoneStyle.fontSizePx * 2.2) : size,
      color: safeHex(zoneStyle?.color, color),
      bold: zoneStyle?.bold || false,
      italics: zoneStyle?.italic || false,
      strike: zoneStyle?.strikethrough || false,
      underline: zoneStyle?.underline ? {} : undefined,
    }),
  ];
}

/**
 * Exports a Cover Letter as an editable, clean Word (.docx) letterhead document.
 */
export async function exportCoverLetterDocx(letter: CoverLetterDocument): Promise<void> {
  const config = getLetterLayoutConfig(letter.layoutStyle);
  const accentHex = safeHex(letter.accentOverride || config.defaultPrimary, '0B56A4');
  const docxFont = getLetterDocxFont(letter.pagePrefs?.fontFamily);
  const defaultAlign = mapDocxAlignment(letter.pagePrefs?.defaultAlign || 'left');
  const marginTwips =
    letter.pagePrefs?.marginPreset === 'compact'
      ? 780
      : letter.pagePrefs?.marginPreset === 'wide'
        ? 1320
        : 1080;
  const senderName = (letter.sender.fullName || 'Candidat').trim();
  const senderTitle = (letter.sender.title || '').trim();
  const contactLine = [
    letter.sender.phone,
    letter.sender.email,
    letter.sender.location,
    letter.sender.linkedin,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean)
    .join('  ·  ');

  const bodyZones: { key: string; text: string }[] = [
    { key: 'hook', text: letter.content.hook },
    { key: 'valuePitch', text: letter.content.valuePitch },
    { key: 'companyFit', text: letter.content.companyFit },
    ...(letter.content.extraParagraphs || []).map((text, idx) => ({
      key: `extra:${idx}`,
      text,
    })),
  ].filter((z) => stripHtmlToPlainText(z.text || '').trim().length > 0);

  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: senderName.toUpperCase(),
          bold: true,
          size: 32,
          color: accentHex,
          font: docxFont,
        }),
      ],
    }),
  ];

  if (senderTitle) {
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: senderTitle,
            size: 20,
            color: '475569',
            font: docxFont,
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { after: 320 },
      border: {
        bottom: {
          color: accentHex,
          size: 14,
          space: 6,
          style: BorderStyle.SINGLE,
        },
      },
      children: [
        new TextRun({
          text: contactLine || ' ',
          size: 18,
          color: '64748B',
          font: docxFont,
        }),
      ],
    })
  );

  // Date & Recipient
  if (letter.meta.cityDate?.trim()) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { after: 240 },
        children: [
          new TextRun({
            text: letter.meta.cityDate.trim(),
            size: 20,
            color: '334155',
            font: docxFont,
          }),
        ],
      })
    );
  }

  const recipientLines = [
    letter.recipient.company,
    letter.recipient.recipientName,
    letter.recipient.recipientRole,
    letter.recipient.companyAddress,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  recipientLines.forEach((line, idx) => {
    children.push(
      new Paragraph({
        spacing: { after: idx === recipientLines.length - 1 ? 300 : 40 },
        children: [
          new TextRun({
            text: line,
            bold: idx === 0,
            size: 20,
            color: idx === 0 ? '0F172A' : '475569',
            font: docxFont,
          }),
        ],
      })
    );
  });

  if (letter.meta.objectLine?.trim()) {
    children.push(
      new Paragraph({
        spacing: { after: 300 },
        children: [
          new TextRun({
            text: 'Objet : ',
            bold: true,
            size: 21,
            color: accentHex,
            font: docxFont,
          }),
          ...buildZoneTextRuns(
            stripHtmlToPlainText(letter.meta.objectLine),
            letter.richZones?.object,
            docxFont,
            21,
            '0F172A',
            { bold: true, ...(letter.zoneStyles?.object || {}) }
          ),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { after: 220 },
      children: buildZoneTextRuns(
        stripHtmlToPlainText(letter.content.salutation || 'Madame, Monsieur,'),
        letter.richZones?.salutation,
        docxFont,
        21,
        '0F172A',
        letter.zoneStyles?.salutation
      ),
    })
  );

  for (const zone of bodyZones) {
    const zStyle = letter.zoneStyles?.[zone.key];
    children.push(
      new Paragraph({
        alignment: zStyle?.align ? mapDocxAlignment(zStyle.align) : defaultAlign,
        spacing: { after: 40, line: 255 },
        children: buildZoneTextRuns(
          stripHtmlToPlainText(zone.text),
          letter.richZones?.[zone.key],
          docxFont,
          21,
          '1E293B',
          zStyle
        ),
      })
    );
  }

  if (letter.content.closing?.trim()) {
    const cStyle = letter.zoneStyles?.closing;
    children.push(
      new Paragraph({
        alignment: cStyle?.align ? mapDocxAlignment(cStyle.align) : defaultAlign,
        spacing: { after: 640, line: 255 }, // generous blank vertical space for manual signature
        children: buildZoneTextRuns(
          stripHtmlToPlainText(letter.content.closing),
          letter.richZones?.closing,
          docxFont,
          21,
          '1E293B',
          cStyle
        ),
      })
    );
  }

  if (!letter.content.hideSignatureBlock) {
    const closingName = (letter.content.signatureName || senderName).trim();
    if (closingName) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { after: 40 },
          children: [
            new TextRun({
              text: closingName,
              bold: true,
              size: 22,
              color: accentHex,
              font: docxFont,
            }),
          ],
        })
      );
    }

    if (senderTitle) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [
            new TextRun({
              text: senderTitle,
              size: 19,
              color: '64748B',
              font: docxFont,
            }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    creator: 'Wemantche CV Go',
    title: letter.docTitle || `Lettre de motivation - ${senderName}`,
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4
            margin: {
              top: marginTwips,
              right: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${slugifyFilename(letter.docTitle || senderName, 'lettre-motivation')}.docx`);
}

function sectionHeading(title: string, accentHex: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 100 },
    border: {
      bottom: {
        color: accentHex,
        size: 8,
        space: 3,
        style: BorderStyle.SINGLE,
      },
    },
    children: [
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        size: 21,
        color: accentHex,
        font: 'Calibri',
      }),
    ],
  });
}

/**
 * Exports a CVDocument as a clean, ATS-compatible single-column editable Word (.docx) file.
 */
export async function exportCvDocx(cv: CVDocument): Promise<void> {
  const accentHex = safeHex(cv.accentOverride, '0B56A4');
  const fullName = (cv.personal.fullName || 'Candidat').trim();
  const title = (cv.personal.title || '').trim();
  const contactParts = [
    cv.personal.phone,
    cv.personal.email,
    cv.personal.location,
    cv.personal.linkedin,
    cv.personal.website,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: fullName,
          bold: true,
          size: 36,
          color: '050A38',
          font: 'Calibri',
        }),
      ],
    }),
  ];

  if (title) {
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: title,
            bold: true,
            size: 23,
            color: accentHex,
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  if (contactParts.length > 0) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        border: {
          bottom: {
            color: 'CBD5E1',
            size: 8,
            space: 6,
            style: BorderStyle.SINGLE,
          },
        },
        children: [
          new TextRun({
            text: contactParts.join('  ·  '),
            size: 18,
            color: '475569',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  if (cv.personal.summary?.trim()) {
    children.push(sectionHeading('Profil', accentHex));
    children.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 120, line: 260 },
        children: [
          new TextRun({
            text: cv.personal.summary.trim(),
            size: 20,
            color: '1E293B',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  if (cv.experiences.length > 0) {
    children.push(sectionHeading('Expériences professionnelles', accentHex));
    for (const exp of cv.experiences) {
      const header = [exp.role, exp.company].filter(Boolean).join(' — ');
      const meta = [exp.period, exp.location].filter(Boolean).join(' · ');
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 30 },
          children: [
            new TextRun({
              text: header || 'Expérience',
              bold: true,
              size: 21,
              color: '0F172A',
              font: 'Calibri',
            }),
            ...(meta
              ? [
                  new TextRun({
                    text: `   (${meta})`,
                    size: 18,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ]
              : []),
          ],
        })
      );

      const lines = (exp.description || '')
        .split(/\r?\n+/)
        .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
        .filter(Boolean);
      for (const b of lines) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40, line: 250 },
            children: [
              new TextRun({
                text: b,
                size: 19,
                color: '334155',
                font: 'Calibri',
              }),
            ],
          })
        );
      }
    }
  }

  if (cv.education.length > 0) {
    children.push(sectionHeading('Formation', accentHex));
    for (const ed of cv.education) {
      const header = [ed.degree, ed.school].filter(Boolean).join(' — ');
      const meta = (ed.year || '').trim();
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 40 },
          children: [
            new TextRun({
              text: header || 'Formation',
              bold: true,
              size: 20,
              color: '0F172A',
              font: 'Calibri',
            }),
            ...(meta
              ? [
                  new TextRun({
                    text: `   (${meta})`,
                    size: 18,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ]
              : []),
          ],
        })
      );
      if (ed.details?.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: ed.details.trim(),
                size: 19,
                color: '334155',
                font: 'Calibri',
              }),
            ],
          })
        );
      }
    }
  }

  if (cv.skills.length > 0) {
    children.push(sectionHeading('Compétences', accentHex));
    children.push(
      new Paragraph({
        spacing: { after: 80, line: 260 },
        children: [
          new TextRun({
            text: cv.skills.map((s) => s.name).filter(Boolean).join('  ·  '),
            size: 19,
            color: '1E293B',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  if (cv.languages.length > 0) {
    children.push(sectionHeading('Langues', accentHex));
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: cv.languages
              .map((l) => [l.name, l.level].filter(Boolean).join(' : '))
              .filter(Boolean)
              .join('  ·  '),
            size: 19,
            color: '1E293B',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  if (cv.projects.length > 0) {
    children.push(sectionHeading('Projets', accentHex));
    for (const pr of cv.projects) {
      const prMeta = [pr.role, pr.period].filter(Boolean).join(' · ');
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 30 },
          children: [
            new TextRun({
              text: pr.title || 'Projet',
              bold: true,
              size: 20,
              color: '0F172A',
              font: 'Calibri',
            }),
            ...(prMeta
              ? [
                  new TextRun({
                    text: `  (${prMeta})`,
                    size: 18,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ]
              : []),
          ],
        })
      );
      if (pr.description?.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: pr.description.trim(),
                size: 19,
                color: '334155',
                font: 'Calibri',
              }),
            ],
          })
        );
      }
    }
  }

  if (cv.certifications.length > 0) {
    children.push(sectionHeading('Certifications', accentHex));
    for (const cert of cv.certifications) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 30 },
          children: [
            new TextRun({
              text: [cert.title, cert.issuer, cert.year].filter(Boolean).join(' — '),
              size: 19,
              color: '334155',
              font: 'Calibri',
            }),
          ],
        })
      );
    }
  }

  if (cv.interests.length > 0) {
    children.push(sectionHeading('Centres d’intérêt', accentHex));
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: cv.interests.map((i) => i.trim()).filter(Boolean).join('  ·  '),
            size: 19,
            color: '334155',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  const doc = new Document({
    creator: 'Wemantche CV Go',
    title: cv.docTitle || `CV - ${fullName}`,
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4
            margin: { top: 960, right: 960, bottom: 960, left: 960 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${slugifyFilename(cv.docTitle || fullName, 'cv-wemantche')}.docx`);
}
