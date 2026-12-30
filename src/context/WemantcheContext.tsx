import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PurchaseGateTarget, canAccessGateTarget } from '../utils/accessGates';
import {
  AppRoute,
  CVDocument,
  CVSectionKey,
  CoverLetterDocument,
  CreditTransaction,
  DashboardTab,
  FedapayPaymentRecord,
  ImportedStructuredCvPayload,
  JobApplication,
  JobApplicationStatus,
  McpTokenRecord,
  OnlineCVRecord,
  OnlineCvAnalytics,
  OnlineCvMessageRecord,
  PortfolioRevisionDetailRecord,
  PortfolioRevisionRecord,
  PortfolioThemeId,
  StudioSubTab,
  TalentAvailabilityStatus,
  TalentWorkMode,
  UserAccount,
  AdminAiUsageRow,
  AdminAuditLogRow,
  AdminMessageRow,
  AdminOnlineCvRow,
  AdminOverviewPayload,
  AdminPaymentRow,
  AdminPlatformStatus,
  AdminUserDetailPayload,
  AdminUserRow,
} from '../types/wemantche';
import {
  INITIAL_APPLICATIONS,
  INITIAL_COVER_LETTER_DOCUMENT,
  INITIAL_CV_DOCUMENT,
} from '../data/defaultData';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../data/cvTemplates';
import { buildDefaultCoverLetter } from '../utils/coverLetterHelpers';
import {
  apiUrl,
  clearUserGroqApiKey,
  fetchWithTimeout,
  isAbortTimeoutError,
  parseApiJson,
  setApiAuthToken,
} from '../utils/api';
import {
  OFFLINE_MESSAGE,
  isBrowserOffline,
  isNetworkOfflineError,
  isTechnicalApiError,
  reportNetworkStatus,
} from '../utils/networkStatus';
import {
  getEffectiveTemplatePriceCredits,
} from '../utils/templatePricing';
import {
  MAX_DISTINCT_TEMPLATES,
  MAX_DOWNLOADS_PER_TEMPLATE,
  MAX_TOTAL_CV_DOWNLOADS,
  type CvDownloadQuotaMap,
  type CvDownloadQuotaStatus,
  canDownloadWithQuota,
  clearAllDownloadQuotaStorage,
  incrementTemplateDownload,
  loadDownloadQuotas,
  resetTemplateDownloads,
  sanitizeDownloadQuotas,
  saveDownloadQuotas,
} from '../utils/cvDownloadQuotas';
import {
  DEFAULT_AI_ACTION_COSTS,
  getAiActionCostCredits,
  mergeAiActionCosts,
  type AiActionCostMap,
  type AiActionKey,
  type AiActionPriceMetaMap,
} from '../utils/aiCreditPricing';
import {
  NAV_STORAGE_KEY,
  RESTORABLE_ROUTES,
  formatNavHash,
  loadPersistedNav,
  parseNavHash,
  savePersistedNav,
} from '../utils/navPersistence';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  computeSubscriptionEntitlements,
  mergeSubscriptionPlans,
  type SubscriptionEntitlements,
  type SubscriptionPlan,
  type SubscriptionPlanKey,
  type UserSubscriptionRecord,
} from '../utils/subscriptions';

export interface AdminUserSubscriptionRow extends UserSubscriptionRecord {
  userEmail: string;
  userName: string;
}

const DEFAULT_TEMPLATE_ID = DEFAULT_CV_TEMPLATE.id;
const VALID_TEMPLATE_IDS = new Set(CV_TEMPLATES.map((t) => t.id));

export interface ToastMessage {
  id: string;
  text: string;
  kind: 'info' | 'success' | 'error';
}

export interface AtsPrefillPayload {
  applicationId: string;
  cvId?: string;
  company: string;
  role: string;
  location?: string;
  notes?: string;
}

export interface WorkspaceBackupImportResult {
  ok: boolean;
  cvsImported: number;
  lettersImported: number;
  applicationsImported: number;
  error?: string;
}

interface WemantcheContextValue {
  route: AppRoute;
  setRoute: (r: AppRoute) => void;
  dashboardTab: DashboardTab;
  setDashboardTab: (tab: DashboardTab) => void;
  openDashboardTab: (tab: DashboardTab) => void;
  studioSubTab: StudioSubTab;
  setStudioSubTab: (tab: StudioSubTab) => void;
  openStudioTab: (tab: StudioSubTab) => void;
  cvEditorOpen: boolean;
  setCvEditorOpen: (open: boolean) => void;
  letterEditorOpen: boolean;
  setLetterEditorOpen: (open: boolean) => void;

  // User & Credits
  user: UserAccount | null;
  sessionToken: string | null;
  refreshWorkspace: () => Promise<void>;
  creditsBalance: number;
  transactions: CreditTransaction[];
  requestSignupOtp: (params: {
    email: string;
    fullName: string;
    username?: string;
  }) => Promise<{ message: string; expiresInMinutes?: number }>;
  requestPasswordResetOtp: (email: string) => Promise<{ message: string }>;
  confirmPasswordReset: (params: {
    email: string;
    otpCode: string;
    newPassword: string;
  }) => Promise<{ message: string }>;
  authenticateWithServer: (params: {
    mode: 'login' | 'signup';
    email: string;
    password: string;
    fullName?: string;
    username?: string;
    otpCode?: string;
  }) => Promise<UserAccount>;
  searchCvsInDb: (query: string, skill?: string) => Promise<CVDocument[] | null>;
  updateUserProfile: (fullName: string, email: string) => Promise<boolean>;
  logoutUser: () => void;
  purchaseCredits: (credits: number, priceFcfa: number, label: string) => void;
  startFedapayCheckout: (
    packId: string,
    options?: { unlockTemplateId?: string; unlockTemplateName?: string }
  ) => Promise<void>;
  verifyFedapayTransaction: (transactionId: string) => Promise<boolean>;
  pendingFedapayTxId: string | null;
  listFedapayPayments: () => Promise<FedapayPaymentRecord[]>;
  listOnlineCvs: () => Promise<OnlineCVRecord[]>;
  saveOnlineCv: (params: {
    cv: CVDocument;
    slug: string;
    isPublic: boolean;
    showContact: boolean;
    allowPdfDownload: boolean;
    isOpenToWork?: boolean;
    availabilityStatus?: TalentAvailabilityStatus;
    preferredWorkModes?: TalentWorkMode[];
    experienceYears?: number | null;
    targetSector?: string | null;
    salaryExpectation?: string | null;
    commitMessage?: string | null;
  }) => Promise<OnlineCVRecord>;
  deleteOnlineCv: (onlineCvId: string) => Promise<void>;
  uploadPortfolioImage: (
    dataUrl: string
  ) => Promise<{ url: string; storage: 'upload' | 'inline' }>;
  getMcpInfo: () => Promise<{ endpointUrl: string; dbConfigured: boolean; toolsCount: number } | null>;
  listMcpTokens: () => Promise<McpTokenRecord[]>;
  createMcpToken: (params: {
    name: string;
    mode: 'read' | 'read_write';
    expiresInDays?: number | null;
  }) => Promise<{ token: McpTokenRecord; rawToken: string; endpointUrl: string }>;
  revokeMcpToken: (tokenId: string) => Promise<void>;
  listPortfolioRevisions: () => Promise<PortfolioRevisionRecord[]>;
  rollbackPortfolioRevision: (revisionId: string) => Promise<{
    slug?: string;
    slugConflict?: boolean;
    warning?: string;
  }>;
  listOnlineCvRevisions: (onlineCvId: string) => Promise<PortfolioRevisionDetailRecord[]>;
  rollbackOnlineCvRevision: (
    onlineCvId: string,
    revisionId: string
  ) => Promise<{
    onlineCv: OnlineCVRecord;
    snapshot: CVDocument;
    slugConflict?: boolean;
    requestedSlug?: string;
  }>;
  getOnlineCvAnalytics: (onlineCvId: string, days: number) => Promise<OnlineCvAnalytics | null>;
  listOnlineCvMessages: (
    onlineCvId: string,
    unreadOnly?: boolean
  ) => Promise<{ messages: OnlineCvMessageRecord[]; unreadCount: number }>;
  updateOnlineCvMessageRead: (
    onlineCvId: string,
    messageId: string,
    isRead: boolean
  ) => Promise<void>;
  deleteOnlineCvMessage: (onlineCvId: string, messageId: string) => Promise<void>;
  // Admin Console
  getAdminOverview: () => Promise<AdminOverviewPayload>;
  listAdminUsers: (filters?: {
    search?: string;
    role?: string;
    status?: string;
  }) => Promise<AdminUserRow[]>;
  getAdminUserDetails: (userId: string) => Promise<AdminUserDetailPayload>;
  createAdminUser: (payload: {
    email: string;
    fullName: string;
    password: string;
    role: 'utilisateur' | 'administrateur';
    initialCredits: number;
  }) => Promise<AdminUserRow>;
  updateAdminUser: (
    userId: string,
    patch: {
      fullName?: string;
      role?: 'utilisateur' | 'administrateur';
      isSuspended?: boolean;
      emailVerified?: boolean;
      newPassword?: string;
    }
  ) => Promise<AdminUserRow>;
  adjustAdminUserCredits: (
    userId: string,
    amount: number,
    label: string
  ) => Promise<{ user: AdminUserRow; balanceAfter: number; transactionId: string }>;
  deleteAdminUser: (userId: string) => Promise<void>;
  listAdminOnlineCvs: (search?: string) => Promise<AdminOnlineCvRow[]>;
  updateAdminOnlineCv: (
    onlineCvId: string,
    patch: { isPublic?: boolean; showContact?: boolean; allowPdfDownload?: boolean }
  ) => Promise<void>;
  deleteAdminOnlineCv: (onlineCvId: string) => Promise<void>;
  listAdminPayments: (filters?: { status?: string; search?: string }) => Promise<AdminPaymentRow[]>;
  listAdminMessages: (filters?: {
    unreadOnly?: boolean;
    search?: string;
  }) => Promise<AdminMessageRow[]>;
  updateAdminMessageRead: (messageId: string, isRead: boolean) => Promise<void>;
  deleteAdminMessage: (messageId: string) => Promise<void>;
  getAdminAuditLogs: () => Promise<{
    auditLogs: AdminAuditLogRow[];
    aiUsage: AdminAiUsageRow[];
    platformStatus: AdminPlatformStatus;
  }>;
  exportAdminSnapshot: () => Promise<Record<string, unknown>>;
  templatePrices: Record<string, number>;
  unlockedTemplateIds: string[];
  refreshTemplatePrices: () => Promise<void>;
  unlockTemplate: (
    templateId: string,
    templateName?: string
  ) => Promise<{
    ok: boolean;
    balanceAfter?: number;
    alreadyUnlocked?: boolean;
    error?: string;
    insufficient?: boolean;
  }>;
  listAdminTemplatePrices: () => Promise<
    Record<string, { priceCredits: number; updatedAt: string | null }>
  >;
  updateAdminTemplatePrice: (
    templateId: string,
    priceCredits: number
  ) => Promise<Record<string, { priceCredits: number; updatedAt: string | null }>>;
  bulkUpdateAdminTemplatePrices: (
    items: Array<{ templateId: string; priceCredits: number }>
  ) => Promise<Record<string, { priceCredits: number; updatedAt: string | null }>>;
  aiCreditCosts: AiActionCostMap;
  getAiActionCost: (actionKey: AiActionKey) => number;
  refreshAiCreditCosts: () => Promise<void>;
  listAdminAiCreditCosts: () => Promise<AiActionPriceMetaMap>;
  updateAdminAiCreditCost: (
    actionKey: AiActionKey,
    priceCredits: number
  ) => Promise<AiActionPriceMetaMap>;
  bulkUpdateAdminAiCreditCosts: (
    items: Array<{ actionKey: AiActionKey; priceCredits: number }>
  ) => Promise<AiActionPriceMetaMap>;
  subscriptionPlans: SubscriptionPlan[];
  userSubscriptions: UserSubscriptionRecord[];
  subscriptionEntitlements: SubscriptionEntitlements;
  hasActiveAiSubscription: boolean;
  hasActiveOnlineCvSubscription: boolean;
  hasActivePass: boolean;
  hasAnyPaidAccess: boolean;
  purchaseGateTarget: PurchaseGateTarget | null;
  openPurchaseGate: (target: PurchaseGateTarget) => void;
  closePurchaseGate: () => void;
  canExportTemplate: (templateId: string) => boolean;
  cvDownloadQuotas: CvDownloadQuotaMap;
  getTemplateDownloadInfo: (templateId: string) => CvDownloadQuotaStatus;
  refreshCvDownloadQuotas: () => Promise<void>;
  consumeCvDownload: (
    templateId: string
  ) => Promise<{ ok: boolean; status: CvDownloadQuotaStatus; error?: string }>;
  recordCvDownload: (templateId: string) => CvDownloadQuotaStatus;
  resetTemplateDownloadQuota: (templateId: string) => void;
  refreshSubscriptionPlans: () => Promise<void>;
  refreshSubscriptions: () => Promise<void>;
  startSubscriptionCheckout: (planKey: SubscriptionPlanKey) => Promise<void>;
  listAdminSubscriptionPlans: () => Promise<SubscriptionPlan[]>;
  updateAdminSubscriptionPlan: (
    planKey: SubscriptionPlanKey,
    input: {
      name?: string;
      description?: string;
      priceXof: number;
      durationDays: number;
      isActive: boolean;
    }
  ) => Promise<SubscriptionPlan[]>;
  listAdminUserSubscriptions: (opts?: {
    q?: string;
    status?: string;
  }) => Promise<AdminUserSubscriptionRow[]>;
  grantAdminSubscription: (params: {
    userId: string;
    planKey: SubscriptionPlanKey;
    durationDays?: number;
  }) => Promise<UserSubscriptionRecord>;
  revokeAdminSubscription: (subscriptionId: string) => Promise<UserSubscriptionRecord>;
  ensureCredits: (amount: number, actionLabel?: string) => boolean;
  spendCredits: (amount: number, label: string, actionKey?: AiActionKey) => boolean;

  // CV Studio
  cvList: CVDocument[];
  activeCv: CVDocument;
  setActiveCv: (updater: CVDocument | ((prev: CVDocument) => CVDocument)) => void;
  updateCvById: (
    id: string,
    updater: CVDocument | ((prev: CVDocument) => CVDocument)
  ) => void;
  selectCv: (id: string, opts?: { openTarget?: 'studio' | 'online-cv' }) => void;
  createNewCv: (
    templateId?: string,
    opts?: {
      allowLockedPreview?: boolean;
      bypassGate?: boolean;
      portfolioTheme?: PortfolioThemeId;
      openTarget?: 'studio' | 'online-cv';
    }
  ) => string | null;
  importStructuredCv: (
    payload: ImportedStructuredCvPayload,
    templateId?: string,
    opts?: { openStudio?: boolean }
  ) => CVDocument;
  isImportModalOpen: boolean;
  openImportModal: () => void;
  closeImportModal: () => void;
  isCreateCvPickerOpen: boolean;
  openCreateCvPicker: () => void;
  closeCreateCvPicker: () => void;
  atsPrefill: AtsPrefillPayload | null;
  openAtsForApplication: (app: JobApplication) => void;
  clearAtsPrefill: () => void;
  duplicateCv: (id: string) => void;
  deleteCv: (id: string) => void;
  favoriteTemplateIds: string[];
  toggleFavoriteTemplate: (id: string) => void;
  openTemplateInStudio: (templateId: string) => void;

