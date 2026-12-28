export type AppRoute =
  | 'home'
  | 'templates'
  | 'talents'
  | 'studio'
  | 'workspace'
  | 'login'
  | 'legal';

export type DashboardTab =
  | 'overview'
  | 'ai-studio'
  | 'studio'
  | 'letter'
  | 'ats'
  | 'documents'
  | 'online-cv'
  | 'online-cv-stats'
  | 'online-cv-messages'
  | 'applications'
  | 'credits'
  | 'settings'
  | 'admin';

export type StudioSubTab = 'editor' | 'ats' | 'interview';

export type PortfolioThemeId =
  | 'agency-yellow'
  | 'designer-amber'
  | 'dev-minimal'
  | 'uiux-sunny'
  | 'classic-a4';

export type PortfolioImageSlot =
  | 'unassigned'
  | 'hero'
  | 'about'
  | 'editorial-1'
  | 'editorial-2'
  | 'services'
  | 'cta'
  | 'project'
  | 'expert'
  | 'testimonial';

export interface PortfolioGalleryImage {
  id: string;
  label: string;
  url: string;
  storage: 'upload' | 'inline';
  slot: PortfolioImageSlot;
}

export interface PortfolioServiceItem {
  id: string;
  title: string;
  description: string;
  tags: string[];
  icon: 'layout' | 'code' | 'palette' | 'smartphone' | 'layers' | 'sparkles';
}

export interface PortfolioStatItem {
  id: string;
  value: string;
  label: string;
}

export interface PortfolioExpertItem {
  id: string;
  name: string;
  role: string;
  bio: string;
  imageId?: string;
}

export interface PortfolioTestimonialItem {
  id: string;
  author: string;
  role: string;
  company: string;
  quote: string;
  rating: number;
  imageId?: string;
}

export interface PortfolioProjectMeta {
  projectId: string;
  category: string;
  title?: string;
  description?: string;
  role?: string;
  period?: string;
  linkUrl?: string;
  imageId?: string;
  imageUrl?: string;
  tags?: string[];
}

export interface PortfolioSocialLinks {
  linkedin?: string;
  github?: string;
  twitter?: string;
  instagram?: string;
  website?: string;
  behance?: string;
}

export type PortfolioColorMode = 'auto' | 'light' | 'dark';

export type PortfolioFontPairing = 'modern-sans' | 'editorial-serif' | 'tech-mono' | 'bold-display';

export type PortfolioRadiusStyle = 'sharp' | 'soft' | 'rounded';

export type PortfolioDensity = 'compact' | 'normal' | 'airy';

export type PortfolioGridStyle = 'grid' | 'bento' | 'list';

export interface PortfolioStyleConfig {
  paletteId: string;
  accentColor?: string;
  colorMode: PortfolioColorMode;
  fontPairing: PortfolioFontPairing;
  radius: PortfolioRadiusStyle;
  density: PortfolioDensity;
  gridColumns: 2 | 3;
  projectLayout: PortfolioGridStyle;
}

export type PortfolioSectionType =
  | 'about'
  | 'stats'
  | 'services'
  | 'projects'
  | 'experience'
  | 'skills'
  | 'testimonials'
  | 'team'
  | 'education'
  | 'faq'
  | 'awards'
  | 'pricing'
  | 'timeline'
  | 'process'
  | 'cta'
  | 'quote'
  | 'gallery'
  | 'marquee'
  | 'comparison'
  | 'metrics'
  | 'highlights'
  | 'video'
  | 'custom';

export type PortfolioSectionLayout =
  | 'default'
  | 'cards'
  | 'split'
  | 'list'
  | 'bento'
  | 'timeline'
  | 'marquee'
  | 'spotlight'
  | 'banner'
  | 'comparison'
  | 'process'
  | 'gallery';

export type PortfolioAnimationType =
  | 'none'
  | 'fade-up'
  | 'fade-down'
  | 'fade-left'
  | 'fade-right'
  | 'zoom-in'
  | 'zoom-out'
  | 'blur-in'
  | 'flip-up'
  | 'slide-up-spring'
  | 'float'
  | 'pulse-glow';

export type PortfolioHoverEffect =
  | 'none'
  | 'lift'
  | 'glow'
  | 'scale'
  | 'tilt'
  | 'border-accent'
  | 'shine';

export type PortfolioBackgroundEffect =
  | 'none'
  | 'surface'
  | 'accent-soft'
  | 'gradient'
  | 'aurora'
  | 'dots'
  | 'grid'
  | 'glass'
  | 'dark-contrast'
  | 'spotlight';

