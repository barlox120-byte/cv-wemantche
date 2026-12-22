import {
  OnlineCvEventType,
  PortfolioNavbarConfig,
  PortfolioNavbarItem,
  PortfolioNavbarStyle,
  PortfolioSection,
  PortfolioSectionType,
} from '../types/wemantche';

const DEFAULT_NAV_LABELS: Partial<Record<PortfolioSectionType, string>> = {
  stats: 'Chiffres',
  about: 'À propos',
  services: 'Services',
  projects: 'Projets',
  skills: 'Compétences',
  experience: 'Parcours',
  education: 'Formation',
  team: 'Équipe',
  testimonials: 'Témoignages',
  faq: 'FAQ',
  awards: 'Distinctions',
  pricing: 'Offres',
  timeline: 'Étapes',
  process: 'Méthode',
  cta: 'Action',
  quote: 'Citation',
  gallery: 'Galerie',
  marquee: 'Valeurs',
  comparison: 'Comparatif',
  metrics: 'Indicateurs',
  highlights: 'Points forts',
  video: 'Vidéo',
};

export const ALLOWED_NAVBAR_STYLES: ReadonlySet<PortfolioNavbarStyle> = new Set([
  'sticky',
  'floating',
  'static',
]);

export const ALLOWED_ONLINE_CV_EVENT_TYPES: ReadonlySet<OnlineCvEventType> = new Set([
  'pdf_download',
  'email_click',
  'phone_click',
  'project_click',
  'social_click',
  'contact_submit',
]);

export function getDefaultSectionNavLabel(section: PortfolioSection): string {
  return (
    DEFAULT_NAV_LABELS[section.type] ||
    section.title?.trim().slice(0, 32) ||
    'Section'
  );
}

export function normalizeNavbarConfig(
  raw: unknown,
  sections: PortfolioSection[]
): PortfolioNavbarConfig {
  const safeSections = Array.isArray(sections) ? sections : [];
  const sectionById = new Map<string, PortfolioSection>();
  for (const s of safeSections) {
    if (s && typeof s.id === 'string' && s.id.trim()) {
      sectionById.set(s.id, s);
    }
  }

  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;
  const rawStyle = typeof obj.style === 'string' ? obj.style.trim().toLowerCase() : 'sticky';
  const style: PortfolioNavbarStyle = ALLOWED_NAVBAR_STYLES.has(rawStyle as PortfolioNavbarStyle)
    ? (rawStyle as PortfolioNavbarStyle)
    : 'sticky';
  const showBrand = typeof obj.showBrand === 'boolean' ? obj.showBrand : true;
  const showContactButton = typeof obj.showContactButton === 'boolean' ? obj.showContactButton : true;
  const rawContactLabel = typeof obj.contactLabel === 'string' ? obj.contactLabel.trim() : '';
  const contactLabel = rawContactLabel ? rawContactLabel.slice(0, 28) : 'Contact';

  const items: PortfolioNavbarItem[] = [];
  const seen = new Set<string>();

  if (Array.isArray(obj.items)) {
    for (const entry of obj.items) {
      if (!entry || typeof entry !== 'object') continue;
      const itemObj = entry as Record<string, unknown>;
      const sectionId = typeof itemObj.sectionId === 'string' ? itemObj.sectionId.trim() : '';
      if (!sectionId || seen.has(sectionId) || !sectionById.has(sectionId)) continue;
      seen.add(sectionId);
      const sec = sectionById.get(sectionId)!;
      const rawLabel = typeof itemObj.label === 'string' ? itemObj.label.trim() : '';
      items.push({
        sectionId,
        label: (rawLabel || getDefaultSectionNavLabel(sec)).slice(0, 32),
        hidden: Boolean(itemObj.hidden),
      });
    }
  }

  // Append sections that are not yet tracked in navbar.items
  const orderedSections = [...safeSections].sort((a, b) => a.order - b.order);
  const autoVisibleTypes = new Set<PortfolioSectionType>([
    'about',
    'services',
    'projects',
    'experience',
    'skills',
    'education',
    'team',
    'testimonials',
    'stats',
  ]);
  for (const sec of orderedSections) {
    if (!sec?.id || seen.has(sec.id)) continue;
    seen.add(sec.id);
    items.push({
      sectionId: sec.id,
      label: getDefaultSectionNavLabel(sec).slice(0, 32),
      hidden: !autoVisibleTypes.has(sec.type),
    });
  }

  return {
    enabled,
    style,
    showBrand,
    showContactButton,
    contactLabel,
    items,
  };
}