  // Cover Letters
  coverLetters: CoverLetterDocument[];
  activeLetter: CoverLetterDocument;
  setActiveLetter: (
    updater: CoverLetterDocument | ((prev: CoverLetterDocument) => CoverLetterDocument)
  ) => void;
  updateLetterById: (
    id: string,
    updater: CoverLetterDocument | ((prev: CoverLetterDocument) => CoverLetterDocument)
  ) => void;
  selectLetter: (id: string) => void;
  createNewLetter: (opts?: {
    cvId?: string;
    company?: string;
    role?: string;
    location?: string;
    stayOnCurrentTab?: boolean;
  }) => CoverLetterDocument | null;
  openCoverLetterForCv: (
    cvId: string,
    opts?: { company?: string; role?: string; location?: string }
  ) => void;
  duplicateLetter: (id: string) => void;
  deleteLetter: (id: string) => void;

  // Job Applications Tracker
  applications: JobApplication[];
  addApplication: (
    payload: Omit<JobApplication, 'id'>
  ) => void;
  updateApplication: (id: string, patch: Partial<Omit<JobApplication, 'id'>>) => void;
  updateApplicationStatus: (id: string, status: JobApplicationStatus) => void;
  deleteApplication: (id: string) => void;

  // Toasts & Local Data
  toasts: ToastMessage[];
  notify: (text: string, kind?: 'info' | 'success' | 'error') => void;
  importWorkspaceBackup: (raw: unknown) => Promise<WorkspaceBackupImportResult>;
  clearAllData: () => void;
}

const STORAGE_KEY = 'wmcv.v3.cv_only_state';
const SESSION_STORAGE_KEY = 'wmcv.v3.auth_session';

interface PersistedSession {
  token: string;
  user: UserAccount;
  lastRoute?: AppRoute;
}

const loadPersistedSession = (): PersistedSession | null => {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    if (
      typeof parsed?.token === 'string' &&
      parsed.token.trim().length > 0 &&
      parsed.user &&
      typeof parsed.user === 'object' &&
      typeof parsed.user.id === 'string' &&
      typeof parsed.user.email === 'string'
    ) {
      const lastRoute =
        typeof parsed.lastRoute === 'string' && RESTORABLE_ROUTES.has(parsed.lastRoute as AppRoute)
          ? (parsed.lastRoute as AppRoute)
          : undefined;
      return { token: parsed.token, user: parsed.user, lastRoute };
    }
  } catch {
    // ignore storage parse errors
  }
  return null;
};

const savePersistedSession = (session: PersistedSession | null) => {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage quota errors
  }
};

const WemantcheContext = createContext<WemantcheContextValue | null>(null);