export type PortfolioAmbientEffect =
  | 'none'
  | 'glow-orbs'
  | 'subtle-grid'
  | 'floating-dots'
  | 'gradient-wave'
  | 'scan-line';

export type PortfolioEasing = 'ease' | 'ease-out' | 'spring' | 'cubic-smooth';

export interface PortfolioSectionAnimation {
  entrance?: PortfolioAnimationType;
  hover?: PortfolioHoverEffect;
  ambient?: PortfolioAmbientEffect;
  durationMs?: number;
  delayMs?: number;
  staggerMs?: number;
  easing?: PortfolioEasing;
  once?: boolean;
  speed?: 'slow' | 'normal' | 'fast';
}

export interface PortfolioSectionVisualStyle {
  background?: PortfolioBackgroundEffect;
  accentColor?: string;
  backgroundColor?: string;
  textColor?: string;
  gradientFrom?: string;
  gradientTo?: string;
  gradientAngle?: number;
  alignment?: 'left' | 'center' | 'right';
  paddingY?: 'compact' | 'normal' | 'spacious' | 'hero';
  maxWidth?: 'narrow' | 'normal' | 'wide' | 'full';
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'pill';
  columns?: 1 | 2 | 3 | 4;
  divider?: 'none' | 'line' | 'gradient-line' | 'double';
  badgeText?: string;
  eyebrow?: string;
  fontScale?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  headingScale?: 'sm' | 'md' | 'lg' | 'xl';
  bodySizePx?: number;
}

export interface PortfolioGlobalMotion {
  preset?: 'none' | 'subtle' | 'editorial' | 'dynamic' | 'cinematic' | 'playful';
  defaultEntrance?: PortfolioAnimationType;
  defaultHover?: PortfolioHoverEffect;
  scrollProgressBar?: boolean;
  ambientBackground?: PortfolioAmbientEffect;
  smoothScroll?: boolean;
}

export type PortfolioSectionBlockKind =
  | 'heading'
  | 'text'
  | 'quote'
  | 'callout'
  | 'metrics'
  | 'checklist'
  | 'badges'
  | 'cards'
  | 'timeline'
  | 'steps'
  | 'accordion'
  | 'image'
  | 'gallery'
  | 'buttons'
  | 'progress'
  | 'video'
  | 'divider'
  | 'spacer';

export interface PortfolioGalleryBlockImage {
  id?: string;
  url: string;
  alt?: string;
  caption?: string;
}

export interface PortfolioSectionBlock {
  id?: string;
  kind: PortfolioSectionBlockKind;
  title?: string;
  subtitle?: string;
  body?: string;
  align?: 'left' | 'center' | 'right';
  accent?: boolean;
  imageUrl?: string;
  imageAlt?: string;
  images?: PortfolioGalleryBlockImage[];
  columns?: 1 | 2 | 3 | 4;
  videoUrl?: string;
  items?: Array<Record<string, unknown>>;
  values?: string[];
  buttons?: Array<{ label: string; url: string; variant?: 'primary' | 'secondary' | 'ghost' }>;
  size?: 'sm' | 'md' | 'lg';
}

export interface PortfolioFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface PortfolioAwardItem {
  id: string;
  title: string;
  issuer: string;
  year: string;
  description?: string;
}

export interface PortfolioPricingItem {
  id: string;
  name: string;
  price: string;
  period?: string;
  description: string;
  features: string[];
  highlighted?: boolean;
  ctaLabel?: string;
}

export interface PortfolioCustomData {
  body?: string;
  bullets?: string[];
  badges?: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryCtaLabel?: string;
  secondaryCtaUrl?: string;
  imageId?: string;
  imageUrl?: string;
  videoUrl?: string;
  quoteAuthor?: string;
  quoteRole?: string;
  items?: Array<Record<string, unknown>>;
  blocks?: PortfolioSectionBlock[];
}

export interface PortfolioSection {
  id: string;
  type: PortfolioSectionType;
  enabled: boolean;
  order: number;
  title: string;
  subtitle?: string;
  layout?: PortfolioSectionLayout;
  animation?: PortfolioSectionAnimation;
  visualStyle?: PortfolioSectionVisualStyle;
  data: Record<string, unknown>;
}

export interface PortfolioFaviconConfig {
  mode: 'default' | 'preset' | 'custom';
  presetId?: string;
  customUrl?: string;
}

