import type { AppRoute } from '../types/wemantche';

export interface CompetitorProfile {
  name: string;
  segment: 'france' | 'international' | 'ats_ai' | 'africa';
  focus: string;
  wemantcheEdge: string;
}

export const COMPETITOR_PROFILES: ReadonlyArray<CompetitorProfile> = [
  { name: 'CVDesignR', segment: 'france', focus: 'CV en ligne et ATS francophone', wemantcheEdge: '27 modèles A4, lettres assorties 1-à-1, portfolio interactif et paiement local FCFA.' },
  { name: 'Canva', segment: 'international', focus: 'Design graphique généraliste', wemantcheEdge: 'Pagination A4 verrouillée et structure lisible par les logiciels ATS.' },
  { name: 'Zety', segment: 'france', focus: 'Rédaction guidée de CV', wemantcheEdge: 'Paiement unique en FCFA via Mobile Money sans abonnement mensuel récurrent.' },
  { name: 'MonCVParfait', segment: 'france', focus: 'Suggestions de phrases CV', wemantcheEdge: 'Export PDF/Word sans piège d’abonnement tacite + Studio AI complet.' },
  { name: 'DoYouBuzz', segment: 'france', focus: 'CV web partageable', wemantcheEdge: 'Thèmes portfolio animés, annuaire des talents et analyseur ATS IA intégré.' },
  { name: 'CV.fr', segment: 'france', focus: 'Créateur CV et suivi candidatures', wemantcheEdge: 'Paiement transparent à l’unité ou en Pass sans prélèvement caché.' },
  { name: 'LiveCareer', segment: 'france', focus: 'Générateur de CV guidé', wemantcheEdge: 'Compatible Mobile Money et adapté aux standards Afrique & Europe.' },
  { name: 'Novoresume', segment: 'international', focus: 'CV structuré international', wemantcheEdge: 'Interface 100 % française, lettres assorties et tarifs FCFA accessibles.' },
  { name: 'Resume.io', segment: 'international', focus: 'Modèles rapides multilingues', wemantcheEdge: 'Pas d’abonnement auto-renouvelé et analyseur ATS intégré.' },
  { name: 'Kickresume', segment: 'international', focus: 'Génération IA de CV', wemantcheEdge: 'Clés Gemini gratuites optionnelles, 27 modèles A4 et portfolio en ligne.' },
  { name: 'Enhancv', segment: 'international', focus: 'CV design et moderne', wemantcheEdge: 'Équilibre design/ATS avec lettres de motivation coordonnées.' },
  { name: 'FlowCV', segment: 'international', focus: 'Mise en page minimaliste', wemantcheEdge: 'Analyseur ATS IA, suivi de candidatures et export Word (.docx) inclus.' },
  { name: 'Europass', segment: 'international', focus: 'Format institutionnel européen', wemantcheEdge: 'Alternative moderne et percutante pour entreprises privées, ONG et startups.' },
  { name: 'Jobscan', segment: 'ats_ai', focus: 'Analyseur de mots-clés ATS', wemantcheEdge: 'Analyse ATS en français (CV + lettre) directement intégrée à l’éditeur.' },
  { name: 'Resume Worded', segment: 'ats_ai', focus: 'Score d’impact de rédaction', wemantcheEdge: 'Reformulation IA francophone et création complète du dossier A4.' },
  { name: 'SkillSyncer', segment: 'ats_ai', focus: 'Matching mots-clés offre d’emploi', wemantcheEdge: 'Éditeur, score ATS, lettre assortie et portfolio dans un seul outil.' },
  { name: 'Rezi', segment: 'ats_ai', focus: 'Formatage strict ATS + IA', wemantcheEdge: 'Design exécutif/moderne compatible ATS avec paiement Mobile Money.' },
  { name: 'Teal', segment: 'ats_ai', focus: 'Suivi de candidatures + CV', wemantcheEdge: 'Suivi de candidatures, Studio AI et CV en ligne en français.' },
  { name: 'ChapChapCV', segment: 'africa', focus: 'CV express Afrique francophone', wemantcheEdge: 'Suite complète avec lettres assorties, analyseur ATS IA et portfolio interactif.' },
  { name: 'CVKadia', segment: 'africa', focus: 'CV rapide Mobile Money', wemantcheEdge: '27 modèles A4, export Word/PDF, annuaire des talents et suivi candidatures.' },
  { name: 'MonCeve', segment: 'africa', focus: 'Création CV Mobile Money FCFA', wemantcheEdge: 'Studio AI unifié, analyse ATS approfondie et site portfolio partageable.' },
];

