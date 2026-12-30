import {
  CVDocument,
  OnlineCVRecord,
  PortfolioRevisionDetailRecord,
  PortfolioRevisionMetaSnapshot,
} from '../types/wemantche';
import { PORTFOLIO_TEMPLATES, resolvePortfolioTheme } from '../data/portfolioTemplates';

export interface RevisionDiffItem {
  key: string;
  label: string;
  tone: 'added' | 'removed' | 'changed' | 'meta';
}

export interface RevisionSummaryStats {
  shortHash: string;
  versionNumber: number;
  relativeTime: string;
  sourceLabel: string;
  sourceKind: 'dashboard' | 'rollback' | 'mcp' | 'commit';
  diffsFromCurrent: RevisionDiffItem[];
  isIdenticalToCurrent: boolean;
}

/**
 * Derive a deterministic 7-char Git-style short hash from a revision UUID.
 */
export function getShortRevisionHash(id: string): string {
  const clean = String(id || '').replace(/[^a-f0-9]/gi, '').toLowerCase();
  if (clean.length >= 7) return clean.slice(0, 7);
  let hash = 2166136261;
  const raw = String(id || 'rev');
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(7, '0').slice(0, 7);
}

/**
 * Human-readable relative date in French.
 */
export function formatRelativeRevisionTime(isoDate: string, nowMs = Date.now()): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return 'Date inconnue';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'À l’instant';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Il y a ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hier';
  if (diffDays < 30) return `Il y a ${diffDays} j`;
  return new Date(ts).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getThemeName(doc: CVDocument | null | undefined): string {
  if (!doc) return '—';
  const id = resolvePortfolioTheme(doc);
  return PORTFOLIO_TEMPLATES.find((t) => t.id === id)?.name || id;
}

function countActiveSections(doc: CVDocument | null | undefined): number {
  const sections = doc?.portfolioData?.sections;
  if (!Array.isArray(sections)) return 0;
  return sections.filter((s) => s.enabled !== false).length;
}

function countItems(arr: unknown): number {
  return Array.isArray(arr) ? arr.length : 0;
}

/**
 * Compute concise, human-readable differences when comparing a saved revision
 * against the current live online CV state (HEAD).
 * Positive/added wording explains what the CURRENT version has vs this old snapshot,
 * or what will change if you restore this old snapshot.
 * Here items describe differences between `rev` and `current` so the user sees
 * immediately whether restoring `rev` changes theme, content, sections, or link.
 */
