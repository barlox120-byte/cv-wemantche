import {
  OnlineCvEventType,
  PortfolioNavbarConfig,
  PortfolioNavbarCustomLink,
  PortfolioNavbarItem,
  PortfolioNavbarRadius,
  PortfolioNavbarStyle,
  PortfolioNavbarSurface,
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
  'floating',
  'floating-dock',
  'sticky',
  'static',
]);

export const ALLOWED_NAVBAR_SURFACES: ReadonlySet<PortfolioNavbarSurface> = new Set([
  'glass',
  'solid',
  'minimal',
]);

export const ALLOWED_NAVBAR_RADII: ReadonlySet<PortfolioNavbarRadius> = new Set([
  'pill',
  'rounded',
  'square',
]);

export const MAX_NAVBAR_CUSTOM_LINKS = 4;

export const ALLOWED_ONLINE_CV_EVENT_TYPES: ReadonlySet<OnlineCvEventType> = new Set([
  'pdf_download',
  'email_click',
  'phone_click',
  'project_click',
  'social_click',
  'contact_submit',
]);

export function sanitizeNavbarHref(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s || s.length > 320) return '';
  if (/[\u0000-\u001F\u007F]/.test(s)) return '';
  if (/^#[a-zA-Z0-9_-]{1,80}$/.test(s)) return s;
  if (/^mailto:[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/i.test(s)) return s;
  if (/^tel:\+?[0-9().\s-]{4,30}$/i.test(s)) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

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
  const rawStyle = typeof obj.style === 'string' ? obj.style.trim().toLowerCase() : 'floating';
  const style: PortfolioNavbarStyle = ALLOWED_NAVBAR_STYLES.has(rawStyle as PortfolioNavbarStyle)
    ? (rawStyle as PortfolioNavbarStyle)
    : 'floating';
  const rawSurface = typeof obj.surface === 'string' ? obj.surface.trim().toLowerCase() : 'glass';
  const surface: PortfolioNavbarSurface = ALLOWED_NAVBAR_SURFACES.has(
    rawSurface as PortfolioNavbarSurface
  )
    ? (rawSurface as PortfolioNavbarSurface)
    : 'glass';
  const rawRadius = typeof obj.radius === 'string' ? obj.radius.trim().toLowerCase() : 'pill';
  const radius: PortfolioNavbarRadius = ALLOWED_NAVBAR_RADII.has(rawRadius as PortfolioNavbarRadius)
    ? (rawRadius as PortfolioNavbarRadius)
    : 'pill';
  const showBrand = typeof obj.showBrand === 'boolean' ? obj.showBrand : true;
  const rawBrandLabel = typeof obj.brandLabel === 'string' ? obj.brandLabel.trim() : '';
  const brandLabel = rawBrandLabel ? rawBrandLabel.slice(0, 32) : undefined;
  const showContactButton = typeof obj.showContactButton === 'boolean' ? obj.showContactButton : true;
  const rawContactLabel = typeof obj.contactLabel === 'string' ? obj.contactLabel.trim() : '';
  const contactLabel = rawContactLabel ? rawContactLabel.slice(0, 28) : 'Contact';
  const showScrollSpy = typeof obj.showScrollSpy === 'boolean' ? obj.showScrollSpy : true;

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

  const customLinks: PortfolioNavbarCustomLink[] = [];
  const seenCustom = new Set<string>();
  if (Array.isArray(obj.customLinks)) {
    for (const entry of obj.customLinks) {
      if (customLinks.length >= MAX_NAVBAR_CUSTOM_LINKS) break;
      if (!entry || typeof entry !== 'object') continue;
      const linkObj = entry as Record<string, unknown>;
      const label = typeof linkObj.label === 'string' ? linkObj.label.trim().slice(0, 28) : '';
      const href = sanitizeNavbarHref(linkObj.href);
      if (!label || !href) continue;
      const rawId = typeof linkObj.id === 'string' ? linkObj.id.trim() : '';
      const safeId =
        rawId && /^[a-zA-Z0-9_-]{2,48}$/.test(rawId) && !seenCustom.has(rawId)
          ? rawId
          : `custom-${customLinks.length + 1}`;
      seenCustom.add(safeId);
      const isExternal = /^https?:\/\//i.test(href);
      customLinks.push({
        id: safeId,
        label,
        href,
        openInNewTab:
          typeof linkObj.openInNewTab === 'boolean' ? linkObj.openInNewTab : isExternal,
        hidden: Boolean(linkObj.hidden),
      });
    }
  }

  return {
    enabled,
    style,
    ...(brandLabel ? { brandLabel } : {}),
    showBrand,
    showContactButton,
    contactLabel,
    surface,
    radius,
    showScrollSpy,
    items,
    customLinks,
  };
}

export function getDefaultNavbarConfig(sections: PortfolioSection[]): PortfolioNavbarConfig {
  return normalizeNavbarConfig(
    {
      enabled: true,
      style: 'floating',
      showBrand: true,
      showContactButton: true,
      contactLabel: 'Contact',
      surface: 'glass',
      radius: 'pill',
      showScrollSpy: true,
      customLinks: [],
    },
    sections
  );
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

export function resolveNavbarCustomLinks(
  navbar: PortfolioNavbarConfig | undefined,
  sections: PortfolioSection[]
): PortfolioNavbarCustomLink[] {
  const config = normalizeNavbarConfig(navbar, sections);
  if (!config.enabled) return [];
  return (config.customLinks || []).filter((link) => !link.hidden && Boolean(sanitizeNavbarHref(link.href)));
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