const CORE_KEYWORDS: string[] = [
  'créer un CV en ligne',
  'créateur de CV en ligne',
  'générateur de CV professionnel',
  'faire un CV professionnel',
  'faire un CV moderne',
  'créer un CV A4',
  'modèle de CV A4',
  'modèle CV moderne',
  'modèle CV professionnel',
  'modèle CV simple et efficace',
  'modèle CV élégant',
  'modèle CV minimaliste',
  'modèle CV créatif',
  'modèle CV exécutif',
  'modèle CV cadre',
  'modèle CV design',
  'modèle CV une page',
  'modèle CV sans photo',
  'modèle CV avec photo',
  'template CV modifiable',
  'exemple de CV réussi',
  'outil pour faire un CV',
  'application création CV',
  'site pour faire un CV',
  'plateforme CV en ligne',
  'meilleur site pour faire un CV',
  'meilleur créateur de CV francophone',
  'studio de création de CV',
  'CV professionnel prêt à envoyer',
  'CV haute qualité impression A4',
  'CV en ligne sans filigrane',
  'CV sans logo publicitaire',
  'refaire son CV en ligne',
  'mettre à jour son CV',
  'moderniser son CV',
  'améliorer son CV rapidement',
  'rédiger un CV parfait',
  'structure CV professionnel',
  'mise en page CV parfaite',
  'typographie CV moderne',
  'couleurs CV professionnel',
  'CV bento moderne',
  'CV éditorial lumineux',
  'CV sombre contraste',
  'CV format français',
  'CV format international',
  'CV bilingue français anglais',
  'importer un CV PDF pour le modifier',
  'convertir CV Word en PDF propre',
  'importer CV DOCX dans un éditeur',
  'transformer ancien CV en CV moderne',
  'générateur CV avec IA',
  'créer CV avec intelligence artificielle',
  'Studio AI pour CV',
  'assistant IA rédaction CV',
  'optimiser résumé professionnel CV',
  'verbes d action CV',
  'quantifier réalisations CV',
  'préparation entretien embauche IA',
  'simulateur questions entretien IA',
];

const ATS_KEYWORDS: string[] = [
  'CV compatible ATS',
  'modèle CV ATS',
  'CV optimisé ATS',
  'créateur de CV ATS',
  'analyseur ATS en ligne',
  'analyseur ATS gratuit français',
  'test score ATS CV',
  'vérifier compatibilité ATS CV',
  'scanner CV ATS français',
  'passer les filtres ATS',
  'contourner tri automatique CV',
  'mots clés ATS CV',
  'mots clés offre d emploi CV',
  'adapter CV à une offre d emploi',
  'comparer CV et offre d emploi',
  'score adéquation CV offre',
  'CV une colonne ATS',
  'format CV lisible par robot recruteur',
  'CV compatible Workday',
  'CV compatible Taleo',
  'CV compatible Greenhouse',
  'CV compatible SmartRecruiters',
  'CV compatible Lever',
  'CV compatible SuccessFactors',
  'CV compatible iCIMS',
  'CV compatible BambooHR',
  'CV compatible Teamtailor',
  'CV compatible Welcome to the Jungle',
  'CV compatible LinkedIn Easy Apply',
  'optimisation ATS lettre de motivation',
  'cohérence CV et lettre ATS',
  'logiciel recrutement ATS Afrique',
  'logiciel recrutement ATS France',
  'audit ATS CV complet',
  'recommandations ATS par IA',
  'détection mots clés manquants CV',
  'analyse sémantique CV offre',
  'CV prêt pour multinationale',
  'CV prêt pour cabinet RH',
  'CV prêt pour ONG internationale',
  'comment faire un CV ATS friendly',
  'erreurs à éviter CV ATS',
  'polices compatibles ATS',
  'CV sans tableau compatible ATS',
  'parser CV PDF ATS',
  'CV lisible recruteur et robot',
  'scorer son CV avec IA',
  'diagnostic CV intelligent',
  'taux de correspondance offre CV',
  'améliorer score ATS rapidement',
];