export function computeRevisionDiffs(
  revSnapshot: CVDocument | null | undefined,
  revMeta: PortfolioRevisionMetaSnapshot,
  currentSnapshot: CVDocument | null | undefined,
  currentMeta: Pick<
    OnlineCVRecord,
    'slug' | 'title' | 'isPublic' | 'showContact' | 'allowPdfDownload'
  > | null
): RevisionDiffItem[] {
  const diffs: RevisionDiffItem[] = [];
  if (!revSnapshot || !currentSnapshot) return diffs;

  // Theme
  const revTheme = resolvePortfolioTheme(revSnapshot);
  const curTheme = resolvePortfolioTheme(currentSnapshot);
  if (revTheme !== curTheme) {
    diffs.push({
      key: 'theme',
      label: `Modèle : ${getThemeName(revSnapshot)}`,
      tone: 'changed',
    });
  }

  // Headline / title
  const revHeadline = String(revSnapshot.portfolioData?.headline || revSnapshot.personal?.title || '').trim();
  const curHeadline = String(currentSnapshot.portfolioData?.headline || currentSnapshot.personal?.title || '').trim();
  if (revHeadline !== curHeadline) {
    diffs.push({ key: 'headline', label: 'Titre modifié', tone: 'changed' });
  }

  // Full name / summary
  const revName = String(revSnapshot.personal?.fullName || '').trim();
  const curName = String(currentSnapshot.personal?.fullName || '').trim();
  const revSummary = String(revSnapshot.personal?.summary || '').trim();
  const curSummary = String(currentSnapshot.personal?.summary || '').trim();
  if (revName !== curName || revSummary !== curSummary) {
    diffs.push({ key: 'identity', label: 'Profil modifié', tone: 'changed' });
  }

  // Sections count & order
  const revSecCount = countActiveSections(revSnapshot);
  const curSecCount = countActiveSections(currentSnapshot);
  if (revSecCount !== curSecCount) {
    const delta = revSecCount - curSecCount;
    diffs.push({
      key: 'sections',
      label:
        delta > 0
          ? `+${delta} section${delta > 1 ? 's' : ''}`
          : `${delta} section${Math.abs(delta) > 1 ? 's' : ''}`,
      tone: delta > 0 ? 'added' : 'removed',
    });
  } else {
    const revOrder = (revSnapshot.portfolioData?.sections || [])
      .filter((s) => s.enabled !== false)
      .map((s) => `${s.id}:${s.title}:${s.order}`)
      .join('|');
    const curOrder = (currentSnapshot.portfolioData?.sections || [])
      .filter((s) => s.enabled !== false)
      .map((s) => `${s.id}:${s.title}:${s.order}`)
      .join('|');
    if (revOrder !== curOrder) {
      diffs.push({ key: 'sections-order', label: 'Sections modifiées', tone: 'changed' });
    }
  }

  // Key CV collections
  const expDelta = countItems(revSnapshot.experiences) - countItems(currentSnapshot.experiences);
  if (expDelta !== 0) {
    diffs.push({
      key: 'exp',
      label: `${expDelta > 0 ? '+' : ''}${expDelta} expérience${Math.abs(expDelta) > 1 ? 's' : ''}`,
      tone: expDelta > 0 ? 'added' : 'removed',
    });
  }
  const projDelta = countItems(revSnapshot.projects) - countItems(currentSnapshot.projects);
  if (projDelta !== 0) {
    diffs.push({
      key: 'proj',
      label: `${projDelta > 0 ? '+' : ''}${projDelta} projet${Math.abs(projDelta) > 1 ? 's' : ''}`,
      tone: projDelta > 0 ? 'added' : 'removed',
    });
  }
  const skillDelta = countItems(revSnapshot.skills) - countItems(currentSnapshot.skills);
  if (skillDelta !== 0) {
    diffs.push({
      key: 'skill',
      label: `${skillDelta > 0 ? '+' : ''}${skillDelta} compétence${Math.abs(skillDelta) > 1 ? 's' : ''}`,
      tone: skillDelta > 0 ? 'added' : 'removed',
    });
  }

  // Design accent / color mode
  const revAccent = revSnapshot.portfolioData?.style?.accentColor || '';
  const curAccent = currentSnapshot.portfolioData?.style?.accentColor || '';
  const revMode = revSnapshot.portfolioData?.style?.colorMode || '';
  const curMode = currentSnapshot.portfolioData?.style?.colorMode || '';
  if (revAccent !== curAccent || revMode !== curMode) {
    diffs.push({ key: 'style', label: 'Couleurs modifiées', tone: 'changed' });
  }

  // Metadata changes
  if (currentMeta) {
    if (revMeta.slug && revMeta.slug !== currentMeta.slug) {
      diffs.push({ key: 'slug', label: `Lien : ${revMeta.slug}`, tone: 'meta' });
    }
    if (revMeta.isPublic !== currentMeta.isPublic) {
      diffs.push({
        key: 'visibility',
        label: revMeta.isPublic ? 'État : Public' : 'État : Privé',
        tone: 'meta',
      });
    }
    if (revMeta.showContact !== currentMeta.showContact) {
      diffs.push({
        key: 'contact',
        label: revMeta.showContact ? 'Contact visible' : 'Contact masqué',
        tone: 'meta',
      });
    }
  }

  // Deep fallback if JSON differs inside free blocks / services / testimonials / etc.
  if (diffs.length === 0) {
    try {
      const a = JSON.stringify({
        p: revSnapshot.portfolioData,
        e: revSnapshot.experiences,
        f: revSnapshot.education,
        s: revSnapshot.skills,
        pr: revSnapshot.projects,
        l: revSnapshot.languages,
        pe: revSnapshot.personal,
      });
      const b = JSON.stringify({
        p: currentSnapshot.portfolioData,
        e: currentSnapshot.experiences,
        f: currentSnapshot.education,
        s: currentSnapshot.skills,
        pr: currentSnapshot.projects,
        l: currentSnapshot.languages,
        pe: currentSnapshot.personal,
      });
      if (a !== b) {
        diffs.push({ key: 'content', label: 'Contenu mis à jour', tone: 'changed' });
      }
    } catch {
      // ignore circular structures
    }
  }

  return diffs;
}

export function classifyRevisionSource(rev: PortfolioRevisionDetailRecord): {
  label: string;
  kind: 'dashboard' | 'rollback' | 'mcp' | 'commit';
} {
  if (rev.action === 'rollback_portfolio_revision') {
    return { label: 'Restauration', kind: 'rollback' };
  }
  if (rev.action === 'dashboard.commit') {
    return { label: 'Point nommé', kind: 'commit' };
  }
  if (rev.isMcp) {
    return { label: 'Studio AI', kind: 'mcp' };
  }
  return { label: 'Tableau de bord', kind: 'dashboard' };
}

export function buildRevisionViewMeta(
  rev: PortfolioRevisionDetailRecord,
  indexInDescList: number,
  totalCount: number,
  currentSnapshot: CVDocument | null | undefined,
  currentMeta: Pick<
    OnlineCVRecord,
    'slug' | 'title' | 'isPublic' | 'showContact' | 'allowPdfDownload'
  > | null,
  nowMs = Date.now()
): RevisionSummaryStats {
  const source = classifyRevisionSource(rev);
  const diffsFromCurrent = computeRevisionDiffs(
    rev.previousSnapshot,
    rev.previousMeta,
    currentSnapshot,
    currentMeta
  );
  return {
    shortHash: getShortRevisionHash(rev.id),
    versionNumber: Math.max(1, totalCount - indexInDescList),
    relativeTime: formatRelativeRevisionTime(rev.createdAt, nowMs),
    sourceLabel: source.label,
    sourceKind: source.kind,
    diffsFromCurrent,
    isIdenticalToCurrent: diffsFromCurrent.length === 0,
  };
}