export type PortfolioNavbarStyle = 'floating' | 'floating-dock' | 'sticky' | 'static';
export type PortfolioNavbarSurface = 'glass' | 'solid' | 'minimal';
export type PortfolioNavbarRadius = 'pill' | 'rounded' | 'square';

export interface PortfolioNavbarItem {
  sectionId: string;
  label: string;
  hidden?: boolean;
}

export interface PortfolioNavbarCustomLink {
  id: string;
  label: string;
  href: string;
  openInNewTab?: boolean;
  hidden?: boolean;
}

export interface PortfolioNavbarConfig {
  enabled: boolean;
  style: PortfolioNavbarStyle;
  brandLabel?: string;
  showBrand?: boolean;
  showContactButton?: boolean;
  contactLabel?: string;
  surface?: PortfolioNavbarSurface;
  radius?: PortfolioNavbarRadius;
  showScrollSpy?: boolean;
  items: PortfolioNavbarItem[];
  customLinks?: PortfolioNavbarCustomLink[];
}

export interface PortfolioFooterConfig {
  eyebrow?: string;
  heading?: string;
  subtitle?: string;
  copyrightText?: string;
  showForm?: boolean;
  formSubmitLabel?: string;
  formNamePlaceholder?: string;
  formEmailPlaceholder?: string;
  formCompanyPlaceholder?: string;
  formSubjectPlaceholder?: string;
  formMessagePlaceholder?: string;
  formSecurityNote?: string;
}

export type PortfolioHeroVariant =
  | 'theme-default'
  | 'centered-arch'
  | 'editorial-glow'
  | 'geometric-circle'
  | 'glass-showcase';

export interface PortfolioData {
  schemaVersion?: number;
  themeId: PortfolioThemeId;
  heroVariant?: PortfolioHeroVariant;
  availabilityText: string;
  headline: string;
  subheadline: string;
  badgeLabel: string;
  quoteText: string;
  ctaPrimaryLabel: string;
  ctaSecondaryLabel: string;
  signatureName: string;
  valuesTicker: string[];
  stats: PortfolioStatItem[];
  services: PortfolioServiceItem[];
  experts: PortfolioExpertItem[];
  testimonials: PortfolioTestimonialItem[];
  projectMeta: Record<string, PortfolioProjectMeta>;
  galleryImages: PortfolioGalleryImage[];
  socialLinks: PortfolioSocialLinks;
  favicon?: PortfolioFaviconConfig;
  navbar?: PortfolioNavbarConfig;
  footer?: PortfolioFooterConfig;
  style?: PortfolioStyleConfig;
  motion?: PortfolioGlobalMotion;
  sections?: PortfolioSection[];
}

export interface AtsAnalysisResult {
  atsScore: number;
  cvScore: number;
  letterScore: number;
  alignmentScore: number;
  hasCoverLetter: boolean;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  cvKeywordsMatched: string[];
  letterKeywordsMatched: string[];
  missingKeywords: string[];
  cvRecommendations: string[];
  letterRecommendations: string[];
  recommendations: string[];
}

export type CoverLetterTone = 'formel' | 'moderne' | 'percutant' | 'academique';

export type CoverLetterStyle =
  | 'assorti-cv'
  | 'classique-francais'
  | 'executif-epure'
  | 'editorial-bicolonne'
  | 'crimson-chevron'
  | 'charcoal-crimson'
  | 'azure-frame'
  | 'apex-sunset'
  | 'lime-diagonal'
  | 'forest-capsule'
  | 'emerald-origami'
  | 'cyan-ribbon';

export type CoverLetterPresetId =
  | 'candidature-ciblee'
  | 'candidature-spontanee'
  | 'stage-premier-emploi'
  | 'evolution-impact';

export type LetterZoneKey =
  | 'sender'
  | 'date'
  | 'recipient'
  | 'object'
  | 'salutation'
  | 'hook'
  | 'valuePitch'
  | 'companyFit'
  | 'closing'
  | 'closingName'
  | `extra:${number}`;

export interface LetterZoneStyle {
  fontFamily?: string;
  fontSizePx?: number;
  lineHeight?: number;
  color?: string;
  backgroundColor?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  textTransform?: 'none' | 'uppercase';
  indent?: boolean;
}

export interface LetterPagePreferences {
  fontFamily?: string;
  marginPreset?: 'compact' | 'normal' | 'wide';
  paragraphGapPx?: number;
  blockGapPx?: number;
  bodyFontSizePx?: number;
  lineHeight?: number;
  defaultAlign?: 'left' | 'center' | 'right' | 'justify';
}

