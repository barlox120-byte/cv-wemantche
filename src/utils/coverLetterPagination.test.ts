import test from 'node:test';
import assert from 'node:assert/strict';
import {
  expandLetterParagraphs,
  paginateCoverLetter,
} from './coverLetterPagination.ts';
import { LETTER_LAYOUT_CONFIGS, resolveLetterLayoutId } from '../data/letterheads.ts';
import type { CoverLetterDocument } from '../types/wemantche.ts';

function makeLetter(overrides: Partial<CoverLetterDocument> = {}): CoverLetterDocument {
  return {
    id: 'lm-pag-1',
    docTitle: 'Lettre test pagination',
    linkedCvId: 'cv-1',
    templateId: 'mathew-gold',
    layoutStyle: 'mathew-gold',
    tone: 'moderne',
    updatedAt: '2026-12-19T00:00:00.000Z',
    sender: {
      fullName: 'Amina Diallo',
      title: 'Directrice Technique Full-Stack',
      email: 'amina@exemple.bj',
      phone: '+229 97 00 11 22',
      location: 'Cotonou, Bénin',
      linkedin: 'linkedin.com/in/aminadiallo',
    },
    recipient: {
      company: 'AfriTech Solutions',
      recipientName: 'M. Kossi',
      recipientRole: 'Direction Générale',
      companyAddress: 'Boulevard de la Marina, Cotonou',
    },
    meta: {
      cityDate: 'Cotonou, le 19 décembre 2026',
      objectLine: 'Candidature au poste de Directrice Technique',
      referenceCode: 'REF-2026-01',
    },
    content: {
      salutation: 'Madame, Monsieur,',
      hook: 'Actuellement Directrice Technique, je vous soumets ma candidature avec enthousiasme pour accompagner votre croissance produit et structurelle.',
      valuePitch:
        'Au cours des huit dernières années, j’ai piloté la refonte complète de plateformes critiques accueillant plus de 250 000 utilisateurs mensuels, en garantissant la disponibilité et la sécurité des données.',
      companyFit:
        'Rejoindre AfriTech Solutions représente une opportunité forte d’aligner mon expertise technique et mon leadership humain avec vos projets d’envergure régionale.',
      closing:
        'Dans l’attente de notre prochain échange, je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.',
      signatureName: 'Amina Diallo',
      showCursiveSignature: true,
    },
    ...overrides,
  };
}

const LONG_PARA =
  'Au cours de mes différentes missions de direction technique et d’accompagnement stratégique, j’ai structuré des équipes pluridisciplinaires autour de pratiques d’ingénierie exigeantes, de revues d’architecture régulières et d’indicateurs de performance clairs. Cette méthode a permis de réduire les incidents de production de manière durable tout en accélérant les cycles de livraison auprès des métiers. J’ai également contribué à la définition de la feuille de route technologique pluriannuelle et au recrutement de talents seniors capables d’élever le niveau collectif.';

test('expandLetterParagraphs splits double newlines cleanly', () => {
  const result = expandLetterParagraphs([
    'Premier bloc.\n\nDeuxième bloc.\r\n\r\nTroisième bloc.',
    '   ',
    undefined,
    'Ligne 1\nLigne 2',
  ]);
  assert.deepEqual(result, [
    'Premier bloc.',
    'Deuxième bloc.',
    'Troisième bloc.',
    'Ligne 1\nLigne 2',
  ]);
});

test('short standard letter fits cleanly on 1 A4 page across all 20 CV-matched layouts', () => {
  assert.equal(LETTER_LAYOUT_CONFIGS.length, 20);
  for (const layout of LETTER_LAYOUT_CONFIGS) {
    const letter = makeLetter({ layoutStyle: layout.id });
    const pages = paginateCoverLetter(letter);
    assert.equal(pages.length, 1, `Expected 1 page for layout ${layout.id}, got ${pages.length}`);
    assert.equal(pages[0].isFirstPage, true);
    assert.equal(pages[0].isLastPage, true);
    assert.equal(pages[0].showSalutation, true);
    assert.equal(pages[0].showClosingAndSignature, true);
  }
});

