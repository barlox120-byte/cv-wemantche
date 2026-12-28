import type { AppRoute, DashboardTab, StudioSubTab } from '../types/wemantche';

export type LegalTabSlug = 'mentions' | 'cgu' | 'cgv' | 'confidentialite';

export interface PersistedNavState {
  route: AppRoute;
  dashboardTab: DashboardTab;
  studioSubTab: StudioSubTab;
  legalTab?: LegalTabSlug;
}

export const NAV_STORAGE_KEY = 'wmcv.v3.last_nav';

export const RESTORABLE_ROUTES = new Set<AppRoute>([
  'home',
  'templates',
  'talents',
  'workspace',
  'studio',
  'login',
  'legal',
]);

export const VALID_DASHBOARD_TABS = new Set<DashboardTab>([
  'overview',
  'ai-studio',
  'studio',
  'letter',
  'ats',
  'documents',
  'online-cv',
  'applications',
  'credits',
  'settings',
  'admin',
]);

export const VALID_STUDIO_SUB_TABS = new Set<StudioSubTab>(['editor', 'ats', 'interview']);

export const VALID_LEGAL_TABS = new Set<LegalTabSlug>([
  'mentions',
  'cgu',
  'cgv',
  'confidentialite',
]);

/**
 * Parses hash routes starting with "#/" (ignoring in-page anchors like "#pf-hero" or "#accueil").
 */
export function parseNavHash(hash: string): Partial<PersistedNavState> | null {
  const raw = (hash || '').trim();
  if (!raw.startsWith('#/')) return null;

  const path = raw.slice(2).replace(/\/+$/, '').toLowerCase();
  if (!path) {
    return { route: 'home' };
  }

  const segments = path.split('/').filter(Boolean);
  const first = segments[0];

  if (first === 'home') {
    return { route: 'home' };
  }
  if (first === 'templates') {
    return { route: 'templates' };
  }
  if (first === 'talents') {
    return { route: 'talents' };
  }
  if (first === 'login') {
    return { route: 'login' };
  }
  if (first === 'legal') {
    const maybeTab = segments[1] as LegalTabSlug | undefined;
    return {
      route: 'legal',
      legalTab: maybeTab && VALID_LEGAL_TABS.has(maybeTab) ? maybeTab : 'mentions',
    };
  }
  if (first === 'studio') {
    const maybeSub = segments[1] as StudioSubTab | undefined;
    return {
      route: 'workspace',
      dashboardTab: 'studio',
      studioSubTab: maybeSub && VALID_STUDIO_SUB_TABS.has(maybeSub) ? maybeSub : 'editor',
    };
  }
  if (first === 'workspace') {
    const maybeTab = segments[1] as DashboardTab | undefined;
    if (maybeTab && VALID_DASHBOARD_TABS.has(maybeTab)) {
      const maybeSub = segments[2] as StudioSubTab | undefined;
      return {
        route: 'workspace',
        dashboardTab: maybeTab,
        studioSubTab:
          maybeTab === 'studio' && maybeSub && VALID_STUDIO_SUB_TABS.has(maybeSub)
            ? maybeSub
            : 'editor',
      };
    }
    return { route: 'workspace' };
  }

  return null;
}

/**
 * Formats the current route/tab state into a safe hash fragment (empty string for home).
 */
export function formatNavHash(state: PersistedNavState): string {
  switch (state.route) {
    case 'home':
      return '';
    case 'templates':
      return '#/templates';
    case 'talents':
      return '#/talents';
    case 'login':
      return '#/login';
    case 'legal':
      return state.legalTab && state.legalTab !== 'mentions'
        ? `#/legal/${state.legalTab}`
        : '#/legal';
    case 'studio':
      return state.studioSubTab === 'interview'
        ? '#/workspace/studio/interview'
        : '#/workspace/studio';
    case 'workspace': {
      const tab = VALID_DASHBOARD_TABS.has(state.dashboardTab)
        ? state.dashboardTab
        : 'overview';
      if (tab === 'studio' && state.studioSubTab === 'interview') {
        return '#/workspace/studio/interview';
      }
      return `#/workspace/${tab}`;
    }
    default:
      return '';
  }
}

export function loadPersistedNav(): Partial<PersistedNavState> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(NAV_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedNavState>;
    if (!parsed || typeof parsed !== 'object') return null;

    const result: Partial<PersistedNavState> = {};
    if (typeof parsed.route === 'string' && RESTORABLE_ROUTES.has(parsed.route as AppRoute)) {
      result.route = parsed.route as AppRoute;
    }
    if (
      typeof parsed.dashboardTab === 'string' &&
      VALID_DASHBOARD_TABS.has(parsed.dashboardTab as DashboardTab)
    ) {
      result.dashboardTab = parsed.dashboardTab as DashboardTab;
    }
    if (
      typeof parsed.studioSubTab === 'string' &&
      VALID_STUDIO_SUB_TABS.has(parsed.studioSubTab as StudioSubTab)
    ) {
      result.studioSubTab = parsed.studioSubTab as StudioSubTab;
    }
    if (
      typeof parsed.legalTab === 'string' &&
      VALID_LEGAL_TABS.has(parsed.legalTab as LegalTabSlug)
    ) {
      result.legalTab = parsed.legalTab as LegalTabSlug;
    }
    return Object.keys(result).length > 0 ? result : null;
  } catch {
    return null;
  }
}

export function savePersistedNav(state: PersistedNavState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