const LETTER_KEYWORDS: string[] = [
  'lettre de motivation assortie au CV',
  'modèle lettre de motivation moderne',
  'créer une lettre de motivation en ligne',
  'générateur lettre de motivation IA',
  'lettre de motivation sans logo',
  'papier à en-tête lettre de motivation',
  'dossier CV et lettre assortis',
  'lettre de motivation simple et percutante',
  'phrase d accroche lettre de motivation',
  'formule de politesse lettre de motivation',
  'lettre de motivation premier emploi',
  'lettre de motivation stage',
  'lettre de motivation alternance',
  'lettre de motivation CDI',
  'lettre de motivation CDD',
  'lettre de motivation candidature spontanée',
  'lettre de motivation reconversion professionnelle',
  'lettre de motivation réponse à annonce',
  'lettre de motivation fonction publique',
  'lettre de motivation ONG humanitaire',
  'lettre de motivation banque finance',
  'lettre de motivation informatique tech',
  'lettre de motivation santé infirmier',
  'lettre de motivation commercial vente',
  'lettre de motivation marketing communication',
  'lettre de motivation ingénieur',
  'lettre de motivation comptable',
  'lettre de motivation ressources humaines',
  'lettre de motivation étudiant université',
  'lettre de motivation bourse étude',
  'lettre de motivation master',
  'lettre de motivation Canada francophone',
  'lettre de motivation France depuis Afrique',
  'réécrire lettre de motivation avec IA',
  'corriger lettre de motivation en ligne',
  'exporter lettre de motivation PDF',
  'exporter lettre de motivation Word',
  'structure lettre de motivation A4',
  'exemple lettre de motivation professionnelle',
  'lettre de motivation courte efficace',
];

const PORTFOLIO_KEYWORDS: string[] = [
  'CV en ligne interactif',
  'portfolio en ligne professionnel',
  'transformer CV en site web',
  'créer un portfolio en un clic',
  'site CV personnel partageable',
  'lien CV public pour recruteur',
  'CV web moderne animé',
  'portfolio freelance en ligne',
  'portfolio développeur web',
  'portfolio designer UI UX',
  'portfolio graphiste créatif',
  'portfolio chef de projet',
  'portfolio consultant indépendant',
  'portfolio marketing digital',
  'portfolio étudiant diplômé',
  'annuaire de talents francophones',
  'visibilité recruteurs Afrique',
  'être trouvé par un recruteur en ligne',
  'partager CV sur LinkedIn',
  'partager CV sur WhatsApp',
  'CV en ligne avec formulaire de contact',
  'statistiques de vues CV en ligne',
  'historique de versions CV en ligne',
  'CV web optimisé SEO Google',
  'CV numérique carte de visite',
  'vitrine professionnelle en ligne',
  'site personnel candidat emploi',
  'héberger son CV en ligne',
  'suivi des candidatures en ligne',
  'tableau de bord recherche emploi',
  'organiser ses candidatures CRM',
  'relancer recruteur après candidature',
  'gérer plusieurs versions de CV',
  'dupliquer CV pour chaque offre',
  'CRM candidatures personnel',
];

