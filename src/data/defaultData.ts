import { CVDocument, CreditPack, JobApplication } from '../types/wemantche';

export const CREDIT_PACKS: CreditPack[] = [
  { id: 'p50', credits: 50, price: 500, label: 'Découverte' },
  { id: 'p100', credits: 100, price: 1000, label: 'Essentiel' },
  { id: 'p200', credits: 200, price: 2000, label: 'Candidature' },
  { id: 'p500', credits: 500, price: 5000, label: 'Recherche' },
  { id: 'p1000', credits: 1000, price: 10000, label: 'Intensif' },
];

export const INITIAL_APPLICATIONS: JobApplication[] = [
  {
    id: 'app-1',
    company: 'AfriTech Digital',
    role: 'Lead Développeur Front-End React',
    location: 'Cotonou · Hybride',
    salary: '1 200 000 FCFA / mois',
    cvId: 'cv-demo-1',
    status: 'interview',
    appliedAt: '2026-11-26',
    jobUrl: '',
    notes: 'Entretien technique planifié avec le CTO. Préparer les cas d’architecture TypeScript.',
  },
  {
    id: 'app-2',
    company: 'Atlantique Cloud Services',
    role: 'Ingénieur Full-Stack TypeScript / Node',
    location: 'Dakar · Remote',
    salary: '',
    cvId: 'cv-demo-1',
    status: 'applied',
    appliedAt: '2026-11-29',
    jobUrl: '',
    notes: 'CV envoyé au format Atlas ATS Prime.',
  },
  {
    id: 'app-3',
    company: 'FinPay Afrique',
    role: 'Architecte UI & Design System',
    location: 'Abidjan · Hybride',
    salary: '',
    cvId: 'cv-demo-1',
    status: 'todo',
    appliedAt: '2026-12-02',
    jobUrl: '',
    notes: 'Adapter le résumé profil avec les mots-clés paiement mobile et conformité PCI-DSS.',
  },
];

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