export function WemantcheProvider({ children }: { children: React.ReactNode }) {
  const initialSessionRef = useRef<PersistedSession | null | undefined>(undefined);
  if (initialSessionRef.current === undefined) {
    initialSessionRef.current = loadPersistedSession();
  }
  const initialSession = initialSessionRef.current;

  const initialNavRef = useRef<{
    route: AppRoute;
    dashboardTab: DashboardTab;
    studioSubTab: StudioSubTab;
  } | null>(null);
  if (initialNavRef.current === null) {
    const hashNav =
      typeof window !== 'undefined' ? parseNavHash(window.location.hash) : null;
    const storedNav = loadPersistedNav();
    const isAdminInitial = initialSession?.user?.role === 'administrateur';

    let resolvedRoute: AppRoute =
      hashNav?.route ??
      storedNav?.route ??
      (initialSession?.lastRoute && RESTORABLE_ROUTES.has(initialSession.lastRoute)
        ? initialSession.lastRoute
        : 'home');

    if (
      !initialSession?.user &&
      (resolvedRoute === 'workspace' || resolvedRoute === 'studio')
    ) {
      resolvedRoute = 'login';
    }

    let resolvedDashboardTab: DashboardTab =
      hashNav?.dashboardTab ??
      storedNav?.dashboardTab ??
      (isAdminInitial ? 'admin' : 'overview');

    if (resolvedRoute === 'studio') {
      resolvedRoute = 'workspace';
      resolvedDashboardTab = 'studio';
    }

    if (resolvedDashboardTab === 'admin' && !isAdminInitial) {
      resolvedDashboardTab = 'overview';
    }

    const resolvedStudioSubTab: StudioSubTab =
      hashNav?.studioSubTab ?? storedNav?.studioSubTab ?? 'editor';

    initialNavRef.current = {
      route: resolvedRoute,
      dashboardTab: resolvedDashboardTab,
      studioSubTab: resolvedStudioSubTab,
    };
  }
  const initialNav = initialNavRef.current;

  const [route, setRouteState] = useState<AppRoute>(initialNav.route);
  const adminInitialTabAppliedRef = useRef<boolean>(
    initialSession?.user?.role === 'administrateur'
  );
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>(initialNav.dashboardTab);
  const [studioSubTab, setStudioSubTab] = useState<StudioSubTab>(initialNav.studioSubTab);
  const [cvEditorOpen, setCvEditorOpen] = useState(false);
  const [letterEditorOpen, setLetterEditorOpen] = useState(false);
  const navSyncInitializedRef = useRef(false);
  const syncingFromHistoryRef = useRef(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isCreateCvPickerOpen, setIsCreateCvPickerOpen] = useState(false);
  const [atsPrefill, setAtsPrefill] = useState<AtsPrefillPayload | null>(null);

  const loadPersisted = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore parse errors
    }
    return null;
  };

  const persisted = loadPersisted();

  const normalizedPersistedCvs: CVDocument[] | null = persisted?.cvList?.length
    ? persisted.cvList.map((doc: CVDocument) => ({
        ...doc,
        templateId: VALID_TEMPLATE_IDS.has(doc.templateId)
          ? doc.templateId
          : DEFAULT_TEMPLATE_ID,
      }))
    : null;

  const persistedFavorites: string[] = Array.isArray(persisted?.favoriteTemplateIds)
    ? persisted.favoriteTemplateIds.filter((id: string) => VALID_TEMPLATE_IDS.has(id))
    : [];

  const [user, setUser] = useState<UserAccount | null>(initialSession?.user ?? null);
  const userRef = useRef<UserAccount | null>(initialSession?.user ?? null);
  userRef.current = user;
  const [sessionToken, setSessionToken] = useState<string | null>(initialSession?.token ?? null);
  const syncTimerRef = useRef<number | null>(null);
  const letterSyncTimerRef = useRef<number | null>(null);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [cvList, setCvList] = useState<CVDocument[]>(
    normalizedPersistedCvs ?? [INITIAL_CV_DOCUMENT]
  );
  const [activeCvId, setActiveCvId] = useState<string>(
    persisted?.activeCvId || INITIAL_CV_DOCUMENT.id
  );
  const normalizedPersistedLetters: CoverLetterDocument[] | null =
    Array.isArray(persisted?.coverLetters) && persisted.coverLetters.length > 0
      ? persisted.coverLetters.map((letter: CoverLetterDocument) => ({
          ...letter,
          templateId: VALID_TEMPLATE_IDS.has(letter.templateId)
            ? letter.templateId
            : DEFAULT_TEMPLATE_ID,
        }))
      : null;
  const [coverLetters, setCoverLetters] = useState<CoverLetterDocument[]>(
    normalizedPersistedLetters ?? [INITIAL_COVER_LETTER_DOCUMENT]
  );
  const [activeLetterId, setActiveLetterId] = useState<string>(
    persisted?.activeLetterId || INITIAL_COVER_LETTER_DOCUMENT.id
  );
  const [favoriteTemplateIds, setFavoriteTemplateIds] = useState<string[]>(
    persistedFavorites.length
      ? persistedFavorites
      : ['mathew-gold', 'jonathan-navy', 'crimson-tabs']
  );
  const [templatePrices, setTemplatePrices] = useState<Record<string, number>>({});
  const [aiCreditCosts, setAiCreditCosts] = useState<AiActionCostMap>(DEFAULT_AI_ACTION_COSTS);
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>(
    DEFAULT_SUBSCRIPTION_PLANS
  );
  const [userSubscriptions, setUserSubscriptions] = useState<UserSubscriptionRecord[]>([]);
  const [unlockedTemplateIds, setUnlockedTemplateIds] = useState<string[]>([]);
  const [cvDownloadQuotas, setCvDownloadQuotas] = useState<CvDownloadQuotaMap>(() =>
    loadDownloadQuotas(null)
  );
  const [purchaseGateTarget, setPurchaseGateTarget] = useState<PurchaseGateTarget | null>(null);
  const openPurchaseGate = (target: PurchaseGateTarget) => setPurchaseGateTarget(target);
  const closePurchaseGate = () => setPurchaseGateTarget(null);
  const LEGACY_DEMO_APP_IDS = new Set(['app-1', 'app-2', 'app-3']);
  const [applications, setApplications] = useState<JobApplication[]>(
    Array.isArray(persisted?.applications)
      ? persisted.applications.filter(
          (a: JobApplication) => !LEGACY_DEMO_APP_IDS.has(a.id)
        )
      : INITIAL_APPLICATIONS
  );

  const [pendingFedapayTxId, setPendingFedapayTxId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('wmcv.pending_fedapay_tx');
    } catch {
      return null;
    }
  });
  const fedapayCheckRanRef = useRef(false);

  const creditsBalance = transactions.reduce((sum, tx) => sum + tx.amount, 0);

  const dbFetch = async (url: string, init: RequestInit = {}) => {
    if (!sessionToken) return null;
    if (isBrowserOffline()) {
      reportNetworkStatus(true);
      throw new Error(OFFLINE_MESSAGE);
    }
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${sessionToken}`);
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    try {
      const response = await fetch(apiUrl(url), { ...init, headers });
      reportNetworkStatus(false);
      return response;
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        reportNetworkStatus(true);
        throw new Error(OFFLINE_MESSAGE);
      }
      throw err;
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          cvList,
          activeCvId,
          coverLetters,
          activeLetterId,
          favoriteTemplateIds,
          applications,
        })
      );
    } catch {
      // ignore storage quota
    }
  }, [cvList, activeCvId, coverLetters, activeLetterId, favoriteTemplateIds, applications]);

  useEffect(() => {
    setApiAuthToken(sessionToken);
  }, [sessionToken]);

  useEffect(() => {
    if (!sessionToken || !user) return;
    const lastRoute = RESTORABLE_ROUTES.has(route) ? route : 'workspace';
    savePersistedSession({ token: sessionToken, user, lastRoute });
  }, [sessionToken, user, route]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isPublicCvUrl = Boolean(
      (new URLSearchParams(window.location.search).get('cv') || '').trim()
    );
    if (isPublicCvUrl) return;

    const currentLegalTab =
      parseNavHash(window.location.hash)?.legalTab ?? loadPersistedNav()?.legalTab;
    const effectiveRoute: AppRoute =
      !user && (route === 'workspace' || route === 'studio') ? 'login' : route;

    savePersistedNav({
      route: effectiveRoute,
      dashboardTab,
      studioSubTab,
      ...(currentLegalTab ? { legalTab: currentLegalTab } : {}),
    });

    const nextHash = formatNavHash({
      route: effectiveRoute,
      dashboardTab,
      studioSubTab,
      legalTab: currentLegalTab,
    });

    if (syncingFromHistoryRef.current) {
      syncingFromHistoryRef.current = false;
      return;
    }

    const currentHash = window.location.hash || '';
    // Keep non-route in-page anchors (e.g. "#accueil", "#pf-hero") untouched when on home
    if (effectiveRoute === 'home' && currentHash && !currentHash.startsWith('#/')) {
      navSyncInitializedRef.current = true;
      return;
    }

    if (currentHash !== nextHash) {
      const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
      if (!navSyncInitializedRef.current) {
        window.history.replaceState(null, '', nextUrl);
      } else {
        window.history.pushState(null, '', nextUrl);
      }
    }
    navSyncInitializedRef.current = true;
  }, [route, dashboardTab, studioSubTab, user]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleHistoryChange = () => {
      const parsed = parseNavHash(window.location.hash);
      if (!parsed?.route) return;

      syncingFromHistoryRef.current = true;
      let nextRoute = parsed.route;
      if (!userRef.current && (nextRoute === 'workspace' || nextRoute === 'studio')) {
        nextRoute = 'login';
      }
      if (parsed.dashboardTab) {
        const nextTab =
          parsed.dashboardTab === 'admin' && userRef.current?.role !== 'administrateur'
            ? 'overview'
            : parsed.dashboardTab;
        setDashboardTab(nextTab);
      }
      if (parsed.studioSubTab) {
        setStudioSubTab(parsed.studioSubTab);
      }
      setRouteState(nextRoute);
    };
    window.addEventListener('hashchange', handleHistoryChange);
    window.addEventListener('popstate', handleHistoryChange);
    return () => {
      window.removeEventListener('hashchange', handleHistoryChange);
      window.removeEventListener('popstate', handleHistoryChange);
    };
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== SESSION_STORAGE_KEY) return;
      if (!event.newValue) {
        setSessionToken(null);
        userRef.current = null;
        setUser(null);
        setRouteState((prev) => (prev === 'workspace' || prev === 'studio' ? 'login' : prev));
        return;
      }
      const nextSession = loadPersistedSession();
      if (nextSession) {
        setSessionToken(nextSession.token);
        userRef.current = nextSession.user;
        setUser(nextSession.user);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const refreshTemplatePrices = async () => {
    try {
      const res = await fetch(apiUrl('/api/public/template-prices'));
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      const data = (await res.json()) as { prices?: Record<string, number> };
      if (data?.prices && typeof data.prices === 'object') {
        setTemplatePrices(data.prices);
      }
    } catch {
      // keep existing price map on transient errors
    }
  };

  const refreshAiCreditCosts = async () => {
    try {
      const res = await fetch(apiUrl('/api/public/ai-credit-costs'));
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      const data = (await res.json()) as { costs?: Record<string, unknown> };
      if (data?.costs && typeof data.costs === 'object') {
        setAiCreditCosts(mergeAiActionCosts(data.costs));
      }
    } catch {
      // keep existing cost map on transient errors
    }
  };

  const refreshSubscriptionPlans = async () => {
    try {
      const res = await fetch(apiUrl('/api/public/subscriptions/plans'));
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      const data = (await res.json()) as { plans?: SubscriptionPlan[] };
      if (Array.isArray(data?.plans)) {
        setSubscriptionPlans(mergeSubscriptionPlans(data.plans));
      }
    } catch {
      // keep default/cached plans on transient errors
    }
  };

  const refreshSubscriptions = async () => {
    if (!sessionToken) {
      setUserSubscriptions([]);
      return;
    }
    try {
      const res = await fetch(apiUrl('/api/db/subscriptions'), {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      const data = (await res.json()) as { subscriptions?: UserSubscriptionRecord[] };
      if (Array.isArray(data?.subscriptions)) {
        setUserSubscriptions(data.subscriptions);
      }
    } catch {
      // keep existing subscriptions state on transient error
    }
  };

  useEffect(() => {
    void refreshTemplatePrices();
    void refreshAiCreditCosts();
    void refreshSubscriptionPlans();
  }, []);

  useEffect(() => {
    if (!sessionToken) {
      setUnlockedTemplateIds([]);
      setUserSubscriptions([]);
      return;
    }
    void refreshSubscriptions();
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(apiUrl('/api/db/unlocked-templates'), {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (cancelled || !res.ok) return;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;
        const data = (await res.json()) as { unlockedTemplateIds?: string[] };
        if (!cancelled && Array.isArray(data.unlockedTemplateIds)) {
          setUnlockedTemplateIds(data.unlockedTemplateIds);
        }
      } catch {
        // ignore transient network errors
      }
    })();
    void refreshCvDownloadQuotas();
    return () => {
      cancelled = true;
    };
  }, [sessionToken]);

  const refreshWorkspace = async (): Promise<void> => {
    if (!sessionToken) return;
    try {
      const res = await fetch(apiUrl('/api/db/workspace'), {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.status === 401 && contentType.includes('application/json')) {
        savePersistedSession(null);
        setSessionToken(null);
        userRef.current = null;
        setUser(null);
        notify('Votre session doit être renouvelée. Veuillez vous reconnecter.', 'info');
        return;
      }
      if (!res.ok || !contentType.includes('application/json')) return;
      const data = (await res.json()) as {
        user: UserAccount;
        cvList?: CVDocument[];
        coverLetters?: CoverLetterDocument[];
        transactions?: CreditTransaction[];
        applications?: JobApplication[];
        favoriteTemplateIds?: string[];
        activeCvId?: string | null;
      };
      const prevRole = userRef.current?.role;
      userRef.current = data.user;
      setUser(data.user);
      if (
        data.user.role === 'administrateur' &&
        (!adminInitialTabAppliedRef.current || prevRole !== 'administrateur')
      ) {
        adminInitialTabAppliedRef.current = true;
        setDashboardTab((curr) => (curr === 'overview' ? 'admin' : curr));
      }
      if (Array.isArray(data.transactions)) setTransactions(data.transactions);
      if (Array.isArray(data.cvList)) {
        setCvList(data.cvList);
        setActiveCvId((prev) =>
          data.cvList!.length === 0
            ? ''
            : data.cvList!.some((c) => c.id === prev)
              ? prev
              : data.activeCvId || data.cvList![0].id
        );
      }
      if (Array.isArray(data.coverLetters)) {
        setCoverLetters(data.coverLetters);
        setActiveLetterId((prev) =>
          data.coverLetters!.length === 0
            ? ''
            : data.coverLetters!.some((l) => l.id === prev)
              ? prev
              : data.coverLetters![0].id
        );
      }
      if (Array.isArray(data.applications)) setApplications(data.applications);
      if (Array.isArray(data.favoriteTemplateIds) && data.favoriteTemplateIds.length > 0) {
        setFavoriteTemplateIds(data.favoriteTemplateIds);
      }
      void refreshSubscriptions();
      void refreshCvDownloadQuotas();
    } catch {
      // ignore network errors on background sync so user stays logged in
    }
  };

  useEffect(() => {
    if (!sessionToken) return;
    let cancelled = false;
    void (async () => {
      if (cancelled) return;
      await refreshWorkspace();
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionToken]);

  const notify = (text: string, kind: 'info' | 'success' | 'error' = 'info') => {
    if (kind === 'error' && isTechnicalApiError(text)) {
      return;
    }
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  const setRoute = (nextRoute: AppRoute) => {
    if ((nextRoute === 'workspace' || nextRoute === 'studio') && !userRef.current) {
      setRouteState('login');
      notify('Connectez-vous pour accéder à votre espace.', 'info');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setRouteState(nextRoute);
  };

  const openDashboardTab = (tab: DashboardTab) => {
    const safeTab: DashboardTab =
      tab === 'admin' && userRef.current?.role !== 'administrateur' ? 'overview' : tab;
    if (!userRef.current) {
      setDashboardTab(safeTab);
      setRouteState('login');
      notify(
        safeTab === 'letter'
          ? 'Connectez-vous pour rédiger votre lettre de motivation.'
          : safeTab === 'ats'
            ? 'Connectez-vous pour utiliser l’analyseur ATS CV + Lettre.'
            : 'Connectez-vous pour accéder au dashboard.',
        'info'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const accessFlags = {
      isAdmin: userRef.current.role === 'administrateur',
      hasActiveAiSubscription,
      hasActiveOnlineCvSubscription,
      hasAnyPaidAccess,
    };
    const tabGateMap: Partial<Record<DashboardTab, PurchaseGateTarget>> = {
      studio: studioSubTab === 'interview' ? 'interview' : 'cv',
      letter: 'letter',
      'online-cv': 'online-cv',
      'ai-studio': 'ai-studio',
      ats: 'ats',
    };
    const requiredGate = tabGateMap[safeTab];
    if (requiredGate && !canAccessGateTarget(requiredGate, accessFlags)) {
      setPurchaseGateTarget(requiredGate);
      return;
    }
    if (safeTab === 'letter') {
      setLetterEditorOpen(false);
    } else if (safeTab === 'studio' && studioSubTab !== 'interview') {
      setCvEditorOpen(false);
    }
    setDashboardTab(safeTab);
    setRouteState('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStudioTab = (tab: StudioSubTab) => {
    if (tab === 'ats') {
      openDashboardTab('ats');
      return;
    }
    if (!userRef.current) {
      setStudioSubTab(tab);
      setDashboardTab('studio');
      setRouteState('login');
      notify('Connectez-vous pour accéder au Studio CV.', 'info');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const targetGate: PurchaseGateTarget = tab === 'interview' ? 'interview' : 'cv';
    if (
      !canAccessGateTarget(targetGate, {
        isAdmin: userRef.current.role === 'administrateur',
        hasActiveAiSubscription,
        hasActiveOnlineCvSubscription,
        hasAnyPaidAccess,
      })
    ) {
      setPurchaseGateTarget(targetGate);
      return;
    }
    setCvEditorOpen(tab === 'interview');
    setStudioSubTab(tab);
    setDashboardTab('studio');
    setRouteState('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateUserProfile = async (fullName: string, email: string): Promise<boolean> => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || cleanName.length < 2) {
      notify('Le nom complet doit contenir au moins 2 caractères.', 'error');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      notify('Veuillez saisir une adresse e-mail valide.', 'error');
      return false;
    }

    if (!sessionToken || !userRef.current) {
      setUser((prev) =>
        prev ? { ...prev, fullName: cleanName, email: cleanEmail } : prev
      );
      notify('Profil mis à jour localement.', 'info');
      return true;
    }

    try {
      const res = await dbFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: cleanName, email: cleanEmail }),
      });
      if (!res) {
        notify('Session expirée. Veuillez vous reconnecter.', 'error');
        return false;
      }
      const data = await parseApiJson<{
        user: UserAccount;
        token?: string;
      }>(res, 'Impossible de mettre à jour votre profil.');

      const nextToken =
        typeof data.token === 'string' && data.token.trim().length > 0
          ? data.token.trim()
          : sessionToken;
      userRef.current = data.user;
      setUser(data.user);
      if (nextToken !== sessionToken) {
        setSessionToken(nextToken);
      }
      savePersistedSession({
        token: nextToken,
        user: data.user,
        lastRoute: RESTORABLE_ROUTES.has(route) ? route : 'workspace',
      });
      notify('Profil du compte enregistré sur le serveur.', 'success');
      return true;
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Erreur lors de la sauvegarde du profil.',
        'error'
      );
      return false;
    }
  };

  const requestSignupOtp = async ({
    email,
    fullName,
    username,
  }: {
    email: string;
    fullName: string;
    username?: string;
  }) => {
    let res: Response;
    try {
      res = await fetch(apiUrl('/api/auth/send-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, fullName, username }),
      });
    } catch {
      throw new Error('Impossible de joindre le serveur d’envoi d’e-mails.');
    }

    const data = await parseApiJson<{
      ok: boolean;
      message: string;
      expiresInMinutes?: number;
    }>(res, 'Impossible d’envoyer le code de confirmation.');

    notify(data.message, 'success');
    return { message: data.message, expiresInMinutes: data.expiresInMinutes };
  };

  const requestPasswordResetOtp = async (email: string) => {
    let res: Response;
    try {
      res = await fetch(apiUrl('/api/auth/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
    } catch {
      throw new Error('Impossible de joindre le serveur d’envoi d’e-mails.');
    }

    const data = await parseApiJson<{ ok: boolean; message: string }>(
      res,
      'Impossible d’envoyer le code de réinitialisation.'
    );
    notify(data.message, 'info');
    return { message: data.message };
  };

  const confirmPasswordReset = async ({
    email,
    otpCode,
    newPassword,
  }: {
    email: string;
    otpCode: string;
    newPassword: string;
  }) => {
    let res: Response;
    try {
      res = await fetch(apiUrl('/api/auth/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otpCode, newPassword }),
      });
    } catch {
      throw new Error('Impossible de joindre le serveur pour réinitialiser le mot de passe.');
    }

    const data = await parseApiJson<{ ok: boolean; message: string }>(
      res,
      'Impossible de réinitialiser le mot de passe.'
    );
    notify(data.message, 'success');
    return { message: data.message };
  };

  const authenticateWithServer = async ({
    mode,
    email,
    password,
    fullName,
    username,
    otpCode,
  }: {
    mode: 'login' | 'signup';
    email: string;
    password: string;
    fullName?: string;
    username?: string;
    otpCode?: string;
  }) => {
    const endpoint = apiUrl(mode === 'signup' ? '/api/auth/register' : '/api/auth/login');
    const bodyPayload =
      mode === 'signup'
        ? { email, password, fullName, username, otpCode }
        : { email, password };

    let res: Response;
    try {
      res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        },
        {
          timeoutMs: mode === 'login' ? 12000 : 15000,
          retries: mode === 'login' ? 1 : 0,
        }
      );
    } catch (err) {
      if (isAbortTimeoutError(err)) {
        throw new Error(
          'Délai de connexion dépassé. Vérifiez votre connexion internet, désactivez temporairement tout VPN/extension proxy et réessayez.'
        );
      }
      throw new Error(
        'Impossible de joindre le serveur d’authentification. Vérifiez votre réseau ou désactivez temporairement tout VPN/extension proxy.'
      );
    }

    const data = await parseApiJson<{
      token: string;
      user: UserAccount;
      welcomeTransaction?: CreditTransaction;
      initialCv?: CVDocument;
      cvList?: CVDocument[];
      coverLetters?: CoverLetterDocument[];
      transactions?: CreditTransaction[];
      applications?: JobApplication[];
      favoriteTemplateIds?: string[];
      activeCvId?: string | null;
    }>(res, 'Échec de l’authentification.');

    const isAdminUser = data.user.role === 'administrateur';
    savePersistedSession({ token: data.token, user: data.user, lastRoute: 'workspace' });
    setSessionToken(data.token);
    userRef.current = data.user;
    setUser(data.user);
    adminInitialTabAppliedRef.current = isAdminUser;
    setDashboardTab(isAdminUser ? 'admin' : 'overview');
    setRouteState('workspace');

    if (mode === 'signup' && data.welcomeTransaction) {
      setTransactions([data.welcomeTransaction]);
    } else if (Array.isArray(data.transactions)) {
      setTransactions(data.transactions);
    }

    if (mode === 'signup') {
      // Newly registered accounts always start completely empty (never inherit demo or prior localStorage CVs/entitlements)
      setUserSubscriptions([]);
      setUnlockedTemplateIds([]);
      setPurchaseGateTarget(null);
      setCvList([]);
      setActiveCvId('');
      setCoverLetters([]);
      setActiveLetterId('');
      setApplications([]);
      setFavoriteTemplateIds([]);
    } else {
      if (Array.isArray(data.cvList)) {
        setCvList(data.cvList);
        setActiveCvId(data.cvList.length > 0 ? data.activeCvId || data.cvList[0].id : '');
      }
      if (Array.isArray(data.coverLetters)) {
        setCoverLetters(data.coverLetters);
        setActiveLetterId(data.coverLetters.length > 0 ? data.coverLetters[0].id : '');
      }
      if (Array.isArray(data.applications)) {
        setApplications(data.applications);
      }
      if (Array.isArray(data.favoriteTemplateIds)) {
        setFavoriteTemplateIds(data.favoriteTemplateIds);
      }
    }

    notify(
      mode === 'signup'
        ? `Compte confirmé ! Bienvenue, ${data.user.fullName}. Un e-mail de bienvenue vous a été envoyé.`
        : `Bienvenue, ${data.user.fullName}. Session ouverte.`,
      'success'
    );
    return data.user;
  };

  const searchCvsInDb = async (query: string, skill?: string): Promise<CVDocument[] | null> => {
    if (!sessionToken) return null;
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (skill?.trim()) params.set('skill', skill.trim());
    const res = await dbFetch(`/api/db/cvs/search?${params.toString()}`);
    if (!res || !res.ok) return null;
    const data = await parseApiJson<{ results: CVDocument[] }>(res, 'Erreur recherche CV');
    return data.results;
  };

  const logoutUser = () => {
    savePersistedSession(null);
    setSessionToken(null);
    userRef.current = null;
    setUser(null);
    setUnlockedTemplateIds([]);
    setUserSubscriptions([]);
    setPurchaseGateTarget(null);
    setCvList([]);
    setActiveCvId('');
    setCoverLetters([]);
    setActiveLetterId('');
    setApplications([]);
    setFavoriteTemplateIds([]);
    setTransactions([]);
    adminInitialTabAppliedRef.current = false;
    setDashboardTab('overview');
    setRouteState('login');
    notify('Session fermée.', 'info');
  };

  const clearPendingFedapayTx = () => {
    setPendingFedapayTxId(null);
    try {
      sessionStorage.removeItem('wmcv.pending_fedapay_tx');
    } catch {
      // ignore storage errors
    }
  };

  const verifyFedapayTransaction = async (transactionId: string): Promise<boolean> => {
    const cleanId = transactionId.trim();
    if (!/^\d+$/.test(cleanId)) {
      notify('Identifiant de transaction FedaPay invalide.', 'error');
      return false;
    }
    if (!sessionToken) {
      notify('Connectez-vous pour finaliser la vérification du paiement.', 'info');
      return false;
    }
    try {
      const res = await dbFetch('/api/fedapay/verify', {
        method: 'POST',
        body: JSON.stringify({ transactionId: cleanId }),
      });
      if (!res) return false;
      const data = await parseApiJson<{
        credited: boolean;
        kind?: 'subscription' | 'credits';
        alreadyCredited?: boolean;
        status: string;
        transaction?: CreditTransaction;
        balanceAfter?: number;
        pack?: { credits: number; label: string };
        plan?: SubscriptionPlan;
        subscription?: UserSubscriptionRecord;
      }>(res, 'Impossible de vérifier le paiement FedaPay.');

      if (data.credited && data.kind === 'subscription' && data.subscription) {
        clearPendingFedapayTx();
        try {
          sessionStorage.removeItem('wmcv.pending_unlock_template');
        } catch {
          // ignore storage errors
        }
        setUserSubscriptions((prev) => {
          const next = prev.filter((s) => s.id !== data.subscription!.id);
          return [data.subscription!, ...next];
        });
        await refreshSubscriptions();
        setDashboardTab('credits');
        setRouteState('workspace');
        notify(
          data.alreadyCredited
            ? `Paiement confirmé : votre formule « ${data.plan?.name || data.subscription.planKey} » est déjà active.`
            : `Abonnement « ${data.plan?.name || data.subscription.planKey} » activé avec succès !`,
          'success'
        );
        return true;
      }

      if (data.credited && data.transaction) {
        setTransactions((prev) => {
          if (prev.some((t) => t.id === data.transaction!.id)) return prev;
          return [data.transaction!, ...prev];
        });
        clearPendingFedapayTx();

        // Check if the user started FedaPay specifically to unlock a paid CV template
        let pendingUnlock: { id: string; name?: string } | null = null;
        try {
          const raw = sessionStorage.getItem('wmcv.pending_unlock_template');
          if (raw) {
            sessionStorage.removeItem('wmcv.pending_unlock_template');
            const parsed = JSON.parse(raw) as { id?: string; name?: string };
            if (parsed && typeof parsed.id === 'string' && parsed.id.trim()) {
              pendingUnlock = { id: parsed.id.trim(), name: parsed.name?.trim() };
            }
          }
        } catch {
          pendingUnlock = null;
        }

        if (pendingUnlock) {
          const unlockRes = await unlockTemplate(pendingUnlock.id, pendingUnlock.name);
          if (unlockRes.ok) {
            const safeTplId = VALID_TEMPLATE_IDS.has(pendingUnlock.id)
              ? pendingUnlock.id
              : DEFAULT_TEMPLATE_ID;
            setActiveCv((prev) => ({ ...prev, templateId: safeTplId }));
            setDashboardTab('studio');
            setStudioSubTab('editor');
            setRouteState('workspace');
            notify(
              data.alreadyCredited
                ? `Paiement confirmé — modèle « ${pendingUnlock.name || safeTplId} » débloqué !`
                : `+${data.pack?.credits || data.transaction.amount} crédits FedaPay — « ${pendingUnlock.name || safeTplId} » débloqué et ouvert dans le Studio !`,
              'success'
            );
            return true;
          }
          setRouteState('templates');
          notify(
            `+${data.pack?.credits || data.transaction.amount} crédits ajoutés via FedaPay. ${unlockRes.error || 'Complétez votre solde pour débloquer ce modèle.'}`,
            'info'
          );
          return true;
        }

        setDashboardTab('credits');
        setRouteState('workspace');
        notify(
          data.alreadyCredited
            ? `Paiement confirmé : votre pack ${data.pack?.label || ''} est déjà crédité.`
            : `+${data.pack?.credits || data.transaction.amount} crédits ajoutés via FedaPay !`,
          'success'
        );
        return true;
      }

      if (['declined', 'canceled', 'refunded'].includes(data.status)) {
        clearPendingFedapayTx();
        try {
          sessionStorage.removeItem('wmcv.pending_unlock_template');
        } catch {
          // ignore storage errors
        }
        notify('Paiement annulé ou refusé par FedaPay.', 'error');
        return false;
      }

      notify('Paiement en attente de confirmation Mobile Money / carte. Réessayez dans un instant.', 'info');
      return false;
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : 'Erreur lors de la vérification FedaPay.',
        'error'
      );
      return false;
    }
  };

  useEffect(() => {
    if (!sessionToken || fedapayCheckRanRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const isReturn = params.get('fedapay') === 'return';
    const urlTxId = (params.get('id') || params.get('transaction_id') || '').trim();
    const targetTxId = /^\d+$/.test(urlTxId) ? urlTxId : (isReturn ? pendingFedapayTxId : null);
    if (!targetTxId) return;

    fedapayCheckRanRef.current = true;
    const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
    window.history.replaceState({}, '', cleanUrl);
    void verifyFedapayTransaction(targetTxId);
  }, [sessionToken]);

  const startFedapayCheckout = async (
    packId: string,
    options?: { unlockTemplateId?: string; unlockTemplateName?: string }
  ): Promise<void> => {
    if (!sessionToken || !user) {
      setRouteState('login');
      notify('Connectez-vous pour acheter des crédits via FedaPay.', 'info');
      return;
    }
    const res = await dbFetch('/api/fedapay/checkout', {
      method: 'POST',
      body: JSON.stringify({ packId }),
    });
    if (!res) {
      throw new Error('Session utilisateur requise.');
    }
    const data = await parseApiJson<{
      transactionId: string;
      checkoutUrl: string;
    }>(res, 'Impossible de démarrer le paiement FedaPay.');

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(data.checkoutUrl);
    } catch {
      throw new Error('Lien de paiement FedaPay invalide.');
    }
    if (
      parsedUrl.protocol !== 'https:' ||
      (parsedUrl.hostname !== 'fedapay.com' && !parsedUrl.hostname.endsWith('.fedapay.com'))
    ) {
      throw new Error('Domaine de paiement FedaPay non autorisé.');
    }

    setPendingFedapayTxId(data.transactionId);
    try {
      sessionStorage.setItem('wmcv.pending_fedapay_tx', data.transactionId);
      if (options?.unlockTemplateId) {
        sessionStorage.setItem(
          'wmcv.pending_unlock_template',
          JSON.stringify({
            id: options.unlockTemplateId,
            name: options.unlockTemplateName || options.unlockTemplateId,
          })
        );
      } else {
        sessionStorage.removeItem('wmcv.pending_unlock_template');
      }
    } catch {
      // ignore storage errors
    }

    window.location.assign(parsedUrl.toString());
  };

  const startSubscriptionCheckout = async (planKey: SubscriptionPlanKey): Promise<void> => {
    if (!sessionToken || !user) {
      setRouteState('login');
      notify('Connectez-vous pour activer un Pass.', 'info');
      return;
    }
    const res = await dbFetch('/api/fedapay/checkout', {
      method: 'POST',
      body: JSON.stringify({ planKey }),
    });
    if (!res) {
      throw new Error('Session utilisateur requise.');
    }
    const data = await parseApiJson<{
      transactionId: string;
      checkoutUrl: string;
    }>(res, 'Impossible de démarrer le paiement FedaPay.');

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(data.checkoutUrl);
    } catch {
      throw new Error('Lien de paiement FedaPay invalide.');
    }
    if (
      parsedUrl.protocol !== 'https:' ||
      (parsedUrl.hostname !== 'fedapay.com' && !parsedUrl.hostname.endsWith('.fedapay.com'))
    ) {
      throw new Error('Domaine de paiement FedaPay non autorisé.');
    }

    setPendingFedapayTxId(data.transactionId);
    try {
      sessionStorage.setItem('wmcv.pending_fedapay_tx', data.transactionId);
      sessionStorage.removeItem('wmcv.pending_unlock_template');
    } catch {
      // ignore storage errors
    }

    window.location.assign(parsedUrl.toString());
  };

  const subscriptionEntitlements = useMemo(
    () => computeSubscriptionEntitlements(userSubscriptions),
    [userSubscriptions]
  );
  const hasActiveAiSubscription =
    user?.role === 'administrateur' || subscriptionEntitlements.hasAi;
  const hasActiveOnlineCvSubscription =
    user?.role === 'administrateur' || subscriptionEntitlements.hasOnlineCv;
  const hasActivePass = hasActiveAiSubscription;
  const hasAnyPaidAccess =
    user?.role === 'administrateur' ||
    subscriptionEntitlements.hasAi ||
    unlockedTemplateIds.length > 0;

  useEffect(() => {
    if (!sessionToken) {
      setCvDownloadQuotas(loadDownloadQuotas(user?.id ?? null));
    }
  }, [user?.id, sessionToken]);

  const refreshCvDownloadQuotas = async (): Promise<void> => {
    if (!sessionToken) {
      setCvDownloadQuotas(loadDownloadQuotas(userRef.current?.id ?? null));
      return;
    }
    try {
      const res = await fetch(apiUrl('/api/db/cv-download-quotas'), {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      const data = (await res.json()) as { quotas?: unknown };
      const sanitized = sanitizeDownloadQuotas(data?.quotas);
      setCvDownloadQuotas(sanitized);
      saveDownloadQuotas(userRef.current?.id ?? null, sanitized);
    } catch {
      // keep existing cache on transient network error
    }
  };

  const canExportTemplate = (templateId: string): boolean => {
    if (user?.role === 'administrateur') return true;
    if (unlockedTemplateIds.includes(templateId)) return true;
    return subscriptionEntitlements.passIncludedTemplateIds.includes(templateId);
  };

  const getTemplateDownloadInfo = (templateId: string): CvDownloadQuotaStatus =>
    canDownloadWithQuota({
      templateId,
      quotas: cvDownloadQuotas,
      isAdmin: user?.role === 'administrateur',
    });

  const consumeCvDownload = async (
    templateId: string
  ): Promise<{ ok: boolean; status: CvDownloadQuotaStatus; error?: string }> => {
    const isAdmin = userRef.current?.role === 'administrateur';
    if (!sessionToken || !userRef.current) {
      const pre = canDownloadWithQuota({
        templateId,
        quotas: cvDownloadQuotas,
        isAdmin,
      });
      if (!pre.ok) {
        return {
          ok: false,
          status: pre,
          error:
            pre.reason === 'total_limit'
              ? `Limite globale atteinte (${pre.totalUsed}/${pre.maxTotal} téléchargements PDF).`
              : pre.reason === 'model_limit'
                ? `Limite de ${pre.maxModels} modèles différents atteinte. Utilisez vos modèles déjà entamés.`
                : `Limite atteinte pour ce modèle (${pre.templateUsed}/${pre.maxPerTemplate}).`,
        };
      }
      const next = recordCvDownload(templateId);
      return { ok: true, status: next };
    }

    try {
      const res = await dbFetch('/api/db/cv-download-quotas/consume', {
        method: 'POST',
        body: JSON.stringify({ templateId }),
      });
      if (!res) {
        return {
          ok: false,
          status: getTemplateDownloadInfo(templateId),
          error: 'Session expirée. Veuillez vous reconnecter.',
        };
      }
      const data = (await res.json().catch(() => ({}))) as {
        allowed?: boolean;
        ok?: boolean;
        reason?: 'template_limit' | 'model_limit' | 'total_limit';
        quotas?: unknown;
        status?: CvDownloadQuotaStatus;
        error?: string;
      };
      if (data.quotas !== undefined) {
        const sanitized = sanitizeDownloadQuotas(data.quotas);
        setCvDownloadQuotas(sanitized);
        saveDownloadQuotas(userRef.current?.id ?? null, sanitized);
      }
      const nextStatus: CvDownloadQuotaStatus =
        data.status ||
        canDownloadWithQuota({
          templateId,
          quotas: data.quotas ? sanitizeDownloadQuotas(data.quotas) : cvDownloadQuotas,
          isAdmin,
        });
      if (res.status === 429 || data.allowed === false || !res.ok) {
        return {
          ok: false,
          status: nextStatus,
          error:
            data.error ||
            (nextStatus.reason === 'total_limit'
              ? `Limite globale atteinte (${nextStatus.totalUsed}/${nextStatus.maxTotal} téléchargements PDF).`
              : nextStatus.reason === 'model_limit'
                ? `Limite de ${nextStatus.maxModels} modèles différents atteinte. Utilisez vos modèles déjà entamés.`
                : `Limite atteinte pour ce modèle (${nextStatus.templateUsed}/${nextStatus.maxPerTemplate}).`),
        };
      }
      return { ok: true, status: nextStatus };
    } catch {
      return {
        ok: false,
        status: getTemplateDownloadInfo(templateId),
        error: 'Impossible de vérifier votre quota PDF côté serveur. Vérifiez votre connexion.',
      };
    }
  };

  const recordCvDownload = (templateId: string): CvDownloadQuotaStatus => {
    const isAdmin = user?.role === 'administrateur';
    const nextQuotas = isAdmin
      ? cvDownloadQuotas
      : incrementTemplateDownload(cvDownloadQuotas, templateId);
    if (!isAdmin) {
      setCvDownloadQuotas(nextQuotas);
      saveDownloadQuotas(user?.id ?? null, nextQuotas);
    }
    return canDownloadWithQuota({
      templateId,
      quotas: nextQuotas,
      isAdmin,
    });
  };

  const resetTemplateDownloadQuota = (templateId: string) => {
    setCvDownloadQuotas((prev) => {
      const next = resetTemplateDownloads(prev, templateId);
      saveDownloadQuotas(user?.id ?? null, next);
      return next;
    });
  };

  const purchaseCredits = (_credits: number, _priceFcfa: number, _label: string) => {
    setDashboardTab('credits');
    notify('Sélectionnez une formule ou un pack pour payer via FedaPay.', 'info');
  };

  const ensureCredits = (amount: number, actionLabel?: string): boolean => {
    if (amount <= 0) return true;
    if (!user) {
      notify('Connectez-vous pour utiliser vos crédits.', 'error');
      return false;
    }
    if (creditsBalance < amount) {
      notify(
        `Solde insuffisant (${creditsBalance} cr. disponibles, ${amount} cr. requis${actionLabel ? ` pour ${actionLabel}` : ''}). Rechargez via FedaPay.`,
        'error'
      );
      return false;
    }
    return true;
  };

  const getAiActionCost = (actionKey: AiActionKey): number => {
    if (hasActiveAiSubscription) return 0;
    return getAiActionCostCredits(actionKey, aiCreditCosts);
  };

  const spendCredits = (amount: number, label: string, actionKey?: AiActionKey): boolean => {
    if (actionKey) {
      if (!user) {
        notify('Connectez-vous depuis le Dashboard pour utiliser les outils IA.', 'error');
        return false;
      }
      if (!hasActiveAiSubscription) {
        notify(
          'Un Pass Sprint 30j ou Pass Recherche 90j actif est requis pour utiliser les outils IA. Rendez-vous dans Mon espace → Pass & Achats.',
          'error'
        );
        return false;
      }
      if (sessionToken) {
        void dbFetch('/api/db/credits/move', {
          method: 'POST',
          body: JSON.stringify({
            type: 'credit.spend',
            amount: 0,
            label,
            actionKey,
          }),
        }).catch(() => {});
      }
      return true;
    }

    const resolvedAmount = amount;
    if (resolvedAmount <= 0) {
      return true;
    }
    if (!user) {
      notify('Connectez-vous depuis le Dashboard pour utiliser vos crédits.', 'error');
      return false;
    }
    if (creditsBalance < resolvedAmount) {
      notify(
        `Solde insuffisant (${creditsBalance} crédits disponibles, ${resolvedAmount} requis).`,
        'error'
      );
      return false;
    }
    const nextBalance = creditsBalance - resolvedAmount;
    const tx: CreditTransaction = {
      id: `tx_${Date.now().toString(36)}`,
      type: 'credit.spend',
      amount: -resolvedAmount,
      label,
      createdAt: new Date().toISOString(),
      balanceAfter: nextBalance,
    };
    setTransactions((prev) => [tx, ...prev]);

    if (sessionToken) {
      void dbFetch('/api/db/credits/move', {
        method: 'POST',
        body: JSON.stringify({
          type: 'credit.spend',
          amount: -resolvedAmount,
          label,
          ...(actionKey ? { actionKey } : {}),
        }),
      })
        .then(async (res) => {
          if (!res) return;
          if (!res.ok) {
            const payload = await res.json().catch(() => ({} as { error?: string }));
            setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
            if (payload?.error) notify(payload.error, 'error');
            return;
          }
          const payload = (await res.json().catch(() => null)) as {
            free?: boolean;
            transaction?: CreditTransaction | null;
          } | null;
          if (payload?.free) {
            setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
            void refreshAiCreditCosts();
          } else if (payload?.transaction) {
            setTransactions((prev) =>
              prev.map((item) => (item.id === tx.id ? payload.transaction! : item))
            );
          }
        })
        .catch(() => {});
    }
    return true;
  };

  const activeCv = cvList.find((c) => c.id === activeCvId) || cvList[0] || INITIAL_CV_DOCUMENT;

  const scheduleCvDbSync = (doc: CVDocument) => {
    if (!sessionToken) return;
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      void dbFetch(`/api/db/cvs/${encodeURIComponent(doc.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ cv: doc }),
      }).catch(() => {});
    }, 900);
  };

  const updateCvById = (
    id: string,
    updater: CVDocument | ((prev: CVDocument) => CVDocument)
  ) => {
    setCvList((prev) =>
      prev.map((doc) => {
        if (doc.id !== id) return doc;
        const next = typeof updater === 'function' ? updater(doc) : updater;
        const updatedDoc = { ...next, updatedAt: new Date().toISOString() };
        scheduleCvDbSync(updatedDoc);
        return updatedDoc;
      })
    );
  };

  const setActiveCv = (updater: CVDocument | ((prev: CVDocument) => CVDocument)) => {
    if (!activeCv?.id) return;
    updateCvById(activeCv.id, updater);
  };

  const selectCv = (id: string, opts?: { openTarget?: 'studio' | 'online-cv' }) => {
    setActiveCvId(id);
    if (opts?.openTarget === 'online-cv') {
      return;
    }
    setCvEditorOpen(true);
    setStudioSubTab('editor');
    setDashboardTab('studio');
    setRoute('workspace');
  };

  const createNewCv = (
    templateId = DEFAULT_TEMPLATE_ID,
    opts?: {
      allowLockedPreview?: boolean;
      bypassGate?: boolean;
      portfolioTheme?: PortfolioThemeId;
      openTarget?: 'studio' | 'online-cv';
    }
  ): string | null => {
    const isOnlineTarget = opts?.openTarget === 'online-cv';
    if (!isOnlineTarget && !opts?.bypassGate && userRef.current && !hasAnyPaidAccess) {
      setPurchaseGateTarget('cv');
      return null;
    }
    const resolvedTemplateId =
      !isOnlineTarget &&
      !opts?.allowLockedPreview &&
      user &&
      user.role !== 'administrateur' &&
      !unlockedTemplateIds.includes(templateId) &&
      !subscriptionEntitlements.passIncludedTemplateIds.includes(templateId)
        ? unlockedTemplateIds[0] ||
          subscriptionEntitlements.passIncludedTemplateIds[0] ||
          templateId
        : templateId;
    if (!isOnlineTarget && !opts?.allowLockedPreview && userRef.current?.role !== 'administrateur') {
      const quotaCheck = canDownloadWithQuota({
        templateId: resolvedTemplateId,
        quotas: cvDownloadQuotas,
        isAdmin: false,
      });
      if (!quotaCheck.ok) {
        notify(
          quotaCheck.reason === 'total_limit'
            ? `Limite globale atteinte (${MAX_TOTAL_CV_DOWNLOADS}/${MAX_TOTAL_CV_DOWNLOADS} téléchargements utilisés).`
            : quotaCheck.reason === 'model_limit'
              ? `Limite de ${MAX_DISTINCT_TEMPLATES} modèles différents atteinte. Utilisez vos modèles déjà entamés.`
              : `Limite atteinte pour ce modèle (${MAX_DOWNLOADS_PER_TEMPLATE}/${MAX_DOWNLOADS_PER_TEMPLATE} utilisations). Choisissez un autre modèle.`,
          'error'
        );
        return null;
      }
      const existingUsesCount = cvList.filter(
        (doc) => doc.templateId === resolvedTemplateId
      ).length;
      if (existingUsesCount >= MAX_DOWNLOADS_PER_TEMPLATE) {
        notify(
          `Vous utilisez déjà ce modèle sur ${MAX_DOWNLOADS_PER_TEMPLATE} CV (maximum autorisé par modèle). Choisissez un autre modèle.`,
          'error'
        );
        return null;
      }
    }
    const newDoc: CVDocument = user
      ? {
          id: `cv_${Date.now().toString(36)}`,
          docTitle: isOnlineTarget
            ? `CV en ligne ${cvList.length + 1}`
            : `Nouveau CV ${cvList.length + 1}`,
          templateId: resolvedTemplateId,
          ...(opts?.portfolioTheme ? { portfolioTheme: opts.portfolioTheme } : {}),
          updatedAt: new Date().toISOString(),
          personal: {
            fullName: user.fullName || '',
            title: '',
            email: user.email || '',
            phone: '',
            location: '',
            linkedin: '',
            website: '',
            summary: '',
          },
          experiences: [],
          education: [],
          skills: [],
          languages: [],
          certifications: [],
          projects: [],
          internships: [],
          volunteering: [],
          publications: [],
          achievements: [],
          interests: [],
          references: '',
          sectionOrder: [...INITIAL_CV_DOCUMENT.sectionOrder],
          hiddenSections: [],
        }
      : {
          ...INITIAL_CV_DOCUMENT,
          id: `cv_${Date.now().toString(36)}`,
          docTitle: isOnlineTarget
            ? `CV en ligne ${cvList.length + 1}`
            : `Nouveau CV ${cvList.length + 1}`,
          templateId: resolvedTemplateId,
          ...(opts?.portfolioTheme ? { portfolioTheme: opts.portfolioTheme } : {}),
          updatedAt: new Date().toISOString(),
        };
    setCvList((prev) => [newDoc, ...prev]);
    setActiveCvId(newDoc.id);
    if (isOnlineTarget) {
      setDashboardTab('online-cv');
      setRoute('workspace');
      notify('Nouveau CV en ligne créé ! Personnalisez-le et publiez-le.', 'success');
    } else {
      setCvEditorOpen(true);
      setStudioSubTab('editor');
      setDashboardTab('studio');
      setRoute('workspace');
      notify('Nouveau document CV créé dans le Studio.', 'success');
    }
    if (sessionToken) {
      void dbFetch(`/api/db/cvs/${encodeURIComponent(newDoc.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ cv: newDoc }),
      }).catch(() => {});
    }
    return newDoc.id;
  };

  const openImportModal = () => {
    if (userRef.current && !hasAnyPaidAccess) {
      setPurchaseGateTarget('cv');
      return;
    }
    setIsImportModalOpen(true);
  };
  const closeImportModal = () => setIsImportModalOpen(false);

  const openCreateCvPicker = () => {
    if (userRef.current && !hasAnyPaidAccess) {
      setPurchaseGateTarget('cv');
      return;
    }
    setIsCreateCvPickerOpen(true);
  };
  const closeCreateCvPicker = () => setIsCreateCvPickerOpen(false);

  const openAtsForApplication = (app: JobApplication) => {
    if (!userRef.current) {
      setRouteState('login');
      notify('Connectez-vous pour utiliser l’analyseur ATS CV + Lettre.', 'info');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (
      !canAccessGateTarget('ats', {
        isAdmin: userRef.current.role === 'administrateur',
        hasActiveAiSubscription,
        hasActiveOnlineCvSubscription,
        hasAnyPaidAccess,
      })
    ) {
      setPurchaseGateTarget('ats');
      return;
    }
    setAtsPrefill({
      applicationId: app.id,
      cvId: app.cvId && cvList.some((c) => c.id === app.cvId) ? app.cvId : undefined,
      company: app.company,
      role: app.role,
      location: app.location,
      notes: app.notes,
    });
    setDashboardTab('ats');
    setRouteState('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const clearAtsPrefill = () => setAtsPrefill(null);

  // Agent 3: Effecteur — injecte le JSON strict dans un nouveau CV et ouvre le Studio A4
  const importStructuredCv = (
    payload: ImportedStructuredCvPayload,
    templateId = activeCv?.templateId || DEFAULT_TEMPLATE_ID,
    opts?: { openStudio?: boolean }
  ): CVDocument => {
    const uid = (prefix: string, idx: number) =>
      `${prefix}_${Date.now().toString(36)}_${idx}`;

    const orderedSections: CVSectionKey[] = [];
    if (payload.personal.summary?.trim()) orderedSections.push('profile');
    if (payload.experiences.length > 0) orderedSections.push('experiences');
    if (payload.education.length > 0) orderedSections.push('education');
    if (payload.skills.length > 0) orderedSections.push('skills');
    if (payload.languages.length > 0) orderedSections.push('languages');
    if (payload.certifications.length > 0) orderedSections.push('certifications');
    if (payload.projects.length > 0) orderedSections.push('projects');
    if (payload.internships.length > 0) orderedSections.push('internships');
    if (payload.volunteering.length > 0) orderedSections.push('volunteering');
    if (payload.achievements.length > 0) orderedSections.push('achievements');
    if (payload.publications.length > 0) orderedSections.push('publications');
    if (payload.interests.length > 0) orderedSections.push('interests');
    if (payload.references?.trim()) orderedSections.push('references');

    const finalSectionOrder: CVSectionKey[] =
      orderedSections.length > 0
        ? orderedSections
        : ['profile', 'experiences', 'education', 'skills', 'languages'];

    const safeTemplateId = VALID_TEMPLATE_IDS.has(templateId)
      ? templateId
      : DEFAULT_TEMPLATE_ID;

    const importedDoc: CVDocument = {
      id: `cv_${Date.now().toString(36)}`,
      docTitle:
        payload.docTitle.trim() ||
        (payload.personal.fullName.trim()
          ? `CV — ${payload.personal.fullName.trim()}`
          : `CV importé ${cvList.length + 1}`),
      templateId: safeTemplateId,
      updatedAt: new Date().toISOString(),
      personal: {
        fullName: payload.personal.fullName || '',
        title: payload.personal.title || '',
        email: payload.personal.email || '',
        phone: payload.personal.phone || '',
        location: payload.personal.location || '',
        linkedin: payload.personal.linkedin || '',
        website: payload.personal.website || '',
        summary: payload.personal.summary || '',
      },
      experiences: payload.experiences.map((exp, idx) => ({
        ...exp,
        id: uid('exp', idx),
      })),
      education: payload.education.map((edu, idx) => ({
        ...edu,
        id: uid('edu', idx),
      })),
      skills: payload.skills.map((sk, idx) => ({
        ...sk,
        id: uid('sk', idx),
      })),
      languages: payload.languages.map((lang, idx) => ({
        ...lang,
        id: uid('lang', idx),
      })),
      certifications: payload.certifications.map((cert, idx) => ({
        ...cert,
        id: uid('cert', idx),
      })),
      projects: payload.projects.map((proj, idx) => ({
        ...proj,
        id: uid('proj', idx),
      })),
      internships: payload.internships.map((st, idx) => ({
        ...st,
        id: uid('intern', idx),
      })),
      volunteering: payload.volunteering.map((vol, idx) => ({
        ...vol,
        id: uid('vol', idx),
      })),
      publications: [...payload.publications],
      achievements: [...payload.achievements],
      interests: [...payload.interests],
      references: payload.references || '',
      sectionOrder: finalSectionOrder,
      hiddenSections: [],
    };

    setCvList((prev) => [importedDoc, ...prev]);
    setActiveCvId(importedDoc.id);
    if (opts?.openStudio !== false) {
      setCvEditorOpen(true);
      setStudioSubTab('editor');
      setDashboardTab('studio');
      setRoute('workspace');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify('CV importé et affiché dans le Studio A4.', 'success');
    } else {
      notify('CV généré avec succès dans le Studio AI.', 'success');
    }
    if (sessionToken) {
      void dbFetch(`/api/db/cvs/${encodeURIComponent(importedDoc.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ cv: importedDoc }),
      }).catch(() => {});
    }
    return importedDoc;
  };

  const duplicateCv = (id: string) => {
    const source = cvList.find((c) => c.id === id);
    if (!source) return;
    if (userRef.current?.role !== 'administrateur') {
      const quotaCheck = canDownloadWithQuota({
        templateId: source.templateId,
        quotas: cvDownloadQuotas,
        isAdmin: false,
      });
      if (!quotaCheck.ok) {
        notify(
          quotaCheck.reason === 'total_limit'
            ? `Limite globale atteinte (${MAX_TOTAL_CV_DOWNLOADS}/${MAX_TOTAL_CV_DOWNLOADS} téléchargements utilisés).`
            : quotaCheck.reason === 'model_limit'
              ? `Limite de ${MAX_DISTINCT_TEMPLATES} modèles différents atteinte. Utilisez vos modèles déjà entamés.`
              : `Limite atteinte pour ce modèle (${MAX_DOWNLOADS_PER_TEMPLATE}/${MAX_DOWNLOADS_PER_TEMPLATE} utilisations). Duplication bloquée.`,
          'error'
        );
        return;
      }
      const existingUsesCount = cvList.filter(
        (doc) => doc.templateId === source.templateId
      ).length;
      if (existingUsesCount >= MAX_DOWNLOADS_PER_TEMPLATE) {
        notify(
          `Vous utilisez déjà ce modèle sur ${MAX_DOWNLOADS_PER_TEMPLATE} CV (maximum autorisé par modèle).`,
          'error'
        );
        return;
      }
    }
    const copy: CVDocument = {
      ...JSON.parse(JSON.stringify(source)),
      id: `cv_${Date.now().toString(36)}`,
      docTitle: `${source.docTitle} (Copie)`,
      updatedAt: new Date().toISOString(),
    };
    setCvList((prev) => [copy, ...prev]);
    setActiveCvId(copy.id);
    setStudioSubTab('editor');
    setDashboardTab('studio');
    setRoute('workspace');
    notify('Document CV dupliqué.', 'success');
    if (sessionToken) {
      void dbFetch(`/api/db/cvs/${encodeURIComponent(copy.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ cv: copy }),
      }).catch(() => {});
    }
  };

  const deleteCv = (id: string) => {
    if (cvList.length <= 1) {
      notify('Vous devez conserver au moins un document CV.', 'error');
      return;
    }
    setCvList((prev) => prev.filter((c) => c.id !== id));
    if (activeCvId === id) {
      const remaining = cvList.find((c) => c.id !== id);
      if (remaining) setActiveCvId(remaining.id);
    }
    notify('CV supprimé.', 'info');
    if (sessionToken) {
      void dbFetch(`/api/db/cvs/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  };

  const toggleFavoriteTemplate = (id: string) => {
    setFavoriteTemplateIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (sessionToken) {
        void dbFetch('/api/db/favorites', {
          method: 'PUT',
          body: JSON.stringify({ favoriteTemplateIds: next }),
        }).catch(() => {});
      }
      return next;
    });
  };

  const openTemplateInStudio = (templateId: string) => {
    const safeId = VALID_TEMPLATE_IDS.has(templateId) ? templateId : DEFAULT_TEMPLATE_ID;
    const isAdmin = userRef.current?.role === 'administrateur';
    const unlocked =
      isAdmin ||
      unlockedTemplateIds.includes(safeId) ||
      subscriptionEntitlements.passIncludedTemplateIds.includes(safeId);
    if (userRef.current && !hasAnyPaidAccess && !unlocked) {
      setPurchaseGateTarget('cv');
      return;
    }
    setActiveCv((prev) => ({ ...prev, templateId: safeId }));
    setCvEditorOpen(true);
    setStudioSubTab('editor');
    setDashboardTab('studio');
    setRoute('workspace');
    if (unlocked) {
      notify('Modèle appliqué sans perte de vos données.', 'success');
    } else {
      const unitCredits = getEffectiveTemplatePriceCredits(safeId, templatePrices);
      notify(
        `Mode aperçu & édition activé. Débloquez ce modèle (${unitCredits} crédit${unitCredits > 1 ? 's' : ''}) ou activez un Pass pour télécharger le PDF.`,
        'info'
      );
    }
  };

  const activeLetter =
    coverLetters.find((l) => l.id === activeLetterId) ||
    coverLetters[0] ||
    INITIAL_COVER_LETTER_DOCUMENT;

  const scheduleLetterDbSync = (letter: CoverLetterDocument) => {
    if (!sessionToken) return;
    if (letterSyncTimerRef.current) {
      window.clearTimeout(letterSyncTimerRef.current);
    }
    letterSyncTimerRef.current = window.setTimeout(() => {
      void dbFetch(`/api/db/letters/${encodeURIComponent(letter.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ letter }),
      }).catch(() => {});
    }, 900);
  };

  const updateLetterById = (
    id: string,
    updater: CoverLetterDocument | ((prev: CoverLetterDocument) => CoverLetterDocument)
  ) => {
    setCoverLetters((prev) =>
      prev.map((doc) => {
        if (doc.id !== id) return doc;
        const next = typeof updater === 'function' ? updater(doc) : updater;
        const updatedDoc = { ...next, updatedAt: new Date().toISOString() };
        scheduleLetterDbSync(updatedDoc);
        return updatedDoc;
      })
    );
  };

  const setActiveLetter = (
    updater: CoverLetterDocument | ((prev: CoverLetterDocument) => CoverLetterDocument)
  ) => {
    if (!activeLetter?.id) return;
    updateLetterById(activeLetter.id, updater);
  };

  const selectLetter = (id: string) => {
    setActiveLetterId(id);
    setLetterEditorOpen(true);
    setDashboardTab('letter');
    if (!userRef.current) {
      setRouteState('login');
      return;
    }
    setRouteState('workspace');
  };

  const createNewLetter = (opts?: {
    cvId?: string;
    company?: string;
    role?: string;
    location?: string;
    stayOnCurrentTab?: boolean;
  }): CoverLetterDocument | null => {
    if (userRef.current && !hasAnyPaidAccess) {
      setPurchaseGateTarget('letter');
      return null;
    }
    const sourceCv =
      (opts?.cvId ? cvList.find((c) => c.id === opts.cvId) : undefined) || activeCv;
    const resolvedSourceCv =
      user &&
      user.role !== 'administrateur' &&
      !unlockedTemplateIds.includes(sourceCv.templateId) &&
      !subscriptionEntitlements.passIncludedTemplateIds.includes(sourceCv.templateId)
        ? {
            ...sourceCv,
            templateId:
              unlockedTemplateIds[0] ||
              subscriptionEntitlements.passIncludedTemplateIds[0] ||
              sourceCv.templateId,
          }
        : sourceCv;
    const newLetter = buildDefaultCoverLetter(resolvedSourceCv, {
      id: `lm_${Date.now().toString(36)}`,
      company: opts?.company,
      role: opts?.role,
      location: opts?.location,
    });
    setCoverLetters((prev) => [newLetter, ...prev]);
    setActiveLetterId(newLetter.id);
    if (!opts?.stayOnCurrentTab) {
      setLetterEditorOpen(true);
      setDashboardTab('letter');
      if (!userRef.current) {
        setRouteState('login');
      } else {
        setRouteState('workspace');
      }
    }
    notify('Nouvelle lettre de motivation créée.', 'success');
    if (sessionToken) {
      void dbFetch(`/api/db/letters/${encodeURIComponent(newLetter.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ letter: newLetter }),
      }).catch(() => {});
    }
    return newLetter;
  };

  const openCoverLetterForCv = (
    cvId: string,
    opts?: { company?: string; role?: string; location?: string }
  ) => {
    if (userRef.current && !hasAnyPaidAccess) {
      setPurchaseGateTarget('letter');
      return;
    }
    if (!opts?.company && !opts?.role) {
      const existing = coverLetters.find((l) => l.linkedCvId === cvId);
      if (existing) {
        setActiveLetterId(existing.id);
        setLetterEditorOpen(true);
        setDashboardTab('letter');
        if (!userRef.current) {
          setRouteState('login');
          notify('Connectez-vous pour accéder au Studio Lettre.', 'info');
          return;
        }
        setRouteState('workspace');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }
    createNewLetter({
      cvId,
      company: opts?.company,
      role: opts?.role,
      location: opts?.location,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const duplicateLetter = (id: string) => {
    const source = coverLetters.find((l) => l.id === id);
    if (!source) return;
    const copy: CoverLetterDocument = {
      ...JSON.parse(JSON.stringify(source)),
      id: `lm_${Date.now().toString(36)}`,
      docTitle: `${source.docTitle} (Copie)`,
      updatedAt: new Date().toISOString(),
    };
    setCoverLetters((prev) => [copy, ...prev]);
    setActiveLetterId(copy.id);
    setDashboardTab('letter');
    setRoute('workspace');
    notify('Lettre de motivation dupliquée.', 'success');
    if (sessionToken) {
      void dbFetch(`/api/db/letters/${encodeURIComponent(copy.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ letter: copy }),
      }).catch(() => {});
    }
  };

  const deleteLetter = (id: string) => {
    if (coverLetters.length <= 1) {
      notify('Vous devez conserver au moins une lettre de motivation.', 'error');
      return;
    }
    setCoverLetters((prev) => prev.filter((l) => l.id !== id));
    if (activeLetterId === id) {
      const remaining = coverLetters.find((l) => l.id !== id);
      if (remaining) setActiveLetterId(remaining.id);
    }
    notify('Lettre supprimée.', 'info');
    if (sessionToken) {
      void dbFetch(`/api/db/letters/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  };

  const addApplication = (payload: Omit<JobApplication, 'id'>) => {
    const item: JobApplication = {
      ...payload,
      id: `app_${Date.now().toString(36)}`,
    };
    setApplications((prev) => [item, ...prev]);
    notify(`Candidature « ${payload.company} » ajoutée au suivi.`, 'success');
    if (sessionToken) {
      void dbFetch('/api/db/applications', {
        method: 'POST',
        body: JSON.stringify({ application: item }),
      }).catch(() => {});
    }
  };

  const updateApplication = (id: string, patch: Partial<Omit<JobApplication, 'id'>>) => {
    const cleanPatch: Partial<Omit<JobApplication, 'id'>> = { ...patch };
    setApplications((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...cleanPatch } : a))
    );
    notify('Candidature mise à jour.', 'success');
    if (sessionToken) {
      void dbFetch(`/api/db/applications/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(cleanPatch),
      }).catch(() => {});
    }
  };

  const updateApplicationStatus = (id: string, status: JobApplicationStatus) => {
    setApplications((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status } : a))
    );
    notify('Statut de candidature mis à jour.', 'info');
    if (sessionToken) {
      void dbFetch(`/api/db/applications/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }).catch(() => {});
    }
  };

  const deleteApplication = (id: string) => {
    setApplications((prev) => prev.filter((a) => a.id !== id));
    notify('Candidature retirée du suivi.', 'info');
    if (sessionToken) {
      void dbFetch(`/api/db/applications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  };

  const listFedapayPayments = async (): Promise<FedapayPaymentRecord[]> => {
    const res = await dbFetch('/api/fedapay/payments');
    if (!res) return [];
    const data = await parseApiJson<{ payments: FedapayPaymentRecord[] }>(
      res,
      'Impossible de charger l’historique des paiements FedaPay.',
      { silentFallback: { payments: [] } }
    );
    return Array.isArray(data.payments) ? data.payments : [];
  };

  const listOnlineCvs = async (): Promise<OnlineCVRecord[]> => {
    const res = await dbFetch('/api/online-cvs');
    if (!res) return [];
    const data = await parseApiJson<{ onlineCvs: OnlineCVRecord[] }>(
      res,
      'Impossible de charger vos CV en ligne.',
      { silentFallback: { onlineCvs: [] } }
    );
    return Array.isArray(data.onlineCvs) ? data.onlineCvs : [];
  };

  const saveOnlineCv = async (params: {
    cv: CVDocument;
    slug: string;
    isPublic: boolean;
    showContact: boolean;
    allowPdfDownload: boolean;
    isOpenToWork?: boolean;
    availabilityStatus?: TalentAvailabilityStatus;
    preferredWorkModes?: TalentWorkMode[];
    experienceYears?: number | null;
    targetSector?: string | null;
    salaryExpectation?: string | null;
    commitMessage?: string | null;
  }): Promise<OnlineCVRecord> => {
    if (!sessionToken) {
      throw new Error('Connectez-vous pour publier un CV en ligne.');
    }
    // Ensure the parent CV document exists in SQL before creating/updating its online snapshot.
    const cvRes = await dbFetch(`/api/db/cvs/${encodeURIComponent(params.cv.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ cv: params.cv }),
    });
    if (cvRes && !cvRes.ok) {
      await parseApiJson(cvRes, 'Impossible de synchroniser ce CV avant publication.');
    }

    const res = await dbFetch('/api/online-cvs', {
      method: 'PUT',
      body: JSON.stringify({
        cvId: params.cv.id,
        slug: params.slug,
        isPublic: params.isPublic,
        showContact: params.showContact,
        allowPdfDownload: params.allowPdfDownload,
        ...(params.isOpenToWork !== undefined ? { isOpenToWork: params.isOpenToWork } : {}),
        ...(params.availabilityStatus !== undefined
          ? { availabilityStatus: params.availabilityStatus }
          : {}),
        ...(params.preferredWorkModes !== undefined
          ? { preferredWorkModes: params.preferredWorkModes }
          : {}),
        ...(params.experienceYears !== undefined
          ? { experienceYears: params.experienceYears }
          : {}),
        ...(params.targetSector !== undefined ? { targetSector: params.targetSector } : {}),
        ...(params.salaryExpectation !== undefined
          ? { salaryExpectation: params.salaryExpectation }
          : {}),
        ...(params.commitMessage?.trim()
          ? { commitMessage: params.commitMessage.trim().slice(0, 160) }
          : {}),
        snapshot: params.cv,
      }),
    });
    if (!res) {
      throw new Error('Session expirée. Veuillez vous reconnecter.');
    }
    const data = await parseApiJson<{ onlineCv: OnlineCVRecord }>(
      res,
      'Impossible de publier ce CV en ligne.'
    );
    return data.onlineCv;
  };

  const deleteOnlineCv = async (onlineCvId: string): Promise<void> => {
    const res = await dbFetch(`/api/online-cvs/${encodeURIComponent(onlineCvId)}`, {
      method: 'DELETE',
    });
    if (!res) {
      throw new Error('Session expirée. Veuillez vous reconnecter.');
    }
    await parseApiJson(res, 'Impossible de supprimer ce CV en ligne.');
  };

  const uploadPortfolioImage = async (
    dataUrl: string
  ): Promise<{ url: string; storage: 'upload' | 'inline' }> => {
    if (!sessionToken) {
      return { url: dataUrl, storage: 'inline' };
    }
    try {
      const res = await dbFetch('/api/uploads/portfolio-image', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      if (!res || !res.ok) {
        return { url: dataUrl, storage: 'inline' };
      }
      const payload = (await res.json()) as { url?: string; storage?: string };
      if (payload && typeof payload.url === 'string' && payload.url.startsWith('/uploads/')) {
        return { url: payload.url, storage: 'upload' };
      }
      return { url: dataUrl, storage: 'inline' };
    } catch {
      return { url: dataUrl, storage: 'inline' };
    }
  };

  const getMcpInfo = async (): Promise<{
    endpointUrl: string;
    dbConfigured: boolean;
    toolsCount: number;
  } | null> => {
    const res = await dbFetch('/api/mcp/info');
    if (!res) return null;
    return parseApiJson<{ endpointUrl: string; dbConfigured: boolean; toolsCount: number } | null>(
      res,
      'Impossible de récupérer les informations de connexion ChatGPT.',
      { silentFallback: null }
    );
  };

  const listMcpTokens = async (): Promise<McpTokenRecord[]> => {
    const res = await dbFetch('/api/mcp/tokens');
    if (!res) return [];
    const data = await parseApiJson<{ tokens: McpTokenRecord[] }>(
      res,
      'Impossible de charger vos clés d’accès ChatGPT.',
      { silentFallback: { tokens: [] } }
    );
    return Array.isArray(data.tokens) ? data.tokens : [];
  };

  const createMcpToken = async (params: {
    name: string;
    mode: 'read' | 'read_write';
    expiresInDays?: number | null;
  }): Promise<{ token: McpTokenRecord; rawToken: string; endpointUrl: string }> => {
    if (!sessionToken) {
      throw new Error('Connectez-vous à votre compte pour générer une clé ChatGPT.');
    }
    const res = await dbFetch('/api/mcp/tokens', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res) {
      throw new Error('Session expirée. Veuillez vous reconnecter.');
    }
    return parseApiJson<{ token: McpTokenRecord; rawToken: string; endpointUrl: string }>(
      res,
      'Impossible de créer cette clé d’accès ChatGPT.'
    );
  };

  const revokeMcpToken = async (tokenId: string): Promise<void> => {
    const res = await dbFetch(`/api/mcp/tokens/${encodeURIComponent(tokenId)}`, {
      method: 'DELETE',
    });
    if (!res) {
      throw new Error('Session expirée. Veuillez vous reconnecter.');
    }
    await parseApiJson(res, 'Impossible de révoquer cette clé.');
  };

  const listPortfolioRevisions = async (): Promise<PortfolioRevisionRecord[]> => {
    const res = await dbFetch('/api/mcp/revisions');
    if (!res) return [];
    const data = await parseApiJson<{ revisions: PortfolioRevisionRecord[] }>(
      res,
      'Impossible de charger l’historique des modifications.'
    );
    return Array.isArray(data.revisions) ? data.revisions : [];
  };

  const rollbackPortfolioRevision = async (
    revisionId: string
  ): Promise<{ slug?: string; slugConflict?: boolean; warning?: string }> => {
    const res = await dbFetch(`/api/mcp/revisions/${encodeURIComponent(revisionId)}/rollback`, {
      method: 'POST',
    });
    if (!res) {
      throw new Error('Session expirée. Veuillez vous reconnecter.');
    }
    const data = await parseApiJson<{
      slug?: string;
      slugConflict?: boolean;
      warning?: string;
    }>(res, 'Impossible de restaurer cette version du portfolio.');
    return {
      slug: data.slug,
      slugConflict: Boolean(data.slugConflict),
      warning: data.warning,
    };
  };

  const listOnlineCvRevisions = async (
    onlineCvId: string
  ): Promise<PortfolioRevisionDetailRecord[]> => {
    const res = await dbFetch(`/api/online-cvs/${encodeURIComponent(onlineCvId)}/revisions`);
    if (!res) return [];
    const data = await parseApiJson<{ revisions: PortfolioRevisionDetailRecord[] }>(
      res,
      'Impossible de charger l’historique des versions.'
    );
    return Array.isArray(data.revisions) ? data.revisions : [];
  };

  const rollbackOnlineCvRevision = async (
    onlineCvId: string,
    revisionId: string
  ): Promise<{
    onlineCv: OnlineCVRecord;
    snapshot: CVDocument;
    slugConflict?: boolean;
    requestedSlug?: string;
  }> => {
    const res = await dbFetch(
      `/api/online-cvs/${encodeURIComponent(onlineCvId)}/revisions/${encodeURIComponent(revisionId)}/rollback`,
      { method: 'POST' }
    );
    if (!res) {
      throw new Error('Session expirée. Veuillez vous reconnecter.');
    }
    return parseApiJson<{
      onlineCv: OnlineCVRecord;
      snapshot: CVDocument;
      slugConflict?: boolean;
      requestedSlug?: string;
    }>(res, 'Impossible de restaurer cette version.');
  };

  const getOnlineCvAnalytics = async (
    onlineCvId: string,
    days: number
  ): Promise<OnlineCvAnalytics | null> => {
    const res = await dbFetch(
      `/api/online-cvs/${encodeURIComponent(onlineCvId)}/analytics?days=${encodeURIComponent(String(days))}`
    );
    if (!res) return null;
    const data = await parseApiJson<{ analytics: OnlineCvAnalytics }>(
      res,
      'Impossible de charger les statistiques.'
    );
    return data.analytics ?? null;
  };

  const listOnlineCvMessages = async (
    onlineCvId: string,
    unreadOnly = false
  ): Promise<{ messages: OnlineCvMessageRecord[]; unreadCount: number }> => {
    const qs = unreadOnly ? '?unreadOnly=1' : '';
    const res = await dbFetch(`/api/online-cvs/${encodeURIComponent(onlineCvId)}/messages${qs}`);
    if (!res) return { messages: [], unreadCount: 0 };
    const data = await parseApiJson<{ messages: OnlineCvMessageRecord[]; unreadCount: number }>(
      res,
      'Impossible de charger les messages.'
    );
    return {
      messages: Array.isArray(data.messages) ? data.messages : [],
      unreadCount: typeof data.unreadCount === 'number' ? data.unreadCount : 0,
    };
  };

  const updateOnlineCvMessageRead = async (
    onlineCvId: string,
    messageId: string,
    isRead: boolean
  ): Promise<void> => {
    const res = await dbFetch(
      `/api/online-cvs/${encodeURIComponent(onlineCvId)}/messages/${encodeURIComponent(messageId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isRead }),
      }
    );
    if (!res) {
      throw new Error('Session expirée. Veuillez vous reconnecter.');
    }
    await parseApiJson(res, 'Impossible de mettre à jour le message.');
  };

  const deleteOnlineCvMessage = async (
    onlineCvId: string,
    messageId: string
  ): Promise<void> => {
    const res = await dbFetch(
      `/api/online-cvs/${encodeURIComponent(onlineCvId)}/messages/${encodeURIComponent(messageId)}`,
      { method: 'DELETE' }
    );
    if (!res) {
      throw new Error('Session expirée. Veuillez vous reconnecter.');
    }
    await parseApiJson(res, 'Impossible de supprimer le message.');
  };

  // ============================================================================
  // Admin Console API Client Methods
  // ============================================================================
  const adminRequest = async <T,>(path: string, init?: RequestInit, fallbackMsg = 'Action administrateur refusée.'): Promise<T> => {
    const res = await dbFetch(path, init);
    if (!res) {
      throw new Error('Session administrateur requise.');
    }
    return parseApiJson<T>(res, fallbackMsg);
  };

  const getAdminOverview = async () =>
    adminRequest<AdminOverviewPayload>('/api/admin/overview', undefined, 'Impossible de charger la vue administrateur.');

  const listAdminUsers = async (filters?: { search?: string; role?: string; status?: string }) => {
    const params = new URLSearchParams();
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    if (filters?.role && filters.role !== 'all') params.set('role', filters.role);
    if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const data = await adminRequest<{ users: AdminUserRow[] }>(`/api/admin/users${qs}`, undefined, 'Impossible de charger les utilisateurs.');
    return Array.isArray(data.users) ? data.users : [];
  };

  const getAdminUserDetails = async (userId: string) =>
    adminRequest<AdminUserDetailPayload>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      undefined,
      'Impossible de charger le dossier utilisateur.'
    );

  const createAdminUser = async (payload: {
    email: string;
    fullName: string;
    password: string;
    role: 'utilisateur' | 'administrateur';
    initialCredits: number;
  }) => {
    const data = await adminRequest<{ user: AdminUserRow }>(
      '/api/admin/users',
      { method: 'POST', body: JSON.stringify(payload) },
      'Impossible de créer le compte.'
    );
    return data.user;
  };

  const updateAdminUser = async (
    userId: string,
    patch: {
      fullName?: string;
      role?: 'utilisateur' | 'administrateur';
      isSuspended?: boolean;
      emailVerified?: boolean;
      newPassword?: string;
    }
  ) => {
    const data = await adminRequest<{ user: AdminUserRow }>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      'Impossible de mettre à jour le compte.'
    );
    return data.user;
  };

  const adjustAdminUserCredits = async (userId: string, amount: number, label: string) =>
    adminRequest<{ user: AdminUserRow; balanceAfter: number; transactionId: string }>(
      `/api/admin/users/${encodeURIComponent(userId)}/credits`,
      { method: 'POST', body: JSON.stringify({ amount, label }) },
      'Impossible d’ajuster les crédits.'
    );

  const deleteAdminUser = async (userId: string) => {
    await adminRequest<{ ok: boolean }>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
      'Impossible de supprimer le compte.'
    );
  };

  const listAdminOnlineCvs = async (search?: string) => {
    const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    const data = await adminRequest<{ onlineCvs: AdminOnlineCvRow[] }>(
      `/api/admin/online-cvs${qs}`,
      undefined,
      'Impossible de charger les CV en ligne.'
    );
    return Array.isArray(data.onlineCvs) ? data.onlineCvs : [];
  };

  const updateAdminOnlineCv = async (
    onlineCvId: string,
    patch: { isPublic?: boolean; showContact?: boolean; allowPdfDownload?: boolean }
  ) => {
    await adminRequest<{ ok: boolean }>(
      `/api/admin/online-cvs/${encodeURIComponent(onlineCvId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      'Impossible de mettre à jour le CV en ligne.'
    );
  };

  const deleteAdminOnlineCv = async (onlineCvId: string) => {
    await adminRequest<{ ok: boolean }>(
      `/api/admin/online-cvs/${encodeURIComponent(onlineCvId)}`,
      { method: 'DELETE' },
      'Impossible de supprimer le CV en ligne.'
    );
  };

  const listAdminPayments = async (filters?: { status?: string; search?: string }) => {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    const qs = params.toString() ? `?${params.toString()}` : '';
    const data = await adminRequest<{ payments: AdminPaymentRow[] }>(
      `/api/admin/payments${qs}`,
      undefined,
      'Impossible de charger les paiements.'
    );
    return Array.isArray(data.payments) ? data.payments : [];
  };

  const listAdminMessages = async (filters?: { unreadOnly?: boolean; search?: string }) => {
    const params = new URLSearchParams();
    if (filters?.unreadOnly) params.set('unreadOnly', 'true');
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    const qs = params.toString() ? `?${params.toString()}` : '';
    const data = await adminRequest<{ messages: AdminMessageRow[] }>(
      `/api/admin/messages${qs}`,
      undefined,
      'Impossible de charger les messages.'
    );
    return Array.isArray(data.messages) ? data.messages : [];
  };

  const updateAdminMessageRead = async (messageId: string, isRead: boolean) => {
    await adminRequest<{ ok: boolean }>(
      `/api/admin/messages/${encodeURIComponent(messageId)}`,
      { method: 'PATCH', body: JSON.stringify({ isRead }) },
      'Impossible de mettre à jour le message.'
    );
  };

  const deleteAdminMessage = async (messageId: string) => {
    await adminRequest<{ ok: boolean }>(
      `/api/admin/messages/${encodeURIComponent(messageId)}`,
      { method: 'DELETE' },
      'Impossible de supprimer le message.'
    );
  };

  const getAdminAuditLogs = async () =>
    adminRequest<{
      auditLogs: AdminAuditLogRow[];
      aiUsage: AdminAiUsageRow[];
      platformStatus: AdminPlatformStatus;
    }>('/api/admin/audit-logs', undefined, 'Impossible de charger le journal d’audit.');

  const exportAdminSnapshot = async () =>
    adminRequest<Record<string, unknown>>(
      '/api/admin/export',
      undefined,
      'Impossible de générer l’export plateforme.'
    );

  const unlockTemplate = async (
    templateId: string,
    templateName?: string
  ): Promise<{
    ok: boolean;
    balanceAfter?: number;
    alreadyUnlocked?: boolean;
    error?: string;
    insufficient?: boolean;
  }> => {
    if (!sessionToken || !userRef.current) {
      return { ok: false, error: 'Connectez-vous pour débloquer ce modèle CV.' };
    }
    try {
      const res = await dbFetch(`/api/templates/${encodeURIComponent(templateId)}/unlock`, {
        method: 'POST',
        body: JSON.stringify({ templateName }),
      });
      if (!res) {
        return { ok: false, error: 'Session expirée. Veuillez vous reconnecter.' };
      }
      const payload = (await res.json().catch(() => ({}))) as {
        alreadyUnlocked?: boolean;
        priceCredits?: number;
        balanceAfter?: number;
        transactionId?: string | null;
        unlockedTemplateIds?: string[];
        error?: string;
      };
      if (res.status === 402) {
        return {
          ok: false,
          insufficient: true,
          error: payload.error || 'Solde de crédits insuffisant.',
        };
      }
      if (!res.ok) {
        return {
          ok: false,
          error: payload.error || 'Impossible de débloquer ce modèle CV.',
        };
      }
      if (Array.isArray(payload.unlockedTemplateIds)) {
        setUnlockedTemplateIds(payload.unlockedTemplateIds);
      } else {
        setUnlockedTemplateIds((prev) =>
          prev.includes(templateId) ? prev : [...prev, templateId]
        );
      }
      if (
        !payload.alreadyUnlocked &&
        typeof payload.priceCredits === 'number' &&
        payload.priceCredits > 0 &&
        payload.transactionId
      ) {
        const spentTx: CreditTransaction = {
          id: payload.transactionId,
          type: 'credit.spend',
          amount: -payload.priceCredits,
          label: `Déblocage modèle CV : ${templateName || templateId} (${payload.priceCredits} crédit${payload.priceCredits > 1 ? 's' : ''})`,
          createdAt: new Date().toISOString(),
          balanceAfter:
            typeof payload.balanceAfter === 'number'
              ? payload.balanceAfter
              : Math.max(0, creditsBalance - payload.priceCredits),
        };
        setTransactions((prev) =>
          prev.some((t) => t.id === spentTx.id) ? prev : [spentTx, ...prev]
        );
      }
      if (!payload.alreadyUnlocked) {
        resetTemplateDownloadQuota(templateId);
      }
      return {
        ok: true,
        alreadyUnlocked: Boolean(payload.alreadyUnlocked),
        balanceAfter: payload.balanceAfter,
      };
    } catch {
      return { ok: false, error: 'Erreur réseau lors du déblocage du modèle.' };
    }
  };

  const mapAdminPricesResponse = (
    raw: Record<string, { priceCredits: number; updatedAt: string | null }> | undefined
  ) => {
    const safe = raw && typeof raw === 'object' ? raw : {};
    const nextPublic: Record<string, number> = {};
    for (const [id, entry] of Object.entries(safe)) {
      if (entry && typeof entry.priceCredits === 'number' && entry.priceCredits > 0) {
        nextPublic[id] = Math.floor(entry.priceCredits);
      }
    }
    setTemplatePrices(nextPublic);
    return safe;
  };

  const listAdminTemplatePrices = async () => {
    const data = await adminRequest<{
      prices: Record<string, { priceCredits: number; updatedAt: string | null }>;
    }>('/api/admin/template-prices', undefined, 'Impossible de charger les tarifs CV.');
    return mapAdminPricesResponse(data.prices);
  };

  const updateAdminTemplatePrice = async (templateId: string, priceCredits: number) => {
    const data = await adminRequest<{
      prices: Record<string, { priceCredits: number; updatedAt: string | null }>;
    }>(
      `/api/admin/template-prices/${encodeURIComponent(templateId)}`,
      { method: 'PUT', body: JSON.stringify({ priceCredits }) },
      'Impossible d’enregistrer ce tarif CV.'
    );
    return mapAdminPricesResponse(data.prices);
  };

  const bulkUpdateAdminTemplatePrices = async (
    items: Array<{ templateId: string; priceCredits: number }>
  ) => {
    const data = await adminRequest<{
      prices: Record<string, { priceCredits: number; updatedAt: string | null }>;
    }>(
      '/api/admin/template-prices',
      { method: 'PUT', body: JSON.stringify({ items }) },
      'Impossible d’enregistrer les tarifs CV.'
    );
    return mapAdminPricesResponse(data.prices);
  };

  const mapAdminAiCostsResponse = (raw: AiActionPriceMetaMap) => {
    const nextPublic: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw || {})) {
      if (v && typeof v.priceCredits === 'number') {
        nextPublic[k] = Math.max(0, Math.floor(v.priceCredits));
      }
    }
    setAiCreditCosts(mergeAiActionCosts(nextPublic));
    return raw || {};
  };

  const listAdminAiCreditCosts = async () => {
    const data = await adminRequest<{ costs: AiActionPriceMetaMap }>(
      '/api/admin/ai-credit-costs',
      undefined,
      'Impossible de charger les tarifs IA.'
    );
    return mapAdminAiCostsResponse(data.costs);
  };

  const updateAdminAiCreditCost = async (actionKey: AiActionKey, priceCredits: number) => {
    const data = await adminRequest<{ costs: AiActionPriceMetaMap }>(
      `/api/admin/ai-credit-costs/${encodeURIComponent(actionKey)}`,
      { method: 'PUT', body: JSON.stringify({ priceCredits }) },
      'Impossible d’enregistrer ce tarif IA.'
    );
    return mapAdminAiCostsResponse(data.costs);
  };

  const bulkUpdateAdminAiCreditCosts = async (
    items: Array<{ actionKey: AiActionKey; priceCredits: number }>
  ) => {
    const data = await adminRequest<{ costs: AiActionPriceMetaMap }>(
      '/api/admin/ai-credit-costs',
      { method: 'PUT', body: JSON.stringify({ items }) },
      'Impossible d’enregistrer les tarifs IA.'
    );
    return mapAdminAiCostsResponse(data.costs);
  };

  const listAdminSubscriptionPlans = async (): Promise<SubscriptionPlan[]> => {
    const data = await adminRequest<{ plans: SubscriptionPlan[] }>(
      '/api/admin/subscriptions/plans',
      undefined,
      'Impossible de charger les formules d’abonnement.'
    );
    const merged = mergeSubscriptionPlans(data.plans);
    setSubscriptionPlans(merged);
    return merged;
  };

  const updateAdminSubscriptionPlan = async (
    planKey: SubscriptionPlanKey,
    input: {
      name?: string;
      description?: string;
      priceXof: number;
      durationDays: number;
      isActive: boolean;
    }
  ): Promise<SubscriptionPlan[]> => {
    const data = await adminRequest<{ plans: SubscriptionPlan[] }>(
      `/api/admin/subscriptions/plans/${encodeURIComponent(planKey)}`,
      { method: 'PUT', body: JSON.stringify(input) },
      'Impossible de mettre à jour cette formule.'
    );
    const merged = mergeSubscriptionPlans(data.plans);
    setSubscriptionPlans(merged);
    return merged;
  };

  const listAdminUserSubscriptions = async (
    opts: { q?: string; status?: string } = {}
  ): Promise<AdminUserSubscriptionRow[]> => {
    const params = new URLSearchParams();
    if (opts.q?.trim()) params.set('q', opts.q.trim());
    if (opts.status?.trim()) params.set('status', opts.status.trim());
    const qs = params.toString();
    const data = await adminRequest<{ subscriptions: AdminUserSubscriptionRow[] }>(
      `/api/admin/subscriptions/users${qs ? `?${qs}` : ''}`,
      undefined,
      'Impossible de charger les abonnements utilisateurs.'
    );
    return Array.isArray(data.subscriptions) ? data.subscriptions : [];
  };

  const grantAdminSubscription = async (params: {
    userId: string;
    planKey: SubscriptionPlanKey;
    durationDays?: number;
  }): Promise<UserSubscriptionRecord> => {
    const data = await adminRequest<{ subscription: UserSubscriptionRecord }>(
      '/api/admin/subscriptions/grant',
      { method: 'POST', body: JSON.stringify(params) },
      'Impossible d’accorder cet abonnement.'
    );
    if (params.userId === userRef.current?.id) {
      await refreshSubscriptions();
    }
    return data.subscription;
  };

  const revokeAdminSubscription = async (
    subscriptionId: string
  ): Promise<UserSubscriptionRecord> => {
    const data = await adminRequest<{ subscription: UserSubscriptionRecord }>(
      `/api/admin/subscriptions/${encodeURIComponent(subscriptionId)}/revoke`,
      { method: 'POST' },
      'Impossible de révoquer cet abonnement.'
    );
    if (data.subscription.userId === userRef.current?.id) {
      await refreshSubscriptions();
    }
    return data.subscription;
  };

  const importWorkspaceBackup = async (raw: unknown): Promise<WorkspaceBackupImportResult> => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return {
        ok: false,
        cvsImported: 0,
        lettersImported: 0,
        applicationsImported: 0,
        error: 'Fichier de sauvegarde JSON invalide.',
      };
    }
    const obj = raw as Record<string, unknown>;
    const rawCvs = Array.isArray(obj.cvList) ? obj.cvList : [];
    const rawLetters = Array.isArray(obj.coverLetters) ? obj.coverLetters : [];
    const rawApps = Array.isArray(obj.applications) ? obj.applications : [];

    if (rawCvs.length === 0 && rawLetters.length === 0 && rawApps.length === 0) {
      return {
        ok: false,
        cvsImported: 0,
        lettersImported: 0,
        applicationsImported: 0,
        error: 'Cette sauvegarde ne contient aucun CV, lettre ni candidature.',
      };
    }

    const validCvs: CVDocument[] = rawCvs
      .filter((item): item is CVDocument =>
        Boolean(item && typeof item === 'object' && typeof (item as CVDocument).id === 'string' && (item as CVDocument).personal)
      )
      .map((doc) => ({
        ...doc,
        templateId: VALID_TEMPLATE_IDS.has(doc.templateId) ? doc.templateId : DEFAULT_TEMPLATE_ID,
        updatedAt:
          typeof doc.updatedAt === 'string' && !Number.isNaN(new Date(doc.updatedAt).getTime())
            ? doc.updatedAt
            : new Date().toISOString(),
      }));

    const validLetters: CoverLetterDocument[] = rawLetters
      .filter((item): item is CoverLetterDocument =>
        Boolean(item && typeof item === 'object' && typeof (item as CoverLetterDocument).id === 'string')
      )
      .map((letter) => ({
        ...letter,
        templateId: VALID_TEMPLATE_IDS.has(letter.templateId)
          ? letter.templateId
          : DEFAULT_TEMPLATE_ID,
        updatedAt:
          typeof letter.updatedAt === 'string' && !Number.isNaN(new Date(letter.updatedAt).getTime())
            ? letter.updatedAt
            : new Date().toISOString(),
      }));

    const validStatuses = new Set<JobApplicationStatus>([
      'todo',
      'applied',
      'interview',
      'offer',
      'rejected',
    ]);
    const validApps: JobApplication[] = rawApps
      .filter((item): item is JobApplication =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof (item as JobApplication).id === 'string' &&
            typeof (item as JobApplication).company === 'string' &&
            typeof (item as JobApplication).role === 'string'
        )
      )
      .map((app) => ({
        ...app,
        status: validStatuses.has(app.status) ? app.status : 'todo',
        appliedAt:
          typeof app.appliedAt === 'string' && !Number.isNaN(new Date(app.appliedAt).getTime())
            ? app.appliedAt
            : new Date().toISOString(),
      }));

    if (validCvs.length > 0) {
      setCvList(validCvs);
      setActiveCvId(validCvs[0].id);
    }
    if (validLetters.length > 0) {
      setCoverLetters(validLetters);
      setActiveLetterId(validLetters[0].id);
    }
    if (validApps.length > 0) {
      setApplications(validApps);
    }

    if (sessionToken) {
      await Promise.allSettled([
        ...validCvs.map((cv) =>
          dbFetch(`/api/db/cvs/${encodeURIComponent(cv.id)}`, {
            method: 'PUT',
            body: JSON.stringify({ cv }),
          })
        ),
        ...validLetters.map((letter) =>
          dbFetch(`/api/db/letters/${encodeURIComponent(letter.id)}`, {
            method: 'PUT',
            body: JSON.stringify({ letter }),
          })
        ),
        ...validApps.map((application) =>
          dbFetch('/api/db/applications', {
            method: 'POST',
            body: JSON.stringify({ application }),
          })
        ),
      ]);
    }

    notify(
      `Sauvegarde restaurée : ${validCvs.length} CV, ${validLetters.length} lettre${validLetters.length > 1 ? 's' : ''}, ${validApps.length} candidature${validApps.length > 1 ? 's' : ''}.`,
      'success'
    );
    return {
      ok: true,
      cvsImported: validCvs.length,
      lettersImported: validLetters.length,
      applicationsImported: validApps.length,
    };
  };

  const clearAllData = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(NAV_STORAGE_KEY);
    } catch {
      // ignore storage access errors
    }
    clearAllDownloadQuotaStorage();
    clearUserGroqApiKey();

    if (sessionToken && userRef.current) {
      // Keep the user signed in and re-sync clean data from the server
      void refreshWorkspace();
      void refreshCvDownloadQuotas();
      notify(
        'Cache local vidé (documents en cache, quotas locaux et clé Groq). Votre session reste active.',
        'success'
      );
      return;
    }

    setCvDownloadQuotas({});
    setCvList([INITIAL_CV_DOCUMENT]);
    setActiveCvId(INITIAL_CV_DOCUMENT.id);
    setCoverLetters([INITIAL_COVER_LETTER_DOCUMENT]);
    setActiveLetterId(INITIAL_COVER_LETTER_DOCUMENT.id);
    setApplications(INITIAL_APPLICATIONS);
    notify('Cache local, quotas locaux et clé Groq effacés.', 'info');
  };

  return (
    <WemantcheContext.Provider
      value={{
        route,
        setRoute,
        dashboardTab,
        setDashboardTab,
        openDashboardTab,
        studioSubTab,
        setStudioSubTab,
        openStudioTab,
        cvEditorOpen,
        setCvEditorOpen,
        letterEditorOpen,
        setLetterEditorOpen,
        user,
        sessionToken,
        refreshWorkspace,
        creditsBalance,
        transactions,
        requestSignupOtp,
        requestPasswordResetOtp,
        confirmPasswordReset,
        authenticateWithServer,
        searchCvsInDb,
        updateUserProfile,
        logoutUser,
        purchaseCredits,
        startFedapayCheckout,
        verifyFedapayTransaction,
        pendingFedapayTxId,
        listFedapayPayments,
        listOnlineCvs,
        saveOnlineCv,
        deleteOnlineCv,
        uploadPortfolioImage,
        getMcpInfo,
        listMcpTokens,
        createMcpToken,
        revokeMcpToken,
        listPortfolioRevisions,
        rollbackPortfolioRevision,
        listOnlineCvRevisions,
        rollbackOnlineCvRevision,
        getOnlineCvAnalytics,
        listOnlineCvMessages,
        updateOnlineCvMessageRead,
        deleteOnlineCvMessage,
        getAdminOverview,
        listAdminUsers,
        getAdminUserDetails,
        createAdminUser,
        updateAdminUser,
        adjustAdminUserCredits,
        deleteAdminUser,
        listAdminOnlineCvs,
        updateAdminOnlineCv,
        deleteAdminOnlineCv,
        listAdminPayments,
        listAdminMessages,
        updateAdminMessageRead,
        deleteAdminMessage,
        getAdminAuditLogs,
        exportAdminSnapshot,
        templatePrices,
        unlockedTemplateIds,
        refreshTemplatePrices,
        unlockTemplate,
        listAdminTemplatePrices,
        updateAdminTemplatePrice,
        bulkUpdateAdminTemplatePrices,
        aiCreditCosts,
        getAiActionCost,
        refreshAiCreditCosts,
        listAdminAiCreditCosts,
        updateAdminAiCreditCost,
        bulkUpdateAdminAiCreditCosts,
        subscriptionPlans,
        userSubscriptions,
        subscriptionEntitlements,
        hasActiveAiSubscription,
        hasActiveOnlineCvSubscription,
        hasActivePass,
        hasAnyPaidAccess,
        purchaseGateTarget,
        openPurchaseGate,
        closePurchaseGate,
        canExportTemplate,
        cvDownloadQuotas,
        getTemplateDownloadInfo,
        refreshCvDownloadQuotas,
        consumeCvDownload,
        recordCvDownload,
        resetTemplateDownloadQuota,
        refreshSubscriptionPlans,
        refreshSubscriptions,
        startSubscriptionCheckout,
        listAdminSubscriptionPlans,
        updateAdminSubscriptionPlan,
        listAdminUserSubscriptions,
        grantAdminSubscription,
        revokeAdminSubscription,
        ensureCredits,
        spendCredits,
        cvList,
        activeCv,
        setActiveCv,
        updateCvById,
        selectCv,
        createNewCv,
        importStructuredCv,
        isImportModalOpen,
        openImportModal,
        closeImportModal,
        isCreateCvPickerOpen,
        openCreateCvPicker,
        closeCreateCvPicker,
        atsPrefill,
        openAtsForApplication,
        clearAtsPrefill,
        duplicateCv,
        deleteCv,
        favoriteTemplateIds,
        toggleFavoriteTemplate,
        openTemplateInStudio,
        coverLetters,
        activeLetter,
        setActiveLetter,
        updateLetterById,
        selectLetter,
        createNewLetter,
        openCoverLetterForCv,
        duplicateLetter,
        deleteLetter,
        applications,
        addApplication,
        updateApplication,
        updateApplicationStatus,
        deleteApplication,
        toasts,
        notify,
        importWorkspaceBackup,
        clearAllData,
      }}
    >
      {children}
    </WemantcheContext.Provider>
  );
}

export function useWemantche() {
  const ctx = useContext(WemantcheContext);
  if (!ctx) throw new Error('useWemantche must be used inside WemantcheProvider');
  return ctx;
}