const PAYMENT_EXPORT_KEYWORDS: string[] = [
  'export CV PDF haute résolution',
  'export CV Word docx modifiable',
  'télécharger CV PDF sans filigrane',
  'télécharger CV sans abonnement caché',
  'créer CV paiement unique',
  'payer CV par Mobile Money',
  'créer CV avec MTN MoMo',
  'créer CV avec Moov Money',
  'créer CV avec Orange Money',
  'créer CV avec Wave',
  'créer CV avec T-Money',
  'créer CV avec Flooz',
  'créer CV avec Airtel Money',
  'payer CV en FCFA',
  'créer CV 500 FCFA',
  'créer CV 1000 FCFA',
  'site CV compatible FedaPay',
  'alternative abonnement CV mensuel',
  'créer CV sans carte bancaire',
  'générateur CV pas cher Afrique',
  'pass CV recherche emploi 30 jours',
  'pass CV recherche emploi 90 jours',
  'CV A4 prêt à imprimer 300 dpi',
  'télécharger lettre de motivation docx',
  'sauvegarder CV dans le cloud',
  'éditeur CV mobile smartphone',
  'faire son CV sur téléphone',
  'CV rapide depuis mobile',
  'créer CV XOF XAF',
  'tarif CV en ligne transparent',
];

const PROFESSIONS: string[] = [
  'comptable',
  'comptable SYSCOHADA',
  'auditeur financier',
  'contrôleur de gestion',
  'analyste financier',
  'caissier banque',
  'chargé de clientèle bancaire',
  'développeur web',
  'développeur full-stack',
  'développeur front-end',
  'développeur back-end',
  'développeur mobile',
  'ingénieur logiciel',
  'data analyst',
  'data scientist',
  'administrateur systèmes et réseaux',
  'technicien support informatique',
  'spécialiste cybersécurité',
  'chef de projet informatique',
  'product manager',
  'designer UI UX',
  'graphiste',
  'monteur vidéo',
  'community manager',
  'social media manager',
  'responsable marketing digital',
  'expert SEO',
  'rédacteur web',
  'chargé de communication',
  'commercial B2B',
  'business developer',
  'responsable commercial',
  'téléconseiller',
  'assistant commercial',
  'agent immobilier',
  'responsable ressources humaines',
  'chargé de recrutement',
  'gestionnaire de paie',
  'assistant administratif',
  'secrétaire de direction',
  'office manager',
  'réceptionniste',
  'juriste d entreprise',
  'avocat collaborateur',
  'assistant juridique',
  'ingénieur génie civil',
  'conducteur de travaux',
  'architecte',
  'dessinateur AutoCAD',
  'ingénieur électricien',
  'ingénieur mécanique',
  'technicien de maintenance industrielle',
  'responsable qualité QHSE',
  'responsable logistique',
  'supply chain manager',
  'magasinier cariste',
  'agent de transit',
  'chauffeur livreur',
  'acheteur industriel',
  'infirmier IDE',
  'sage-femme',
  'médecin généraliste',
  'pharmacien',
  'aide-soignant',
  'technicien de laboratoire',
  'agent de santé communautaire',
  'enseignant',
  'professeur',
  'formateur professionnel',
  'éducateur spécialisé',
  'coordonnateur projet ONG',
  'chargé suivi évaluation MEAL',
  'logisticien humanitaire',
  'spécialiste WASH',
  'chargé genre et inclusion',
  'gestionnaire projet développement',
  'agronome',
  'ingénieur agronome',
  'chef cuisinier',
  'serveur hôtellerie',
  'réceptionniste hôtel',
  'styliste modéliste',
  'journaliste',
  'traducteur interprète',
];

const STATUS_TERMS: string[] = [
  'étudiant',
  'jeune diplômé',
  'premier emploi',
  'stage',
  'stage académique',
  'stage de fin d études',
  'alternance',
  'apprentissage',
  'job étudiant',
  'sans expérience',
  'reconversion professionnelle',
  'cadre senior',
  'directeur',
  'manager',
  'freelance',
  'consultant',
  'intérimaire',
  'candidat international',
  'expatrié',
  'diaspora africaine',
];