test('long multi-paragraph letter paginates cleanly across 2+ pages without losing any words', () => {
  const extraParagraphs = Array.from({ length: 6 }, (_, i) => `Paragraphe ${i + 1}. ${LONG_PARA}`);
  const letter = makeLetter({
    layoutStyle: 'baxter-cyan',
    content: {
      ...makeLetter().content,
      extraParagraphs,
    },
  });

  const pages = paginateCoverLetter(letter);
  assert.ok(pages.length >= 2, `Expected >= 2 pages, got ${pages.length}`);
  assert.equal(pages[0].showSalutation, true);
  assert.equal(pages[0].showClosingAndSignature, false);
  assert.equal(pages[pages.length - 1].showClosingAndSignature, true);
  assert.equal(pages[pages.length - 1].isLastPage, true);
  assert.ok(pages[pages.length - 1].paragraphs.length >= 1, 'Final page should carry text alongside signature');

  // Verify no content is lost
  const allRenderedText = pages.flatMap((p) => p.paragraphs).join(' ');
  for (let i = 1; i <= 6; i++) {
    assert.match(allRenderedText, new RegExp(`Paragraphe ${i}\\.`));
  }
});

test('very long letter spans 3+ pages and every page stays valid', () => {
  const extraParagraphs = Array.from({ length: 12 }, (_, i) => `Section ${i + 1}. ${LONG_PARA}`);
  const letter = makeLetter({
    layoutStyle: 'sam-monochrome',
    content: {
      ...makeLetter().content,
      extraParagraphs,
    },
  });

  const pages = paginateCoverLetter(letter);
  assert.ok(pages.length >= 3, `Expected >= 3 pages, got ${pages.length}`);
  pages.forEach((p, idx) => {
    assert.equal(p.pageNumber, idx + 1);
    assert.equal(p.totalPages, pages.length);
    assert.equal(p.isFirstPage, idx === 0);
    assert.equal(p.isLastPage, idx === pages.length - 1);
    assert.equal(p.showClosingAndSignature, idx === pages.length - 1);
  });
});

test('single massive paragraph splits cleanly across pages instead of overflowing', () => {
  const hugeParagraph = Array.from({ length: 30 }, (_, i) => `Phrase numéro ${i + 1} qui décrit un accomplissement opérationnel majeur et mesurable au sein d’une équipe internationale exigeante.`).join(' ');
  const letter = makeLetter({
    layoutStyle: 'jon-waves',
    content: {
      salutation: 'Madame, Monsieur,',
      hook: hugeParagraph,
      valuePitch: '',
      companyFit: '',
      closing: 'Veuillez agréer mes salutations distinguées.',
      signatureName: 'Amina Diallo',
    },
  });

  const pages = paginateCoverLetter(letter);
  assert.ok(pages.length >= 2, `Expected massive paragraph to split across 2+ pages, got ${pages.length}`);
  const joined = pages.flatMap((p) => p.paragraphs).join(' ');
  assert.match(joined, /Phrase numéro 1\b/);
  assert.match(joined, /Phrase numéro 30\b/);
});

test('resolveLetterLayoutId maps legacy saved layout IDs to fallback CV template', () => {
  assert.equal(resolveLetterLayoutId('assorti-cv', 'cobalt-studio'), 'cobalt-studio');
  assert.equal(resolveLetterLayoutId('crimson-chevron', 'sarah-bordeaux'), 'sarah-bordeaux');
  assert.equal(resolveLetterLayoutId('unknown-legacy', null), 'mathew-gold');
  assert.equal(resolveLetterLayoutId('jonathan-navy', 'mathew-gold'), 'jonathan-navy');
});