export function resolveNavbarLinks(
  navbar: PortfolioNavbarConfig | undefined,
  sections: PortfolioSection[],
  maxItems = 8
): Array<{ id: string; targetId: string; label: string }> {
  const safeSections = Array.isArray(sections) ? sections : [];
  const enabledSectionIds = new Set(
    safeSections.filter((s) => s && s.enabled).map((s) => s.id)
  );
  const config = normalizeNavbarConfig(navbar, safeSections);
  if (!config.enabled) return [];

  const links: Array<{ id: string; targetId: string; label: string }> = [];
  for (const item of config.items) {
    if (links.length >= maxItems) break;
    if (item.hidden) continue;
    if (!enabledSectionIds.has(item.sectionId)) continue;
    links.push({
      id: item.sectionId,
      targetId: `pf-sec-${item.sectionId}`,
      label: item.label,
    });
  }
  return links;
}

export function classifyTrafficSource(
  explicitSource?: string | null,
  referrer?: string | null
): string {
  const cleanExplicit = String(explicitSource || '').trim().toLowerCase();
  if (cleanExplicit) {
    if (cleanExplicit === 'qr' || cleanExplicit.includes('qrcode') || cleanExplicit.includes('qr-code')) return 'qr';
    if (cleanExplicit.includes('linkedin')) return 'linkedin';
    if (cleanExplicit.includes('mail') || cleanExplicit.includes('email') || cleanExplicit.includes('newsletter')) return 'email';
    if (cleanExplicit.includes('whatsapp') || cleanExplicit === 'wa') return 'whatsapp';
    if (cleanExplicit.includes('twitter') || cleanExplicit === 'x' || cleanExplicit.includes('x.com')) return 'twitter';
    if (cleanExplicit.includes('facebook') || cleanExplicit === 'fb') return 'facebook';
    if (cleanExplicit.includes('instagram') || cleanExplicit === 'ig') return 'instagram';
    if (cleanExplicit.includes('github')) return 'github';
    if (cleanExplicit.includes('google') || cleanExplicit.includes('bing') || cleanExplicit.includes('duckduckgo')) return 'google';
    if (cleanExplicit === 'direct') return 'direct';
    return 'other';
  }

  const ref = String(referrer || '').trim().toLowerCase();
  if (!ref) return 'direct';
  if (ref.includes('linkedin.com') || ref.includes('lnkd.in')) return 'linkedin';
  if (ref.includes('google.') || ref.includes('bing.com') || ref.includes('duckduckgo.com')) return 'google';
  if (ref.includes('t.co/') || ref.includes('twitter.com') || ref.includes('x.com')) return 'twitter';
  if (ref.includes('whatsapp.com') || ref.includes('wa.me')) return 'whatsapp';
  if (ref.includes('facebook.com') || ref.includes('fb.com')) return 'facebook';
  if (ref.includes('instagram.com')) return 'instagram';
  if (ref.includes('github.com')) return 'github';
  if (ref.includes('mail.') || ref.includes('outlook.') || ref.includes('gmail.')) return 'email';
  return 'other';
}

export function formatSourceLabel(source: string): string {
  switch (source) {
    case 'direct':
      return 'Accès direct';
    case 'linkedin':
      return 'LinkedIn';
    case 'qr':
      return 'QR Code';
    case 'email':
      return 'E-mail';
    case 'whatsapp':
      return 'WhatsApp';
    case 'google':
      return 'Moteurs de recherche';
    case 'twitter':
      return 'X / Twitter';
    case 'facebook':
      return 'Facebook';
    case 'instagram':
      return 'Instagram';
    case 'github':
      return 'GitHub';
    default:
      return 'Autres sites';
  }
}

export function formatEventTypeLabel(type: string): string {
  switch (type) {
    case 'pdf_download':
      return 'Téléchargement PDF';
    case 'email_click':
      return 'Clic e-mail';
    case 'phone_click':
      return 'Clic téléphone';
    case 'project_click':
      return 'Clic projet';
    case 'social_click':
      return 'Clic réseau social';
    case 'contact_submit':
      return 'Message envoyé';
    default:
      return 'Interaction';
  }
}