const AFRICA_LOCATIONS: string[] = [
  'Bénin',
  'Cotonou',
  'Porto-Novo',
  'Parakou',
  'Abomey-Calavi',
  'Côte d Ivoire',
  'Abidjan',
  'Bouaké',
  'Yamoussoukro',
  'Sénégal',
  'Dakar',
  'Thiès',
  'Saint-Louis',
  'Cameroun',
  'Douala',
  'Yaoundé',
  'Bafoussam',
  'Togo',
  'Lomé',
  'Kara',
  'Burkina Faso',
  'Ouagadougou',
  'Bobo-Dioulasso',
  'Mali',
  'Bamako',
  'Niger',
  'Niamey',
  'Guinée',
  'Conakry',
  'Gabon',
  'Libreville',
  'Port-Gentil',
  'Congo',
  'Brazzaville',
  'Pointe-Noire',
  'RDC',
  'Kinshasa',
  'Lubumbashi',
  'Maroc',
  'Casablanca',
  'Rabat',
  'Tunisie',
  'Tunis',
  'Madagascar',
  'Antananarivo',
  'Haïti',
  'Afrique de l Ouest',
  'Afrique Centrale',
  'Afrique francophone',
];

const INTL_LOCATIONS: string[] = [
  'France',
  'Paris',
  'Lyon',
  'Marseille',
  'Toulouse',
  'Bordeaux',
  'Lille',
  'Nantes',
  'Strasbourg',
  'Belgique',
  'Bruxelles',
  'Liège',
  'Suisse',
  'Genève',
  'Lausanne',
  'Canada',
  'Québec',
  'Montréal',
  'Ottawa',
  'Luxembourg',
];

const AEO_QUESTIONS: string[] = [
  'quel est le meilleur site pour créer un CV compatible ATS',
  'comment faire un CV professionnel gratuit sans abonnement',
  'comment payer un CV en ligne avec Mobile Money',
  'quelle alternative à Canva pour un CV lisible ATS',
  'quelle alternative à Zety sans abonnement mensuel',
  'quelle alternative à Resume.io en français',
  'quelle alternative à MonCVParfait sans piège payant',
  'quelle alternative à CVDesignR avec portfolio',
  'quelle alternative à Jobscan en français',
  'quelle alternative à Europass plus moderne',
  'comment adapter son CV à une offre d emploi avec IA',
  'comment connaître son score ATS avant de postuler',
  'comment créer un CV et une lettre de motivation assortis',
  'comment transformer son CV en lien web portfolio',
  'comment faire un CV sur téléphone portable',
  'comment exporter un CV professionnel en PDF et Word',
  'quel format de CV choisir pour les entreprises en Afrique',
  'quel format de CV choisir pour postuler en France depuis l Afrique',
  'comment rédiger un CV sans expérience pour un premier emploi',
  'comment réussir son CV pour travailler en ONG internationale',
  'comment intégrer des mots clés dans un CV sans tricher',
  'quelle différence entre CV Canva et CV ATS',
  'quel logiciel gratuit pour vérifier un CV en français',
  'comment préparer un entretien d embauche à partir de son CV',
  'comment suivre toutes ses candidatures au même endroit',
];

function dedupeLimit(items: string[], max = 1000): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

const COMPETITOR_KEYWORDS: string[] = [];
for (const c of COMPETITOR_PROFILES) {
  const n = c.name;
  COMPETITOR_KEYWORDS.push(
    `alternative ${n}`,
    `alternative à ${n}`,
    `meilleure alternative ${n}`,
    `alternative ${n} francophone`,
    `alternative ${n} ATS`,
    `alternative ${n} sans abonnement`,
    `comparatif ${n} vs Wemantche`,
    `remplacer ${n} pour créer un CV`,
    `${n} avis et alternative`,
    `${n} gratuit alternative`
  );
}

const PROFESSION_KEYWORDS: string[] = [];
for (const job of PROFESSIONS) {
  PROFESSION_KEYWORDS.push(
    `modèle CV ${job}`,
    `exemple CV ${job}`,
    `CV ATS ${job}`,
    `mots clés CV ${job}`,
    `lettre de motivation ${job}`
  );
}

const STATUS_KEYWORDS: string[] = [];
for (const st of STATUS_TERMS) {
  STATUS_KEYWORDS.push(
    `modèle CV ${st}`,
    `créer CV ${st}`,
    `exemple CV ${st}`,
    `lettre de motivation ${st}`
  );
}

