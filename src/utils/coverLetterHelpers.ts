import type {
  CVDocument,
  CoverLetterDocument,
  CoverLetterPresetId,
  CoverLetterTone,
} from '../types/wemantche.ts';

const FRENCH_MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

export const COVER_LETTER_PRESETS: {
  id: CoverLetterPresetId;
  label: string;
  desc: string;
  tone: CoverLetterTone;
}[] = [
  {
    id: 'candidature-ciblee',
    label: 'Réponse à une offre',
    desc: 'Structure directe orientée résultats et adéquation poste.',
    tone: 'moderne',
  },
  {
    id: 'candidature-spontanee',
    label: 'Candidature spontanée',
    desc: 'Proposition de valeur proactive auprès d’une entreprise ciblée.',
    tone: 'percutant',
  },
  {
    id: 'stage-premier-emploi',
    label: 'Stage / Premier poste',
    desc: 'Met en avant la formation, les projets et la motivation.',
    tone: 'academique',
  },
  {
    id: 'evolution-impact',
    label: 'Poste senior / Management',
    desc: 'Met l’accent sur le leadership, l’impact mesurable et la vision.',
    tone: 'formel',
  },
];

export function formatLetterCityDate(location?: string, date: Date = new Date()): string {
  const day = date.getDate();
  const month = FRENCH_MONTHS[date.getMonth()] || 'janvier';
  const year = date.getFullYear();
  const datePart = `${day === 1 ? '1er' : day} ${month} ${year}`;

  const rawCity = (location || '')
    .split(/[\/,–\-]+/)
    .map((p) => p.trim())
    .filter(Boolean)[0];

  if (rawCity) {
    return `${rawCity}, le ${datePart}`;
  }
  return `Le ${datePart}`;
}

function getCvContextSnippets(cv?: CVDocument) {
  const fullName = cv?.personal.fullName?.trim() || 'Candidat';
  const title = cv?.personal.title?.trim() || 'Professionnel qualifié';
  const topExp = cv?.experiences[0];
  const topEdu = cv?.education[0];
  const topSkills = (cv?.skills || [])
    .slice(0, 4)
    .map((s) => s.name.trim())
    .filter(Boolean);
  const skillsLine =
    topSkills.length > 0
      ? topSkills.join(', ')
      : 'gestion de projet, rigueur méthodologique et travail collaboratif';

  const expPhrase = topExp
    ? `Au cours de mon expérience en tant que ${topExp.role} chez ${topExp.company}${
        topExp.period ? ` (${topExp.period})` : ''
      }, j’ai piloté des livrables exigeants en mobilisant ${skillsLine}.`
    : `Mon parcours m’a permis de développer une solide maîtrise en ${skillsLine}.`;

  const eduPhrase = topEdu
    ? `Titulaire d’un ${topEdu.degree} (${topEdu.school}), je souhaite mettre mes compétences et mon engagement au service de vos objectifs.`
    : `Je souhaite mettre mes compétences techniques et mon sens de l’initiative au service de vos objectifs.`;

  return {
    fullName,
    title,
    topExp,
    topEdu,
    skillsLine,
    expPhrase,
    eduPhrase,
  };
}

export function buildDefaultCoverLetter(
  cv?: CVDocument,
  overrides: {
    id?: string;
    docTitle?: string;
    company?: string;
    role?: string;
    location?: string;
    now?: Date;
  } = {}
): CoverLetterDocument {
  const { fullName, title, expPhrase, skillsLine } = getCvContextSnippets(cv);
  const targetCompany = overrides.company?.trim() || 'Votre Entreprise';
  const targetRole = overrides.role?.trim() || title;
  const senderLocation = cv?.personal.location?.trim() || '';
  const now = overrides.now ?? new Date();

  const matchedTemplateId = cv?.templateId || 'mathew-gold';

  return {
    id: overrides.id || `lm_${Date.now().toString(36)}`,
    docTitle:
      overrides.docTitle?.trim() ||
      (overrides.company?.trim()
        ? `Lettre — ${overrides.company.trim()}`
        : `Lettre — ${targetRole}`),
    linkedCvId: cv?.id || '',
    templateId: matchedTemplateId,
    accentOverride: cv?.accentOverride,
    layoutStyle: matchedTemplateId as CoverLetterDocument['layoutStyle'],
    tone: 'moderne',
    updatedAt: now.toISOString(),
    sender: {
      fullName,
      title,
      email: cv?.personal.email?.trim() || '',
      phone: cv?.personal.phone?.trim() || '',
      location: senderLocation,
      linkedin: cv?.personal.linkedin?.trim() || '',
    },
    recipient: {
      company: targetCompany,
      recipientName: '',
      recipientRole: 'Direction des Ressources Humaines',
      companyAddress: overrides.location?.trim() || '',
    },
    meta: {
      cityDate: formatLetterCityDate(senderLocation, now),
      objectLine: `Candidature au poste de ${targetRole}`,
      referenceCode: '',
    },
    content: {
      salutation: 'Madame, Monsieur,',
      hook: `Actuellement ${title}, je vous soumets avec un vif intérêt ma candidature au poste de ${targetRole} au sein de ${targetCompany}. Votre exigence de qualité et la portée de vos projets font écho à mon parcours professionnel.`,
      valuePitch: `${expPhrase} Habitué à travailler avec méthode et autonomie, je transforme les besoins opérationnels en résultats concrets, fiables et mesurables.`,
      companyFit: `Rejoindre ${targetCompany} représente pour moi l’opportunité d’apporter immédiatement mon expertise en ${skillsLine}, tout en contribuant durablement à la performance de vos équipes.`,
      closing: `Je serais honoré d’échanger avec vous lors d’un entretien afin de vous présenter plus en détail mes réalisations. Dans cette attente, je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.`,
      signatureName: fullName,
    },
  };
}

