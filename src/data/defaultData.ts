import { CVDocument, CoverLetterDocument, CreditPack, JobApplication } from '../types/wemantche';
import { buildDefaultCoverLetter } from '../utils/coverLetterHelpers';

export const CREDIT_PACKS: CreditPack[] = [
  { id: 'p50', credits: 50, price: 500, label: 'Découverte' },
  { id: 'p100', credits: 100, price: 1000, label: 'Essentiel' },
  { id: 'p200', credits: 200, price: 2000, label: 'Candidature' },
  { id: 'p500', credits: 500, price: 5000, label: 'Recherche' },
  { id: 'p1000', credits: 1000, price: 10000, label: 'Intensif' },
];

export const CREDIT_COSTS = {
  ai_bullet_enhance: 2,
  ai_studio_refine: 4,
  ai_cv_import: 5,
  ai_cover_letter: 5,
  ai_ats_analysis: 5,
  ai_interview_prep: 5,
  ai_studio_generate: 10,
} as const;

export const CREDIT_COST_ITEMS: Array<{
  id: keyof typeof CREDIT_COSTS;
  label: string;
  studio: string;
  cost: number;
}> = [
  {
    id: 'ai_bullet_enhance',
    label: 'Reformulation IA (résumé ou expérience)',
    studio: 'Studio simple',
    cost: CREDIT_COSTS.ai_bullet_enhance,
  },
  {
    id: 'ai_studio_refine',
    label: 'Retouche ciblée du CV',
    studio: 'Studio AI',
    cost: CREDIT_COSTS.ai_studio_refine,
  },
  {
    id: 'ai_cv_import',
    label: 'Import & classement d’un ancien CV',
    studio: 'Studio simple',
    cost: CREDIT_COSTS.ai_cv_import,
  },
  {
    id: 'ai_cover_letter',
    label: 'Rédaction lettre de motivation IA',
    studio: 'Studio Lettre',
    cost: CREDIT_COSTS.ai_cover_letter,
  },
  {
    id: 'ai_ats_analysis',
    label: 'Analyse ATS CV + Lettre vs offre',
    studio: 'Analyseur ATS',
    cost: CREDIT_COSTS.ai_ats_analysis,
  },
  {
    id: 'ai_interview_prep',
    label: 'Préparation d’entretien (5 questions)',
    studio: 'Studio simple',
    cost: CREDIT_COSTS.ai_interview_prep,
  },
  {
    id: 'ai_studio_generate',
    label: 'Génération / refonte complète de CV',
    studio: 'Studio AI',
    cost: CREDIT_COSTS.ai_studio_generate,
  },
];

export const INITIAL_APPLICATIONS: JobApplication[] = [];

export const CV_SECTION_META: Record<string, { label: string; short: string }> = {
  profile: { label: 'Profil professionnel', short: 'Profil' },
  experiences: { label: 'Expérience professionnelle', short: 'Expériences' },
  education: { label: 'Formation', short: 'Formation' },
  skills: { label: 'Compétences', short: 'Compétences' },
  languages: { label: 'Langues', short: 'Langues' },
  certifications: { label: 'Certifications', short: 'Certifications' },
  projects: { label: 'Projets', short: 'Projets' },
  internships: { label: 'Stages', short: 'Stages' },
  volunteering: { label: 'Bénévolat', short: 'Bénévolat' },
  publications: { label: 'Publications', short: 'Publications' },
  achievements: { label: 'Réalisations', short: 'Réalisations' },
  interests: { label: "Centres d'intérêt", short: 'Intérêts' },
  references: { label: 'Références', short: 'Références' },
};