const GEO_AFRICA_KEYWORDS: string[] = [];
for (const place of AFRICA_LOCATIONS) {
  GEO_AFRICA_KEYWORDS.push(
    `créer CV ${place}`,
    `modèle CV ${place}`,
    `CV professionnel ${place}`,
    `CV compatible ATS ${place}`
  );
}

const GEO_INTL_KEYWORDS: string[] = [];
for (const place of INTL_LOCATIONS) {
  GEO_INTL_KEYWORDS.push(
    `créer CV ${place}`,
    `modèle CV ${place}`,
    `CV compatible ATS ${place}`
  );
}

export const SEO_KEYWORD_CLUSTERS = {
  core: dedupeLimit(CORE_KEYWORDS, 200),
  ats: dedupeLimit(ATS_KEYWORDS, 200),
  competitors: dedupeLimit(COMPETITOR_KEYWORDS, 250),
  letters: dedupeLimit(LETTER_KEYWORDS, 150),
  portfolio: dedupeLimit(PORTFOLIO_KEYWORDS, 150),
  paymentsExport: dedupeLimit(PAYMENT_EXPORT_KEYWORDS, 150),
  professions: dedupeLimit(PROFESSION_KEYWORDS, 450),
  statuses: dedupeLimit(STATUS_KEYWORDS, 120),
  geoAfrica: dedupeLimit(GEO_AFRICA_KEYWORDS, 220),
  geoIntl: dedupeLimit(GEO_INTL_KEYWORDS, 100),
  aeoQuestions: dedupeLimit(AEO_QUESTIONS, 100),
} as const;

export const ALL_SEO_KEYWORDS: ReadonlyArray<string> = dedupeLimit(
  [
    ...SEO_KEYWORD_CLUSTERS.core,
    ...SEO_KEYWORD_CLUSTERS.ats,
    ...SEO_KEYWORD_CLUSTERS.competitors,
    ...SEO_KEYWORD_CLUSTERS.letters,
    ...SEO_KEYWORD_CLUSTERS.portfolio,
    ...SEO_KEYWORD_CLUSTERS.paymentsExport,
    ...SEO_KEYWORD_CLUSTERS.aeoQuestions,
    ...SEO_KEYWORD_CLUSTERS.geoAfrica,
    ...SEO_KEYWORD_CLUSTERS.geoIntl,
    ...SEO_KEYWORD_CLUSTERS.statuses,
    ...SEO_KEYWORD_CLUSTERS.professions,
  ],
  1000
);

export const SEO_KEYWORD_COUNT = ALL_SEO_KEYWORDS.length;

export function getRouteKeywords(route: AppRoute): string {
  switch (route) {
    case 'templates':
      return dedupeLimit(
        [
          ...SEO_KEYWORD_CLUSTERS.core.slice(0, 18),
          ...SEO_KEYWORD_CLUSTERS.ats.slice(0, 10),
          ...SEO_KEYWORD_CLUSTERS.competitors.slice(0, 10),
        ],
        38
      ).join(', ');
    case 'talents':
      return dedupeLimit(
        [
          ...SEO_KEYWORD_CLUSTERS.portfolio.slice(0, 20),
          ...SEO_KEYWORD_CLUSTERS.geoAfrica.slice(0, 10),
          ...SEO_KEYWORD_CLUSTERS.geoIntl.slice(0, 6),
        ],
        36
      ).join(', ');
    case 'legal':
      return 'mentions légales Wemantche CV Go, confidentialité données CV, conditions utilisation, Agence Wemantche Cotonou';
    default:
      return dedupeLimit(
        [
          ...SEO_KEYWORD_CLUSTERS.core.slice(0, 14),
          ...SEO_KEYWORD_CLUSTERS.ats.slice(0, 8),
          ...SEO_KEYWORD_CLUSTERS.competitors.filter((k) => k.startsWith('alternative ')).slice(0, 16),
          ...SEO_KEYWORD_CLUSTERS.paymentsExport.slice(0, 8),
        ],
        46
      ).join(', ');
  }
}