export function syncSenderFromCv(
  letter: CoverLetterDocument,
  cv: CVDocument
): CoverLetterDocument {
  const fullName = cv.personal.fullName?.trim() || letter.sender.fullName;
  return {
    ...letter,
    linkedCvId: cv.id,
    templateId: cv.templateId,
    accentOverride: cv.accentOverride,
    updatedAt: new Date().toISOString(),
    sender: {
      fullName,
      title: cv.personal.title?.trim() || letter.sender.title,
      email: cv.personal.email?.trim() || letter.sender.email,
      phone: cv.personal.phone?.trim() || letter.sender.phone,
      location: cv.personal.location?.trim() || letter.sender.location,
      linkedin: cv.personal.linkedin?.trim() || letter.sender.linkedin,
    },
    content: {
      ...letter.content,
      signatureName: fullName,
    },
  };
}

export function applyLetterPreset(
  letter: CoverLetterDocument,
  presetId: CoverLetterPresetId,
  cv?: CVDocument
): CoverLetterDocument {
  const { title, skillsLine, expPhrase, eduPhrase } = getCvContextSnippets(cv);
  const company = letter.recipient.company?.trim() || 'votre organisation';
  const roleMatch = letter.meta.objectLine.replace(/^Candidature\s+(au\s+poste\s+de|spontanée\s*[—–-]?)\s*/i, '').trim();
  const targetRole = roleMatch || title;

  if (presetId === 'candidature-spontanee') {
    return {
      ...letter,
      tone: 'percutant',
      meta: {
        ...letter.meta,
        objectLine: `Candidature spontanée — ${targetRole}`,
      },
      content: {
        ...letter.content,
        hook: `Suivant avec attention l’évolution de ${company}, je me permets de vous proposer ma collaboration en qualité de ${targetRole}. Mon profil allie maîtrise opérationnelle et culture du résultat.`,
        valuePitch: `${expPhrase} J’ai l’habitude de structurer des solutions efficaces et de collaborer étroitement avec les équipes métiers pour accélérer la livraison des projets.`,
        companyFit: `Convaincu que mes compétences en ${skillsLine} peuvent répondre directement à vos enjeux actuels de croissance, je serais ravi d’explorer avec vous les synergies possibles.`,
        closing: `Je reste à votre entière disposition pour un premier échange à votre convenance et vous prie d’agréer, Madame, Monsieur, l’expression de ma considération distinguée.`,
      },
    };
  }

  if (presetId === 'stage-premier-emploi') {
    return {
      ...letter,
      tone: 'academique',
      meta: {
        ...letter.meta,
        objectLine: `Candidature — ${targetRole}`,
      },
      content: {
        ...letter.content,
        hook: `C’est avec beaucoup d’enthousiasme que je vous adresse ma candidature pour le poste de ${targetRole} au sein de ${company}.`,
        valuePitch: `${eduPhrase} Mes réalisations académiques et pratiques m’ont déjà permis de mettre en œuvre ${skillsLine} sur des cas concrets.`,
        companyFit: `Intégrer ${company} serait une étape déterminante pour consolider mes acquis au contact de vos équipes et contribuer activement dès les premières semaines grâce à mon implication et ma capacité d’apprentissage rapide.`,
        closing: `Je me tiens à votre disposition pour un entretien afin de vous exposer ma motivation. Veuillez agréer, Madame, Monsieur, mes respectueuses salutations.`,
      },
    };
  }

  if (presetId === 'evolution-impact') {
    return {
      ...letter,
      tone: 'formel',
      meta: {
        ...letter.meta,
        objectLine: `Candidature au poste de ${targetRole}`,
      },
      content: {
        ...letter.content,
        hook: `Fort d’une expérience confirmée en qualité de ${title}, je souhaite mettre mon expertise stratégique et opérationnelle au service de ${company} pour le poste de ${targetRole}.`,
        valuePitch: `${expPhrase} J’ai accompagné la montée en compétence d’équipes pluridisciplinaires tout en garantissant l’atteinte d’objectifs ambitieux de qualité, de délais et de performance.`,
        companyFit: `Votre positionnement et vos défis de transformation correspondent pleinement à ma vision managériale et technique, centrée sur l’excellence d’exécution et l’impact durable.`,
        closing: `Dans l’attente d’un entretien permettant d’approfondir notre collaboration future, je vous prie d’agréer, Madame, Monsieur, l’assurance de ma haute considération.`,
      },
    };
  }

  // Default: candidature-ciblee
  return {
    ...letter,
    tone: 'moderne',
    meta: {
      ...letter.meta,
      objectLine: `Candidature au poste de ${targetRole}`,
    },
    content: {
      ...letter.content,
      hook: `Actuellement ${title}, je vous soumets avec un vif intérêt ma candidature au poste de ${targetRole} au sein de ${company}. Votre exigence de qualité et la portée de vos projets font écho à mon parcours professionnel.`,
      valuePitch: `${expPhrase} Habitué à travailler avec méthode et autonomie, je transforme les besoins opérationnels en résultats concrets, fiables et mesurables.`,
      companyFit: `Rejoindre ${company} représente pour moi l’opportunité d’apporter immédiatement mon expertise en ${skillsLine}, tout en contribuant durablement à la performance de vos équipes.`,
      closing: `Je serais honoré d’échanger avec vous lors d’un entretien afin de vous présenter plus en détail mes réalisations. Dans cette attente, je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.`,
    },
  };
}

