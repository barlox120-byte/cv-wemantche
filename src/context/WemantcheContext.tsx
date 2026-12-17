import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AppRoute,
  CVDocument,
  CVSectionKey,
  CreditTransaction,
  DashboardTab,
  ImportedStructuredCvPayload,
  JobApplication,
  JobApplicationStatus,
  StudioSubTab,
  UserAccount,
} from '../types/wemantche';
import { INITIAL_APPLICATIONS, INITIAL_CV_DOCUMENT } from '../data/defaultData';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../data/cvTemplates';

const DEFAULT_TEMPLATE_ID = DEFAULT_CV_TEMPLATE.id;
const VALID_TEMPLATE_IDS = new Set(CV_TEMPLATES.map((t) => t.id));

export interface ToastMessage {
  id: string;
  text: string;
  kind: 'info' | 'success' | 'error';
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

  // User & Credits
  user: UserAccount | null;
  creditsBalance: number;
  transactions: CreditTransaction[];
  loginUser: (fullName: string, email: string, role?: 'utilisateur' | 'administrateur') => void;
  updateUserProfile: (fullName: string, email: string) => void;
  logoutUser: () => void;
  purchaseCredits: (credits: number, priceFcfa: number, label: string) => void;
  spendCredits: (amount: number, label: string) => boolean;

  // CV Studio
  cvList: CVDocument[];
  activeCv: CVDocument;
  setActiveCv: (updater: CVDocument | ((prev: CVDocument) => CVDocument)) => void;
  selectCv: (id: string) => void;
  createNewCv: (templateId?: string) => void;
  importStructuredCv: (
    payload: ImportedStructuredCvPayload,
    templateId?: string
  ) => CVDocument;
  isImportModalOpen: boolean;
  openImportModal: () => void;
  closeImportModal: () => void;
  duplicateCv: (id: string) => void;
  deleteCv: (id: string) => void;
  favoriteTemplateIds: string[];
  toggleFavoriteTemplate: (id: string) => void;
  openTemplateInStudio: (templateId: string) => void;

  // Job Applications Tracker
  applications: JobApplication[];
  addApplication: (
    payload: Omit<JobApplication, 'id'>
  ) => void;
  updateApplicationStatus: (id: string, status: JobApplicationStatus) => void;
  deleteApplication: (id: string) => void;

  // Toasts & Local Data
  toasts: ToastMessage[];
  notify: (text: string, kind?: 'info' | 'success' | 'error') => void;
  clearAllData: () => void;
}

const STORAGE_KEY = 'wmcv.v3.cv_only_state';

const WemantcheContext = createContext<WemantcheContextValue | null>(null);