export interface CoverLetterDocument {
  id: string;
  docTitle: string;
  linkedCvId: string;
  templateId: string;
  accentOverride?: string;
  layoutStyle: CoverLetterStyle;
  tone: CoverLetterTone;
  updatedAt: string;
  sender: {
    fullName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    linkedin?: string;
  };
  recipient: {
    company: string;
    recipientName: string;
    recipientRole: string;
    companyAddress: string;
  };
  meta: {
    cityDate: string;
    objectLine: string;
    referenceCode?: string;
  };
  content: {
    salutation: string;
    hook: string;
    valuePitch: string;
    companyFit: string;
    extraParagraphs?: string[];
    closing: string;
    signatureName: string;
    showCursiveSignature?: boolean;
    hideSignatureBlock?: boolean;
  };
  zoneStyles?: Partial<Record<string, LetterZoneStyle>>;
  richZones?: Partial<Record<string, string>>;
  pagePrefs?: LetterPagePreferences;
}

export type JobApplicationStatus =
  | 'todo'
  | 'applied'
  | 'interview'
  | 'offer'
  | 'rejected';

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  location?: string;
  salary?: string;
  cvId: string;
  status: JobApplicationStatus;
  appliedAt: string;
  jobUrl?: string;
  notes?: string;
}

export type CVSectionKey =
  | 'profile'
  | 'experiences'
  | 'education'
  | 'skills'
  | 'languages'
  | 'certifications'
  | 'projects'
  | 'internships'
  | 'volunteering'
  | 'publications'
  | 'achievements'
  | 'interests'
  | 'references';

export interface CVExperience {
  id: string;
  role: string;
  company: string;
  location?: string;
  period: string;
  description: string;
}

export interface CVEducation {
  id: string;
  degree: string;
  school: string;
  year: string;
  details?: string;
}

export interface CVSkill {
  id: string;
  name: string;
  level: number; // 1 to 5
}

export interface CVLanguage {
  id: string;
  name: string;
  level: string;
}

export interface CVCertification {
  id: string;
  title: string;
  issuer: string;
  year: string;
}

export interface CVProject {
  id: string;
  title: string;
  role?: string;
  period?: string;
  description: string;
}

export interface CVDocument {
  id: string;
  docTitle: string;
  templateId: string;
  accentOverride?: string;
  updatedAt: string;
  personal: {
    fullName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    linkedin?: string;
    website?: string;
    photoDataUrl?: string;
    summary: string;
  };
  experiences: CVExperience[];
  education: CVEducation[];
  skills: CVSkill[];
  languages: CVLanguage[];
  certifications: CVCertification[];
  projects: CVProject[];
  internships: CVExperience[];
  volunteering: CVExperience[];
  publications: string[];
  achievements: string[];
  interests: string[];
  references: string;
  sectionOrder: CVSectionKey[];
  hiddenSections: CVSectionKey[];
  portfolioTheme?: PortfolioThemeId;
  portfolioData?: PortfolioData;
}

