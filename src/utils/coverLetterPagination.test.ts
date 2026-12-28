import test from 'node:test';
import assert from 'node:assert/strict';
import {
  expandLetterParagraphs,
  paginateCoverLetter,
} from './coverLetterPagination.ts';
import { LETTER_LAYOUT_CONFIGS } from '../data/letterheads.ts';
import type { CoverLetterDocument } from '../types/wemantche.ts';

function makeLetter(overrides: Partial<CoverLetterDocument> = {}): CoverLetterDocument {
  return {
    id: 'lm-pag-1',
    docTitle: 'Lettre test pagination',
    linkedCvId: 'cv-1',
    templateId: 'mathew-gold',
    layoutStyle: 'crimson-chevron',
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

test('short standard letter fits cleanly on 1 A4 page across all 12 layouts', () => {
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
    layoutStyle: 'cyan-ribbon',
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
    layoutStyle: 'emerald-origami',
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
    layoutStyle: 'charcoal-crimson',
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

test('realistic 280-word French cover letter fits cleanly on 1 A4 page across all 12 layouts', () => {
  const p1 =
    'Titulaire d’un Master en Marketing Digital et fort de six années d’expérience dans la conception et le déploiement de campagnes multicanales en Afrique de l’Ouest, je vous adresse avec enthousiasme ma candidature pour le poste de Responsable Marketing Digital au sein de votre entreprise.';
  const p2 =
    'Au cours de mes expériences précédentes, j’ai piloté la stratégie d’acquisition et de fidélisation digitale pour des marques en forte croissance. J’ai notamment doublé le trafic organique en douze mois grâce à une refonte complète du référencement naturel et structuré une équipe de quatre spécialistes autour d’indicateurs de performance clairs, permettant de réduire le coût d’acquisition client de trente-cinq pour cent.';
  const p3 =
    'Rejoindre AfriTech Solutions représente pour moi une formidable opportunité de mettre mon expertise stratégique et mon sens de l’analyse au service de vos ambitions régionales. Je partage pleinement votre vision centrée sur l’innovation accessible et la qualité de l’expérience utilisateur, des valeurs que j’ai toujours défendues dans mes projets précédents.';
  const pExtra =
    'En parallèle, j’ai conduit l’intégration d’outils d’automatisation marketing et de tableaux de bord décisionnels qui ont fiabilisé le suivi du tunnel de conversion de bout en bout. Cette gouvernance orientée données a facilité l’arbitrage des budgets trimestriels et renforcé la collaboration entre les pôles acquisition, contenu, service client et direction générale, tout en assurant la montée en compétence continue de chaque collaborateur.';
  const p4 =
    'Rigoureux, créatif et habitué à collaborer étroitement avec les équipes produit et commerciales, je saurai rapidement m’intégrer à votre organisation et contribuer de façon mesurable au développement de votre notoriété et de votre chiffre d’affaires.';
  const closing =
    'Dans l’attente d’un échange qui me permettra de vous exposer plus en détail mes réalisations et ma motivation, je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.';

  for (const layout of LETTER_LAYOUT_CONFIGS) {
    const letter = makeLetter({
      layoutStyle: layout.id,
      content: {
        salutation: 'Madame, Monsieur,',
        hook: p1,
        valuePitch: p2,
        companyFit: p3,
        extraParagraphs: [pExtra, p4],
        closing,
        signatureName: 'Amina Diallo',
        showCursiveSignature: true,
      },
    });
    const pages = paginateCoverLetter(letter);
    assert.equal(pages.length, 1, `Expected 1 page for 280w letter on ${layout.id}, got ${pages.length}`);
    assert.ok(pages[0].fontSizePx >= 8.2 && pages[0].fontSizePx <= 9.5);
    assert.ok(pages[0].lineHeight >= 1.34 && pages[0].lineHeight <= 1.65);
    assert.ok(pages[0].signatureMarginTopPx >= 18 && pages[0].signatureMarginTopPx <= 24);
  }
});

test('structural letter gaps stay generously wider than prose paragraph gaps across all 12 layouts', () => {
  for (const layout of LETTER_LAYOUT_CONFIGS) {
    const letter = makeLetter({ layoutStyle: layout.id });
    const pages = paginateCoverLetter(letter);
    assert.equal(pages.length, 1);
    assert.ok(
      pages[0].paragraphGapPx <= 2.5,
      `Expected compact body paragraph gap on ${layout.id}, got ${pages[0].paragraphGapPx}`
    );
    assert.ok(
      pages[0].salutationGapPx >= pages[0].paragraphGapPx * 4,
      `Expected clear salutation gap on ${layout.id}: salutation=${pages[0].salutationGapPx}, body=${pages[0].paragraphGapPx}`
    );
    assert.ok(
      pages[0].signatureMarginTopPx >= pages[0].salutationGapPx * 1.5,
      `Expected generous signature spacing on ${layout.id}: sig=${pages[0].signatureMarginTopPx}, salutation=${pages[0].salutationGapPx}`
    );
  }
});

test('multi-page letter fills page 1 without leaving a large empty gap', () => {
  const extraParagraphs = Array.from({ length: 4 }, (_, i) => `Volet ${i + 1}. ${LONG_PARA}`);
  for (const layout of LETTER_LAYOUT_CONFIGS) {
    const letter = makeLetter({
      layoutStyle: layout.id,
      content: {
        ...makeLetter().content,
        extraParagraphs,
      },
    });
    const pages = paginateCoverLetter(letter);
    assert.ok(pages.length >= 2, `Expected >= 2 pages on ${layout.id}`);
    assert.ok(pages[0].paragraphs.length >= 4, `Expected page 1 to stay well filled on ${layout.id}`);
    assert.equal(pages[pages.length - 1].showClosingAndSignature, true);
  }
});
