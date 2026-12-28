import type { AgentMessage } from './StudioAgentPanel';

export interface StudioThreadContext {
  cvId?: string;
  letterId?: string;
  portfolioId?: string;
}

export interface StudioThread {
  id: string;
  title: string;
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
  messages: AgentMessage[];
  context?: StudioThreadContext;
}

export type ThreadTimeBucket = 'pinned' | 'today' | 'yesterday' | 'week' | 'older';

export interface ThreadGroup {
  bucket: ThreadTimeBucket;
  label: string;
  items: StudioThread[];
}

const STORAGE_PREFIX = 'wemantche_studio_threads_v1:';
const SIDEBAR_PREF_KEY = 'wemantche_studio_sidebar_open_v1';
const MAX_THREADS = 60;

export function getThreadsStorageKey(userScope: string): string {
  const safe = (userScope || 'guest').trim().toLowerCase() || 'guest';
  return `${STORAGE_PREFIX}${safe}`;
}

export function loadThreads(userScope: string): StudioThread[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getThreadsStorageKey(userScope));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (t): t is StudioThread =>
          Boolean(t) &&
          typeof t.id === 'string' &&
          typeof t.title === 'string' &&
          typeof t.updatedAt === 'string' &&
          Array.isArray(t.messages)
      )
      .slice(0, MAX_THREADS);
  } catch {
    return [];
  }
}

export function saveThreads(userScope: string, threads: StudioThread[]): void {
  if (typeof window === 'undefined') return;
  try {
    const pruned = threads.slice(0, MAX_THREADS);
    window.localStorage.setItem(getThreadsStorageKey(userScope), JSON.stringify(pruned));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadSidebarOpenPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SIDEBAR_PREF_KEY);
    if (raw === '0') return false;
    if (raw === '1') return true;
    return true;
  } catch {
    return true;
  }
}

export function saveSidebarOpenPreference(open: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIDEBAR_PREF_KEY, open ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function deriveThreadTitle(firstUserMessage: string): string {
  const clean = firstUserMessage.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Nouvelle conversation';
  const stripped = clean.replace(/^[«"'(\s]+|[»"')]+$/g, '').trim();
  const base = stripped || clean;
  const maxLen = 54;
  if (base.length <= maxLen) return base;
  return `${base.slice(0, maxLen).trimEnd()}…`;
}

export function createThreadId(): string {
  return `thr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function groupThreadsByRecency(threads: StudioThread[], query: string): ThreadGroup[] {
  const q = query.trim().toLowerCase();
  const filtered = threads.filter((t) => {
    if (!q) return true;
    if (t.title.toLowerCase().includes(q)) return true;
    return t.messages.some((m) => m.content.toLowerCase().includes(q));
  });

  const sorted = [...filtered].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOfWeek = startOfToday - 6 * 86_400_000;

  const buckets: Record<ThreadTimeBucket, StudioThread[]> = {
    pinned: [],
    today: [],
    yesterday: [],
    week: [],
    older: [],
  };

  for (const thread of sorted) {
    if (thread.pinned) {
      buckets.pinned.push(thread);
      continue;
    }
    const ts = new Date(thread.updatedAt).getTime();
    if (ts >= startOfToday) buckets.today.push(thread);
    else if (ts >= startOfYesterday) buckets.yesterday.push(thread);
    else if (ts >= startOfWeek) buckets.week.push(thread);
    else buckets.older.push(thread);
  }

  const ordered: Array<{ bucket: ThreadTimeBucket; label: string }> = [
    { bucket: 'pinned', label: 'Épinglées' },
    { bucket: 'today', label: 'Aujourd’hui' },
    { bucket: 'yesterday', label: 'Hier' },
    { bucket: 'week', label: '7 derniers jours' },
    { bucket: 'older', label: 'Plus ancien' },
  ];

  return ordered
    .filter(({ bucket }) => buckets[bucket].length > 0)
    .map(({ bucket, label }) => ({
      bucket,
      label,
      items: buckets[bucket],
    }));
}
