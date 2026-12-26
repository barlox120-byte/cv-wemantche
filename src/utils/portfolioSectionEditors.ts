import {
  CVDocument,
  PortfolioData,
  PortfolioSection,
} from '../types/wemantche';

export type EditableRecord = Record<string, unknown>;

/**
 * Retourne les éléments réellement affichés d’une section afin que l’éditeur
 * montre toujours le contenu visible (même quand la section s’appuie encore
 * sur les données par défaut du CV ou du portfolio).
 * Dès qu’une section est marquée `managed: true`, sa liste `items` fait foi
 * même si elle est vide (permettant de tout supprimer proprement).
 */
export function getEffectiveSectionItems(
  section: PortfolioSection | null | undefined,
  cv: CVDocument,
  data: PortfolioData
): EditableRecord[] {
  if (!section) return [];
  const rawItems = section.data?.items;
  const isManaged = section.data?.managed === true;

  if (Array.isArray(rawItems) && (isManaged || rawItems.length > 0)) {
    return rawItems as EditableRecord[];
  }

  switch (section.type) {
    case 'experience':
      return (cv.experiences || []).map((e) => ({
        id: e.id,
        role: e.role,
        company: e.company,
        location: e.location || '',
        period: e.period,
        description: e.description,
      }));
    case 'skills':
      return (cv.skills || []).map((s) => ({
        id: s.id,
        name: s.name,
        level: s.level,
      }));
    case 'education':
      return (cv.education || []).map((ed) => ({
        id: ed.id,
        degree: ed.degree,
        school: ed.school,
        year: ed.year,
        details: ed.details || '',
      }));
    case 'stats':
      return (data.stats || []).map((st) => ({ ...st })) as EditableRecord[];
    case 'services':
      return (data.services || []).map((sr) => ({ ...sr })) as EditableRecord[];
    case 'team': {
      if ((data.experts || []).length > 0) {
        return (data.experts || []).map((ex) => ({ ...ex })) as EditableRecord[];
      }
      return (cv.experiences || []).slice(0, 8).map((exp) => ({
        id: exp.id,
        name: exp.company,
        role: exp.role,
        bio: `${exp.period}${exp.description ? ` — ${exp.description}` : ''}`,
        imageId: '',
      }));
    }
    case 'testimonials': {
      if ((data.testimonials || []).length > 0) {
        return (data.testimonials || []).map((tm) => ({ ...tm })) as EditableRecord[];
      }
      return (cv.achievements || []).slice(0, 8).map((ach, idx) => ({
        id: `ach-${idx}`,
        author: `Réalisation ${idx + 1}`,
        role: cv.personal.title || 'Résultat clé',
        company: cv.personal.fullName || '',
        quote: ach,
        rating: 5,
      }));
    }
    case 'gallery':
      return (data.galleryImages || []).slice(0, 12).map((img) => ({
        id: img.id,
        title: img.label,
        imageUrl: img.url,
        imageId: img.id,
        description: '',
      }));
    default:
      return [];
  }
}

export function getEffectiveAboutContent(
  section: PortfolioSection | null | undefined,
  cv: CVDocument,
  data: PortfolioData
): { body: string; bullets: string[] } {
  const isManaged = section?.data?.managed === true;
  const rawBody = typeof section?.data?.body === 'string' ? section.data.body : undefined;
  const rawBullets = Array.isArray(section?.data?.bullets)
    ? (section.data.bullets as unknown[]).filter((b): b is string => typeof b === 'string')
    : undefined;

  const body =
    isManaged && rawBody !== undefined
      ? rawBody
      : rawBody && rawBody.trim()
        ? rawBody
        : data.subheadline || cv.personal.summary || '';

  const bullets =
    isManaged && rawBullets !== undefined
      ? rawBullets
      : rawBullets && rawBullets.length > 0
        ? rawBullets
        : (cv.skills || [])
            .slice(0, 12)
            .map((s) => s.name)
            .filter(Boolean);

  return { body, bullets };
}

export function getEffectiveMarqueeWords(
  section: PortfolioSection | null | undefined,
  data: PortfolioData
): string[] {
  const isManaged = section?.data?.managed === true;
  const rawBadges = section?.data?.badges;
  if (Array.isArray(rawBadges) && (isManaged || rawBadges.length > 0)) {
    return rawBadges.filter((b): b is string => typeof b === 'string');
  }
  const rawItems = section?.data?.items;
  if (Array.isArray(rawItems) && rawItems.length > 0) {
    return rawItems
      .map((it) => {
        const rec = it as EditableRecord;
        return String(rec.title || rec.label || rec.name || '').trim();
      })
      .filter(Boolean);
  }
  return Array.isArray(data.valuesTicker) ? data.valuesTicker : [];
}

export function moveItemInArray<T>(
  items: T[],
  index: number,
  direction: 'up' | 'down'
): T[] {
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return items;
  }
  const next = items.slice();
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

export function parseMultilineList(raw: string): string[] {
  return String(raw || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function buildManagedItemsPatch(items: EditableRecord[]): EditableRecord {
  return {
    items,
    managed: true,
  };
}