export const INITIAL_CV_DOCUMENT: CVDocument = {
  id: 'cv-demo-1',
  docTitle: 'CV Principal — Ingénieur Logiciel',
  templateId: 'mathew-gold',
  updatedAt: new Date().toISOString(),
  personal: {
    fullName: 'Koffi Mensah',
    title: 'Ingénieur Logiciel Full-Stack & Architecture Cloud',
    email: 'koffi.mensah@exemple.bj',
    phone: '+229 97 00 00 00',
    location: 'Porto-Novo / Cotonou, Bénin',
    linkedin: 'linkedin.com/in/koffimensah',
    website: '',
    summary:
      "Ingénieur logiciel rigoureux avec plus de 5 ans d'expérience dans la conception d'applications web évolutives, l'optimisation des performances front-end et le déploiement de services API robustes.",
  },
  experiences: [
    {
      id: 'exp-1',
      role: 'Lead Développeur Full-Stack',
      company: 'AfriTech Solutions',
      location: 'Cotonou',
      period: '2023 – Présent',
      description:
        "Pilotage technique d'une équipe de 5 développeurs sur la refonte modulaire du portail client React/TypeScript. Réduction du temps de chargement de 42% et mise en place de tests automatisés.",
    },
    {
      id: 'exp-2',
      role: 'Développeur Front-End',
      company: 'Atlantique Numérique',
      location: 'Porto-Novo',
      period: '2020 – 2023',
      description:
        "Conception d'interfaces accessibles conformes aux standards W3C pour des plateformes éducatives et des portails de services publics.",
    },
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'Master en Informatique & Génie Logiciel',
      school: "Université d'Abomey-Calavi (IFRI)",
      year: '2018 – 2020',
      details: 'Mention Bien — Architecture logicielle et systèmes distribués.',
    },
    {
      id: 'edu-2',
      degree: 'Licence Professionnelle en Systèmes Informatiques',
      school: 'INSTI Lokossa',
      year: '2015 – 2018',
    },
  ],
  skills: [
    { id: 'sk-1', name: 'React & TypeScript', level: 5 },
    { id: 'sk-2', name: 'Node.js / Express', level: 4 },
    { id: 'sk-3', name: 'Tailwind CSS', level: 5 },
    { id: 'sk-4', name: 'PostgreSQL / SQL', level: 4 },
    { id: 'sk-5', name: 'Docker & CI/CD', level: 4 },
    { id: 'sk-6', name: 'Architecture REST API', level: 5 },
  ],
  languages: [
    { id: 'lang-1', name: 'Français', level: 'Courant (C2)' },
    { id: 'lang-2', name: 'Anglais', level: 'Professionnel (B2)' },
    { id: 'lang-3', name: 'Fon / Goun', level: 'Langue maternelle' },
  ],
  certifications: [
    { id: 'cert-1', title: 'AWS Certified Cloud Practitioner', issuer: 'Amazon Web Services', year: '2024' },
  ],
  projects: [
    {
      id: 'proj-1',
      title: 'Système de gestion documentaire A4',
      role: 'Architecte principal',
      period: '2024',
      description: 'Moteur de rendu vectoriel client et génération PDF haute fidélité sans dépendance lourde.',
    },
  ],
  internships: [],
  volunteering: [],
  publications: [],
  achievements: [
    'Lauréat du Hackathon Régional Innovation Numérique (2023)',
  ],
  interests: ['Design produit', 'Photographie', 'Mentorat tech', 'Course à pied'],
  references: 'Amina Diallo — Directrice Technique · AfriTech Solutions · +229 97 11 22 33\nMarc Kouassi — Chef de Projet · Atlantique Numérique · marc@exemple.bj',
  sectionOrder: [
    'profile',
    'experiences',
    'education',
    'skills',
    'languages',
    'certifications',
    'projects',
    'achievements',
    'interests',
  ],
  hiddenSections: [],
};

export const INITIAL_COVER_LETTER_DOCUMENT: CoverLetterDocument = buildDefaultCoverLetter(
  INITIAL_CV_DOCUMENT,
  {
    id: 'lm-demo-1',
    docTitle: 'Lettre — Ingénieur Logiciel Full-Stack',
    company: 'AfriTech Solutions',
    role: 'Ingénieur Logiciel Full-Stack Senior',
    location: 'Cotonou, Bénin',
  }
);