export interface CVTemplate {
  id: string;
  name: string;
  family: string;
  category: string;
  group: string;
  inspiration: string;
  style: string;
  color: { name: string; hex: string };
  photo: boolean;
  ats: number;
  premium: boolean;
  active?: boolean;
  order?: number;
  creditCost: number;
  layout:
    | 'swiss-split'
    | 'executive-single'
    | 'aside-left'
    | 'banner-bento'
    | 'editorial-serif'
    | 'aside-right'
    | string;
  headerPos: 'swiss' | 'executive' | 'aside' | 'bento' | 'editorial' | 'split' | string;
  heading: 'rule' | 'leftbar' | 'serif' | 'caps' | 'two-tone' | 'plain' | string;
  entry: 'timeline' | 'dates-right' | 'stacked' | 'card' | 'dates-col' | string;
  skills: 'badges' | 'tags' | 'taxonomy' | 'columns' | 'pills' | string;
  frame: string;
  aside: string[];
  vars: {
    accent: string;
    accent2: string;
    side: string;
    sideFg: string;
    page: string;
    font: string;
    radius: string;
    rule: string;
    asideW?: number;
    margin?: number;
    fs?: number;
    lh?: number;
  };
  supportedSections?: CVSectionKey[];
  desc: string;
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  role: 'utilisateur' | 'administrateur';
  isSuspended?: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface CreditTransaction {
  id: string;
  type: 'credit.signup' | 'credit.purchase' | 'credit.spend' | 'credit.refund';
  amount: number;
  label: string;
  createdAt: string;
  balanceAfter: number;
}

export interface CreditPack {
  id: string;
  credits: number;
  price: number;
  label: string;
}

export interface FedapayPaymentRecord {
  id: string;
  fedapayTxId: string;
  packId: string;
  credits: number;
  amountXof: number;
  currency: string;
  status: string;
  paymentMode?: string | null;
  creditedTxId?: string | null;
  failureReason?: string | null;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TalentAvailabilityStatus =
  | 'immediate'
  | 'under_1_month'
  | 'listening'
  | 'mission';

export type TalentWorkMode = 'onsite' | 'hybrid' | 'remote';

export interface OnlineCVRecord {
  id: string;
  cvId: string;
  slug: string;
  title: string;
  isPublic: boolean;
  showContact: boolean;
  allowPdfDownload: boolean;
  isOpenToWork: boolean;
  availabilityStatus: TalentAvailabilityStatus;
  preferredWorkModes: TalentWorkMode[];
  experienceYears: number | null;
  targetSector: string | null;
  salaryExpectation: string | null;
  viewsCount: number;
  lastViewedAt?: string | null;
  publishedAt: string;
  updatedAt: string;
}

export interface PublicTalentProfile {
  slug: string;
  fullName: string;
  title: string;
  location: string;
  summary: string;
  photoDataUrl?: string;
  skills: string[];
  languages: Array<{ name: string; level: string }>;
  experiences: Array<{
    role: string;
    company: string;
    location?: string;
    period: string;
    description: string;
  }>;
  education: Array<{
    degree: string;
    school: string;
    year: string;
  }>;
  availabilityStatus: TalentAvailabilityStatus;
  preferredWorkModes: TalentWorkMode[];
  experienceYears: number | null;
  targetSector: string | null;
  salaryExpectation: string | null;
  showContact: boolean;
  allowPdfDownload: boolean;
  viewsCount: number;
  updatedAt: string;
}

export interface TalentDirectoryFacets {
  sectors: Array<{ value: string; count: number }>;
  locations: Array<{ value: string; count: number }>;
  topSkills: Array<{ value: string; count: number }>;
  totalDirectoryProfiles: number;
  immediateCount: number;
}

export interface TalentDirectoryResponse {
  items: PublicTalentProfile[];
  total: number;
  limit: number;
  offset: number;
  facets: TalentDirectoryFacets;
}

export interface PublicOnlineCVPayload {
  slug: string;
  title: string;
  showContact: boolean;
  allowPdfDownload: boolean;
  viewsCount: number;
  publishedAt: string;
  updatedAt: string;
  snapshot: CVDocument;
}

export interface ImportedStructuredCvPayload {
  docTitle: string;
  personal: {
    fullName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    website: string;
    summary: string;
  };
  experiences: Omit<CVExperience, 'id'>[];
  education: Omit<CVEducation, 'id'>[];
  skills: Omit<CVSkill, 'id'>[];
  languages: Omit<CVLanguage, 'id'>[];
  certifications: Omit<CVCertification, 'id'>[];
  projects: Omit<CVProject, 'id'>[];
  internships: Omit<CVExperience, 'id'>[];
  volunteering: Omit<CVExperience, 'id'>[];
  publications: string[];
  achievements: string[];
  interests: string[];
  references: string;
}

export type McpTokenScope =
  | 'suite:read'
  | 'suite:write'
  | 'portfolio:read'
  | 'portfolio:write';

export interface McpTokenRecord {
  id: string;
  name: string;
  tokenPrefix: string;
  scopes: McpTokenScope[];
  lastUsedAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
}

export interface PortfolioRevisionRecord {
  id: string;
  onlineCvId: string;
  portfolioSlug: string;
  portfolioTitle: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface PortfolioRevisionMetaSnapshot {
  slug: string;
  title: string;
  isPublic: boolean;
  showContact: boolean;
  allowPdfDownload: boolean;
}

export interface PortfolioRevisionDetailRecord extends PortfolioRevisionRecord {
  previousSnapshot: CVDocument;
  previousMeta: PortfolioRevisionMetaSnapshot;
  isMcp: boolean;
}

export type OnlineCvEventType =
  | 'pdf_download'
  | 'email_click'
  | 'phone_click'
  | 'project_click'
  | 'social_click'
  | 'contact_submit';

export interface OnlineCvMessageRecord {
  id: string;
  onlineCvId: string;
  senderName: string;
  senderEmail: string;
  company?: string | null;
  subject?: string | null;
  message: string;
  isRead: boolean;
  source: string;
  createdAt: string;
}

export interface OnlineCvAnalytics {
  onlineCvId: string;
  days: number;
  totalViews: number;
  periodViews: number;
  totalClicks: number;
  totalMessages: number;
  unreadMessages: number;
  viewsByDay: Array<{ date: string; views: number; clicks: number }>;
  sources: Array<{ source: string; count: number }>;
  devices: Array<{ device: string; count: number }>;
  clicksByType: Array<{ type: string; count: number }>;
  topTargets: Array<{ label: string; type: string; count: number }>;
}

export interface AdminPlatformStatus {
  databaseConnected: boolean;
  smtpConfigured: boolean;
  fedapayConfigured: boolean;
  fedapayEnv: string;
  groqConfigured: boolean;
  geminiConfigured: boolean;
}

export interface AdminOverviewStats {
  totalUsers: number;
  adminUsers: number;
  suspendedUsers: number;
  verifiedUsers: number;
  totalCvs: number;
  totalCoverLetters: number;
  totalOnlineCvs: number;
  publicOnlineCvs: number;
  totalOnlineViews: number;
  totalApplications: number;
  totalMessages: number;
  unreadMessages: number;
  totalPaymentsApproved: number;
  totalRevenueXof: number;
  totalPaymentsPending: number;
  totalCreditsInCirculation: number;
  totalAiActions: number;
}

export interface AdminActivityPoint {
  date: string;
  users: number;
  cvs: number;
  revenueXof: number;
}

export interface AdminOverviewPayload {
  stats: AdminOverviewStats;
  activityByDay: AdminActivityPoint[];
  recentUsers: AdminUserRow[];
  recentPayments: AdminPaymentRow[];
  recentAuditLogs: AdminAuditLogRow[];
  platformStatus: AdminPlatformStatus;
}

export interface AdminUserRow {
  id: string;
  email: string;
  username?: string | null;
  fullName: string;
  role: 'utilisateur' | 'administrateur';
  emailVerified: boolean;
  isSuspended: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
  creditsBalance: number;
  cvsCount: number;
  lettersCount: number;
  onlineCvsCount: number;
  applicationsCount: number;
  totalSpentXof: number;
}

export interface AdminUserDetailPayload {
  user: AdminUserRow;
  cvs: Array<{ id: string; docTitle: string; templateId: string; updatedAt: string }>;
  letters: Array<{ id: string; docTitle: string; layoutStyle: string; updatedAt: string }>;
  onlineCvs: Array<{
    id: string;
    slug: string;
    title: string;
    isPublic: boolean;
    showContact: boolean;
    allowPdfDownload: boolean;
    viewsCount: number;
    updatedAt: string;
  }>;
  transactions: CreditTransaction[];
  payments: AdminPaymentRow[];
  applications: JobApplication[];
  aiUsage: Array<{
    id: string;
    actionType: string;
    studio: string;
    creditsSpent: number;
    label: string;
    createdAt: string;
  }>;
}

export interface AdminOnlineCvRow {
  id: string;
  cvId: string;
  userId: string;
  ownerName: string;
  ownerEmail: string;
  slug: string;
  title: string;
  isPublic: boolean;
  showContact: boolean;
  allowPdfDownload: boolean;
  viewsCount: number;
  messagesCount: number;
  lastViewedAt?: string | null;
  publishedAt: string;
  updatedAt: string;
}

export interface AdminPaymentRow {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  fedapayTxId: string;
  packId: string;
  credits: number;
  amountXof: number;
  currency: string;
  status: string;
  paymentMode?: string | null;
  creditedTxId?: string | null;
  failureReason?: string | null;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminMessageRow {
  id: string;
  onlineCvId: string;
  onlineCvSlug: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  senderName: string;
  senderEmail: string;
  company?: string | null;
  subject?: string | null;
  message: string;
  isRead: boolean;
  source: string;
  createdAt: string;
}

export interface AdminAuditLogRow {
  id: string;
  adminUserId?: string | null;
  adminName: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface AdminAiUsageRow {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  actionType: string;
  studio: string;
  creditsSpent: number;
  label: string;
  cvId?: string | null;
  createdAt: string;
}