export function computeLetterMetrics(letter: CoverLetterDocument): {
  pct: number;
  wordCount: number;
  charCount: number;
  readingSeconds: number;
  fitsSingleA4: boolean;
} {
  const checks = [
    Boolean(letter.sender.fullName.trim()),
    Boolean(letter.sender.email.trim() || letter.sender.phone.trim()),
    Boolean(letter.recipient.company.trim()),
    Boolean(letter.meta.objectLine.trim()),
    letter.content.hook.trim().length >= 30,
    letter.content.valuePitch.trim().length >= 40,
    letter.content.companyFit.trim().length >= 30,
    letter.content.closing.trim().length >= 20,
  ];
  const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);

  const bodyText = [
    letter.content.salutation,
    letter.content.hook,
    letter.content.valuePitch,
    letter.content.companyFit,
    ...(letter.content.extraParagraphs || []),
    letter.content.closing,
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' ');

  const words = bodyText ? bodyText.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const charCount = bodyText.length;
  const readingSeconds = Math.max(10, Math.round((wordCount / 210) * 60));
  const fitsSingleA4 = wordCount <= 360 && charCount <= 2450;

  return {
    pct,
    wordCount,
    charCount,
    readingSeconds,
    fitsSingleA4,
  };
}

export function formatLetterPlainText(letter: CoverLetterDocument): string {
  const senderCoords = [
    letter.sender.fullName,
    letter.sender.title,
    letter.sender.location,
    letter.sender.phone,
    letter.sender.email,
    letter.sender.linkedin,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean)
    .join('\n');

  const recipientBlock = [
    letter.recipient.company,
    letter.recipient.recipientName,
    letter.recipient.recipientRole,
    letter.recipient.companyAddress,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean)
    .join('\n');

  const paragraphs = [
    letter.content.salutation,
    letter.content.hook,
    letter.content.valuePitch,
    letter.content.companyFit,
    ...(letter.content.extraParagraphs || []),
    letter.content.closing,
    letter.content.signatureName || letter.sender.fullName,
  ]
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join('\n\n');

  return [
    senderCoords,
    recipientBlock,
    letter.meta.cityDate.trim(),
    `Objet : ${letter.meta.objectLine.trim()}${
      letter.meta.referenceCode?.trim() ? ` (Réf. ${letter.meta.referenceCode.trim()})` : ''
    }`,
    paragraphs,
  ]
    .filter(Boolean)
    .join('\n\n');
}
