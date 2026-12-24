import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import type { CVDocument, CoverLetterDocument } from '../types/wemantche';
import { getLetterLayoutConfig } from '../data/letterheads';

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

/**
 * Exports a Cover Letter as an editable, clean Word (.docx) letterhead document.
 */
export async function exportCoverLetterDocx(letter: CoverLetterDocument): Promise<void> {
  const config = getLetterLayoutConfig(letter.layoutStyle, letter.templateId);
  const accentHex = safeHex(letter.accentOverride || config.defaultPrimary, '0B56A4');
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

  const bodyParagraphs = [
    letter.content.hook,
    letter.content.valuePitch,
    letter.content.companyFit,
    ...(letter.content.extraParagraphs || []),
  ]
    .flatMap((block) => (block || '').split(/\r?\n\r?\n+/))
    .map((p) => p.trim())
    .filter(Boolean);

  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: senderName.toUpperCase(),
          bold: true,
          size: 32,
          color: accentHex,
          font: 'Calibri',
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
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { after: 260 },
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
          font: 'Calibri',
        }),
      ],
    })
  );

  // Date & Recipient
  if (letter.meta.cityDate?.trim()) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { after: 180 },
        children: [
          new TextRun({
            text: letter.meta.cityDate.trim(),
            size: 20,
            color: '334155',
            font: 'Calibri',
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
        spacing: { after: idx === recipientLines.length - 1 ? 220 : 40 },
        children: [
          new TextRun({
            text: line,
            bold: idx === 0,
            size: 20,
            color: idx === 0 ? '0F172A' : '475569',
            font: 'Calibri',
          }),
        ],
      })
    );
  });

  if (letter.meta.objectLine?.trim()) {
    children.push(
      new Paragraph({
        spacing: { after: 240 },
        children: [
          new TextRun({
            text: 'Objet : ',
            bold: true,
            size: 21,
            color: accentHex,
            font: 'Calibri',
          }),
          new TextRun({
            text: letter.meta.objectLine.trim(),
            bold: true,
            size: 21,
            color: '0F172A',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: (letter.content.salutation || 'Madame, Monsieur,').trim(),
          bold: true,
          size: 21,
          color: '0F172A',
          font: 'Calibri',
        }),
      ],
    })
  );

  for (const para of bodyParagraphs) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 180, line: 280 },
        children: [
          new TextRun({
            text: para,
            size: 21,
            color: '1E293B',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  if (letter.content.closing?.trim()) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 320, line: 280 },
        children: [
          new TextRun({
            text: letter.content.closing.trim(),
            size: 21,
            color: '1E293B',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: (letter.content.signatureName || senderName).trim(),
          bold: true,
          size: 22,
          color: accentHex,
          font: 'Calibri',
        }),
      ],
    })
  );

  if (senderTitle) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: senderTitle,
            size: 19,
            color: '64748B',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  const doc = new Document({
    creator: 'Wemantche CV Go',
    title: letter.docTitle || `Lettre de motivation - ${senderName}`,
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4
            margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 },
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