export function WemantcheProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>('home');
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('overview');
  const [studioSubTab, setStudioSubTab] = useState<StudioSubTab>('editor');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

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

  const [user, setUser] = useState<UserAccount | null>(persisted?.user ?? null);
  const [transactions, setTransactions] = useState<CreditTransaction[]>(
    persisted?.transactions ?? []
  );
  const [cvList, setCvList] = useState<CVDocument[]>(
    normalizedPersistedCvs ?? [INITIAL_CV_DOCUMENT]
  );
  const [activeCvId, setActiveCvId] = useState<string>(
    persisted?.activeCvId || INITIAL_CV_DOCUMENT.id
  );
  const [favoriteTemplateIds, setFavoriteTemplateIds] = useState<string[]>(
    persistedFavorites.length
      ? persistedFavorites
      : ['mathew-gold', 'jonathan-navy', 'crimson-tabs']
  );
  const [applications, setApplications] = useState<JobApplication[]>(
    Array.isArray(persisted?.applications) ? persisted.applications : INITIAL_APPLICATIONS
  );

  const creditsBalance = transactions.reduce((sum, tx) => sum + tx.amount, 0);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          user,
          transactions,
          cvList,
          activeCvId,
          favoriteTemplateIds,
          applications,
        })
      );
    } catch {
      // ignore storage quota
    }
  }, [user, transactions, cvList, activeCvId, favoriteTemplateIds, applications]);

  const notify = (text: string, kind: 'info' | 'success' | 'error' = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  const openDashboardTab = (tab: DashboardTab) => {
    setDashboardTab(tab);
    setRoute('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStudioTab = (tab: StudioSubTab) => {
    setStudioSubTab(tab);
    setDashboardTab('studio');
    setRoute('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loginUser = (
    fullName: string,
    email: string,
    role: 'utilisateur' | 'administrateur' = 'utilisateur'
  ) => {
    const account: UserAccount = {
      id: `usr_${Date.now().toString(36)}`,
      fullName: fullName.trim() || 'Utilisateur Wemantche',
      email: email.trim() || 'utilisateur@wemantche.org',
      role,
      createdAt: new Date().toISOString(),
    };
    setUser(account);
    if (transactions.length === 0) {
      const welcomeTx: CreditTransaction = {
        id: `tx_${Date.now().toString(36)}`,
        type: 'credit.signup',
        amount: 50,
        label: 'Crédits de bienvenue (inscription)',
        createdAt: new Date().toISOString(),
        balanceAfter: 50,
      };
      setTransactions([welcomeTx]);
    }
    notify(`Bienvenue, ${account.fullName}. Session ouverte.`, 'success');
  };

  const updateUserProfile = (fullName: string, email: string) => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            fullName: fullName.trim() || prev.fullName,
            email: email.trim() || prev.email,
          }
        : prev
    );
    notify('Profil du compte mis à jour.', 'success');
  };

  const logoutUser = () => {
    setUser(null);
    notify('Session fermée.', 'info');
  };

  const purchaseCredits = (credits: number, priceFcfa: number, label: string) => {
    const nextBalance = creditsBalance + credits;
    const tx: CreditTransaction = {
      id: `tx_${Date.now().toString(36)}`,
      type: 'credit.purchase',
      amount: credits,
      label: `Pack ${label} (${priceFcfa.toLocaleString('fr-FR')} FCFA)`,
      createdAt: new Date().toISOString(),
      balanceAfter: nextBalance,
    };
    setTransactions((prev) => [tx, ...prev]);
    notify(`+${credits} crédits ajoutés à votre solde.`, 'success');
  };

  const spendCredits = (amount: number, label: string): boolean => {
    if (amount <= 0) return true;
    if (!user) {
      notify('Connectez-vous depuis le Dashboard pour utiliser vos crédits.', 'error');
      return false;
    }
    if (creditsBalance < amount) {
      notify(`Solde insuffisant (${creditsBalance} crédits disponibles, ${amount} requis).`, 'error');
      return false;
    }
    const nextBalance = creditsBalance - amount;
    const tx: CreditTransaction = {
      id: `tx_${Date.now().toString(36)}`,
      type: 'credit.spend',
      amount: -amount,
      label,
      createdAt: new Date().toISOString(),
      balanceAfter: nextBalance,
    };
    setTransactions((prev) => [tx, ...prev]);
    return true;
  };

  const activeCv = cvList.find((c) => c.id === activeCvId) || cvList[0] || INITIAL_CV_DOCUMENT;

  const setActiveCv = (updater: CVDocument | ((prev: CVDocument) => CVDocument)) => {
    setCvList((prev) =>
      prev.map((doc) => {
        if (doc.id !== activeCv.id) return doc;
        const next = typeof updater === 'function' ? updater(doc) : updater;
        return { ...next, updatedAt: new Date().toISOString() };
      })
    );
  };

  const selectCv = (id: string) => {
    setActiveCvId(id);
    setStudioSubTab('editor');
    setDashboardTab('studio');
    setRoute('workspace');
  };

  const createNewCv = (templateId = DEFAULT_TEMPLATE_ID) => {
    const newDoc: CVDocument = {
      ...INITIAL_CV_DOCUMENT,
      id: `cv_${Date.now().toString(36)}`,
      docTitle: `Nouveau CV ${cvList.length + 1}`,
      templateId,
      updatedAt: new Date().toISOString(),
    };
    setCvList((prev) => [newDoc, ...prev]);
    setActiveCvId(newDoc.id);
    setStudioSubTab('editor');
    setDashboardTab('studio');
    setRoute('workspace');
    notify('Nouveau document CV créé dans le Studio.', 'success');
  };

  const openImportModal = () => setIsImportModalOpen(true);
  const closeImportModal = () => setIsImportModalOpen(false);

  // Agent 3: Effecteur — injecte le JSON strict dans un nouveau CV et ouvre le Studio A4
  const importStructuredCv = (
    payload: ImportedStructuredCvPayload,
    templateId = activeCv.templateId || DEFAULT_TEMPLATE_ID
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
    setStudioSubTab('editor');
    setDashboardTab('studio');
    setRoute('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('CV importé et affiché dans le Studio A4.', 'success');
    return importedDoc;
  };

  const duplicateCv = (id: string) => {
    const source = cvList.find((c) => c.id === id);
    if (!source) return;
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
  };

  const toggleFavoriteTemplate = (id: string) => {
    setFavoriteTemplateIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openTemplateInStudio = (templateId: string) => {
    const safeId = VALID_TEMPLATE_IDS.has(templateId) ? templateId : DEFAULT_TEMPLATE_ID;
    setActiveCv((prev) => ({ ...prev, templateId: safeId }));
    setStudioSubTab('editor');
    setDashboardTab('studio');
    setRoute('workspace');
    notify('Modèle appliqué sans perte de vos données.', 'success');
  };

  const addApplication = (payload: Omit<JobApplication, 'id'>) => {
    const item: JobApplication = {
      ...payload,
      id: `app_${Date.now().toString(36)}`,
    };
    setApplications((prev) => [item, ...prev]);
    notify(`Candidature « ${payload.company} » ajoutée au suivi.`, 'success');
  };

  const updateApplicationStatus = (id: string, status: JobApplicationStatus) => {
    setApplications((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status } : a))
    );
    notify('Statut de candidature mis à jour.', 'info');
  };

  const deleteApplication = (id: string) => {
    setApplications((prev) => prev.filter((a) => a.id !== id));
    notify('Candidature retirée du suivi.', 'info');
  };

  const clearAllData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
    setTransactions([]);
    setCvList([INITIAL_CV_DOCUMENT]);
    setActiveCvId(INITIAL_CV_DOCUMENT.id);
    setApplications(INITIAL_APPLICATIONS);
    notify('Toutes les données locales ont été effacées.', 'info');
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
        user,
        creditsBalance,
        transactions,
        loginUser,
        updateUserProfile,
        logoutUser,
        purchaseCredits,
        spendCredits,
        cvList,
        activeCv,
        setActiveCv,
        selectCv,
        createNewCv,
        importStructuredCv,
        isImportModalOpen,
        openImportModal,
        closeImportModal,
        duplicateCv,
        deleteCv,
        favoriteTemplateIds,
        toggleFavoriteTemplate,
        openTemplateInStudio,
        applications,
        addApplication,
        updateApplicationStatus,
        deleteApplication,
        toasts,
        notify,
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
