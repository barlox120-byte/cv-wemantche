import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Trash2, X } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import {
  CVDocument,
  CVTemplate,
  OnlineCVRecord,
  PortfolioData,
  PortfolioThemeId,
} from '../../types/wemantche';
import {
  PORTFOLIO_TEMPLATES,
  PortfolioTemplateMeta,
  getPortfolioTemplateMeta,
  resolvePortfolioTheme,
} from '../../data/portfolioTemplates';
import { DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import {
  canUseOnlineTheme,
  getOnlineThemePriceCredits,
  isOnlineThemeUnlockedForUser,
  toUnlockableOnlineTemplate,
} from '../../utils/onlineCvTemplates';
import {
  compressPortfolioImage,
  normalizePortfolioData,
  upsertHeroGalleryImage,
} from '../../utils/portfolioHelpers';
import {
  applyThemeSwitchToPortfolioData,
  dedupeOnlineCvsByCvId,
  mapOnlineCvsByCvId,
} from '../../utils/portfolioUnified';
import { GutenbergBlockEditorPanel } from './GutenbergBlockEditorPanel';
import { OnlineCvDocumentsHub } from './OnlineCvDocumentsHub';
import { CreateOnlineCvModal } from '../modals/CreateOnlineCvModal';
import { UnlockTemplateModal } from '../modals/UnlockTemplateModal';
import { PortfolioRenderer } from '../portfolio/PortfolioRenderer';
import { ClassicA4ProjectsShowcase } from '../portfolio/sharedPortfolio';
import { CVRenderer } from '../renderers/CVRenderer';
import {
  NETWORK_RETRY_EVENT,
  formatApiErrorMessage,
} from '../../utils/networkStatus';
import {
  computeOnlineCvFingerprint,
  sanitizeOnlineCvSlug,
  validateOnlineCvSlug,
} from '../../utils/onlineCvUx';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3858e9]/40';

/**
 * Espace unique « CV en ligne » : édition visuelle directe, partage en 1 clic,
 * suivi des modifications non publiées et outils avancés optionnels.
 */
export function DashboardOnlineCVTab() {
  const {
    cvList,
    activeCv,
    selectCv,
    createNewCv,
    deleteCv,
    updateCvById,
    templatePrices,
    unlockedTemplateIds,
    listOnlineCvs,
    saveOnlineCv,
    deleteOnlineCv,
    uploadPortfolioImage,
    listOnlineCvRevisions,
    rollbackOnlineCvRevision,
    getOnlineCvAnalytics,
    listOnlineCvMessages,
    updateOnlineCvMessageRead,
    deleteOnlineCvMessage,
    hasActiveOnlineCvSubscription,
    subscriptionEntitlements,
    subscriptionPlans,
    setDashboardTab,
    setRoute,
    user,
    notify,
  } = useWemantche();

  const [onlineCvs, setOnlineCvs] = useState<OnlineCVRecord[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const [selectedCvId, setSelectedCvId] = useState<string>(activeCv?.id || cvList[0]?.id || '');
  const [selectedTheme, setSelectedTheme] = useState<PortfolioThemeId>(() =>
    resolvePortfolioTheme(activeCv || cvList[0])
  );
  const [slugInput, setSlugInput] = useState<string>('');
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [showContact, setShowContact] = useState<boolean>(true);
  const [allowPdfDownload, setAllowPdfDownload] = useState<boolean>(true);

  const [editorOpen, setEditorOpen] = useState(false);
  const [createOnlineModalOpen, setCreateOnlineModalOpen] = useState(false);
  const [unlockThemeTarget, setUnlockThemeTarget] = useState<{
    meta: PortfolioTemplateMeta;
    virtualTemplate: CVTemplate;
  } | null>(null);
  const [deleteModalTarget, setDeleteModalTarget] = useState<{
    doc: CVDocument;
    record: OnlineCVRecord | null;
  } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [historyPast, setHistoryPast] = useState<PortfolioData[]>([]);
  const [historyFuture, setHistoryFuture] = useState<PortfolioData[]>([]);
  const [heroUploading, setHeroUploading] = useState(false);
  const [savedFingerprints, setSavedFingerprints] = useState<Record<string, string>>({});

  const listOnlineCvsRef = useRef(listOnlineCvs);
  listOnlineCvsRef.current = listOnlineCvs;
  const listRevisionsRef = useRef(listOnlineCvRevisions);
  listRevisionsRef.current = listOnlineCvRevisions;
  const getAnalyticsRef = useRef(getOnlineCvAnalytics);
  getAnalyticsRef.current = getOnlineCvAnalytics;
  const listMessagesRef = useRef(listOnlineCvMessages);
  listMessagesRef.current = listOnlineCvMessages;

  const stableFetchRevisions = useCallback(
    (id: string) => listRevisionsRef.current(id),
    []
  );
  const stableFetchAnalytics = useCallback(
    (id: string, days: number) => getAnalyticsRef.current(id, days),
    []
  );
  const stableFetchMessages = useCallback(
    (id: string, unreadOnly?: boolean) => listMessagesRef.current(id, unreadOnly),
    []
  );

  // Enforce strict 1 CV = 1 Online CV mapping
  const uniqueOnlineCvs = useMemo(() => dedupeOnlineCvsByCvId(onlineCvs), [onlineCvs]);
  const onlineByCvId = useMemo(() => mapOnlineCvsByCvId(uniqueOnlineCvs), [uniqueOnlineCvs]);

  const selectedCv = useMemo(
    () => cvList.find((c) => c.id === selectedCvId) || cvList[0] || null,
    [cvList, selectedCvId]
  );

  const existingForSelected = useMemo(
    () => (selectedCv ? onlineByCvId.get(selectedCv.id) || null : null),
    [onlineByCvId, selectedCv]
  );

  const fetchList = useCallback(async () => {
    try {
      const items = await listOnlineCvsRef.current();
      setOnlineCvs(dedupeOnlineCvsByCvId(items));
    } catch {
      // Silencieux : ne jamais bloquer l'éditeur si l'API est temporairement indisponible ou limitée (HTTP 429).
    }
  }, []);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  useEffect(() => {
    const handleRetry = () => {
      void fetchList();
    };
    window.addEventListener(NETWORK_RETRY_EVENT, handleRetry);
    return () => {
      window.removeEventListener(NETWORK_RETRY_EVENT, handleRetry);
    };
  }, [fetchList]);

  useEffect(() => {
    let active = true;
    const id = existingForSelected?.id;
    if (!id) {
      setUnreadMessagesCount(0);
      return;
    }
    void stableFetchMessages(id, true)
      .then((res) => {
        if (active) setUnreadMessagesCount(res.unreadCount);
      })
      .catch(() => {
        if (active) setUnreadMessagesCount(0);
      });
    return () => {
      active = false;
    };
  }, [existingForSelected?.id, stableFetchMessages]);

  useEffect(() => {
    if (!selectedCv) return;
    const match = onlineByCvId.get(selectedCv.id);
    if (match) {
      setSlugInput(match.slug);
      setIsPublic(match.isPublic);
      setShowContact(match.showContact);
      setAllowPdfDownload(match.allowPdfDownload);
    } else {
      const base = selectedCv.personal.fullName || selectedCv.docTitle || 'mon-cv';
      setSlugInput(sanitizeOnlineCvSlug(base));
      setIsPublic(true);
      setShowContact(true);
      setAllowPdfDownload(true);
    }
    setSelectedTheme(resolvePortfolioTheme(selectedCv));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCvId, uniqueOnlineCvs.length]);

  const slugValidation = useMemo(() => validateOnlineCvSlug(slugInput), [slugInput]);
  const cleanSlug = slugValidation.cleanSlug;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const livePath = cleanSlug ? `/?cv=${encodeURIComponent(cleanSlug)}` : '/?cv=mon-cv';
  const liveUrl = `${origin}${livePath}`;

  const handleSelectCv = (id: string) => {
    setSelectedCvId(id);
    selectCv(id, { openTarget: 'online-cv' });
    const doc = cvList.find((c) => c.id === id);
    const match = onlineByCvId.get(id);
    if (match) {
      setSlugInput(match.slug);
      setIsPublic(match.isPublic);
      setShowContact(match.showContact);
      setAllowPdfDownload(match.allowPdfDownload);
    } else {
      const base = doc?.personal.fullName || doc?.docTitle || 'mon-cv';
      setSlugInput(sanitizeOnlineCvSlug(base));
      setIsPublic(true);
      setShowContact(true);
      setAllowPdfDownload(true);
    }
    setSelectedTheme(resolvePortfolioTheme(doc));
    setHistoryPast([]);
    setHistoryFuture([]);
  };

  const isAdmin = user?.role === 'administrateur';

  const applyThemeToSelectedCv = (themeId: PortfolioThemeId) => {
    setSelectedTheme(themeId);
    if (selectedCv) {
      if (portfolioData) {
        setHistoryPast((prev) => [...prev.slice(-24), portfolioData]);
        setHistoryFuture([]);
      }
      updateCvById(selectedCv.id, (prev) => {
        const previousTheme = resolvePortfolioTheme(
          prev.portfolioData?.themeId || prev.portfolioTheme || selectedTheme
        );
        const basePortfolio = prev.portfolioData
          ? { ...prev.portfolioData, themeId: previousTheme }
          : normalizePortfolioData(prev, previousTheme);
        return {
          ...prev,
          portfolioTheme: themeId,
          portfolioData: applyThemeSwitchToPortfolioData(basePortfolio, themeId),
        };
      });
    }
  };

  const handleChooseTheme = (themeId: PortfolioThemeId) => {
    const usageCheck = canUseOnlineTheme({
      themeId,
      cvList,
      onlineByCvId,
      isAdmin,
      excludeCvId: selectedCv?.id,
    });
    if (!usageCheck.ok) {
      const meta = getPortfolioTemplateMeta(themeId);
      notify(
        `Le modèle « ${meta.name} » est déjà utilisé sur « ${usageCheck.usedBy[0]?.docTitle || 'un autre CV en ligne'} » (1 utilisation max. par modèle).`,
        'error'
      );
      return;
    }

    const priceCredits = getOnlineThemePriceCredits(themeId, templatePrices);
    const unlocked = isOnlineThemeUnlockedForUser({
      themeId,
      priceCredits,
      unlockedIds: unlockedTemplateIds,
      isAdmin,
      hasActiveOnlineCvPass: hasActiveOnlineCvSubscription,
    });
    if (!unlocked) {
      const meta = getPortfolioTemplateMeta(themeId);
      setUnlockThemeTarget({
        meta,
        virtualTemplate: toUnlockableOnlineTemplate(meta, priceCredits),
      });
      return;
    }

    applyThemeToSelectedCv(themeId);
  };

  const handleCreateOnlineCvWithTheme = (themeId: PortfolioThemeId) => {
    const usageCheck = canUseOnlineTheme({
      themeId,
      cvList,
      onlineByCvId,
      isAdmin,
    });
    if (!usageCheck.ok) {
      const meta = getPortfolioTemplateMeta(themeId);
      notify(
        `Le modèle « ${meta.name} » est déjà utilisé sur « ${usageCheck.usedBy[0]?.docTitle || 'un CV en ligne'} » (1 utilisation max. par modèle).`,
        'error'
      );
      return;
    }

    const newCvId = createNewCv(selectedCv?.templateId || DEFAULT_CV_TEMPLATE.id, {
      portfolioTheme: themeId,
      openTarget: 'online-cv',
      bypassGate: true,
    });
    if (!newCvId) return;
    setSelectedCvId(newCvId);
    setSelectedTheme(themeId);
    setSlugInput(sanitizeOnlineCvSlug(user?.fullName || `cv-en-ligne-${cvList.length + 1}`));
    setIsPublic(true);
    setShowContact(true);
    setAllowPdfDownload(true);
    setHistoryPast([]);
    setHistoryFuture([]);
    setEditorOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const portfolioData = useMemo(
    () => (selectedCv ? normalizePortfolioData(selectedCv, selectedTheme) : null),
    [selectedCv, selectedTheme]
  );

  const currentFingerprint = useMemo(() => {
    if (!selectedCv) return '';
    return computeOnlineCvFingerprint({
      cvId: selectedCv.id,
      themeId: selectedTheme,
      slug: cleanSlug,
      isPublic,
      showContact,
      allowPdfDownload,
      headline: portfolioData?.headline || '',
      subheadline: portfolioData?.subheadline || '',
      portfolioData,
      personalFullName: selectedCv.personal.fullName,
      personalTitle: selectedCv.personal.title,
      personalSummary: selectedCv.personal.summary,
      personalEmail: selectedCv.personal.email,
      personalPhone: selectedCv.personal.phone,
      personalLocation: selectedCv.personal.location,
    });
  }, [
    selectedCv,
    selectedTheme,
    cleanSlug,
    isPublic,
    showContact,
    allowPdfDownload,
    portfolioData,
  ]);

  // Seed baseline fingerprint once when a published CV is first loaded in this session
  useEffect(() => {
    if (!selectedCv || !existingForSelected || !currentFingerprint) return;
    setSavedFingerprints((prev) =>
      prev[selectedCv.id] ? prev : { ...prev, [selectedCv.id]: currentFingerprint }
    );
  }, [selectedCv, existingForSelected, currentFingerprint]);

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedCv) return false;
    if (!existingForSelected) return true;
    const saved = savedFingerprints[selectedCv.id];
    if (!saved) return false;
    return saved !== currentFingerprint;
  }, [selectedCv, existingForSelected, savedFingerprints, currentFingerprint]);

  useEffect(() => {
    if (!existingForSelected || !hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [existingForSelected, hasUnsavedChanges]);

  const handlePortfolioDataChange = useCallback(
    (next: PortfolioData) => {
      if (!selectedCv) return;
      if (portfolioData) {
        setHistoryPast((prev) => [...prev.slice(-24), portfolioData]);
        setHistoryFuture([]);
      }
      const nextTheme = next.themeId || selectedTheme;
      updateCvById(selectedCv.id, (prev) => ({
        ...prev,
        portfolioTheme: nextTheme,
        portfolioData: { ...next, themeId: nextTheme },
      }));
    },
    [selectedCv, portfolioData, selectedTheme, updateCvById]
  );

  const handleUndo = useCallback(() => {
    if (!selectedCv || historyPast.length === 0 || !portfolioData) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [portfolioData, ...prev.slice(0, 24)]);
    setSelectedTheme(resolvePortfolioTheme(previous.themeId || selectedTheme));
    updateCvById(selectedCv.id, (prev) => ({
      ...prev,
      portfolioTheme: resolvePortfolioTheme(previous.themeId || selectedTheme),
      portfolioData: previous,
    }));
  }, [selectedCv, historyPast, portfolioData, selectedTheme, updateCvById]);

  const handleRedo = useCallback(() => {
    if (!selectedCv || historyFuture.length === 0 || !portfolioData) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-24), portfolioData]);
    setSelectedTheme(resolvePortfolioTheme(next.themeId || selectedTheme));
    updateCvById(selectedCv.id, (prev) => ({
      ...prev,
      portfolioTheme: resolvePortfolioTheme(next.themeId || selectedTheme),
      portfolioData: next,
    }));
  }, [selectedCv, historyFuture, portfolioData, selectedTheme, updateCvById]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inInput) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (historyPast.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        if (historyFuture.length > 0) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [historyPast.length, historyFuture.length, handleUndo, handleRedo]);

  const handleQuickHeroUpload = useCallback(
    async (file: File) => {
      if (!selectedCv || !portfolioData) return;
      setHeroUploading(true);
      try {
        const compressed = await compressPortfolioImage(file);
        const uploaded = await uploadPortfolioImage(compressed);
        const result = upsertHeroGalleryImage(portfolioData.galleryImages, uploaded, file.name);
        if (!result.ok) {
          notify(result.error, 'error');
          return;
        }
        handlePortfolioDataChange({
          ...portfolioData,
          galleryImages: result.next,
        });
        notify('Photo du héro mise à jour.', 'success');
      } catch (err: unknown) {
        notify(
          formatApiErrorMessage(err, 'Erreur lors de l’import de la photo.'),
          'error'
        );
      } finally {
        setHeroUploading(false);
      }
    },
    [selectedCv, portfolioData, uploadPortfolioImage, handlePortfolioDataChange, notify]
  );

  const handlePublish = async (commitMessage?: string): Promise<boolean> => {
    if (!selectedCv) {
      notify('Créez d’abord un CV avant de le publier en ligne.', 'error');
      return false;
    }
    if (!slugValidation.ok) {
      notify(
        slugValidation.errorMessage || 'Choisissez un lien d’au moins 3 caractères.',
        'error'
      );
      return false;
    }
    if (isPublic && !hasActiveOnlineCvSubscription) {
      notify(
        'Activez le Pass Portfolio 30j ou Recherche 90j pour publier votre lien public.',
        'error'
      );
      setDashboardTab('credits');
      return false;
    }
    const usageCheck = canUseOnlineTheme({
      themeId: selectedTheme,
      cvList,
      onlineByCvId,
      isAdmin,
      excludeCvId: selectedCv.id,
    });
    if (!usageCheck.ok) {
      const meta = getPortfolioTemplateMeta(selectedTheme);
      notify(
        `Le modèle « ${meta.name} » est déjà utilisé sur « ${usageCheck.usedBy[0]?.docTitle || 'un autre CV en ligne'} » (1 utilisation max. par modèle).`,
        'error'
      );
      return false;
    }
    setSaving(true);
    try {
      const snapshotWithPortfolio = {
        ...selectedCv,
        portfolioTheme: selectedTheme,
        portfolioData: portfolioData ? { ...portfolioData, themeId: selectedTheme } : undefined,
      };
      const saved = await saveOnlineCv({
        cv: snapshotWithPortfolio,
        slug: cleanSlug,
        isPublic,
        showContact,
        allowPdfDownload,
        ...(commitMessage?.trim() ? { commitMessage: commitMessage.trim() } : {}),
      });
      setOnlineCvs((prev) =>
        dedupeOnlineCvsByCvId([saved, ...prev.filter((item) => item.cvId !== saved.cvId)])
      );
      setSlugInput(saved.slug);
      setSavedFingerprints((prev) => ({
        ...prev,
        [selectedCv.id]: computeOnlineCvFingerprint({
          cvId: selectedCv.id,
          themeId: selectedTheme,
          slug: saved.slug,
          isPublic: saved.isPublic,
          showContact: saved.showContact,
          allowPdfDownload: saved.allowPdfDownload,
          headline: portfolioData?.headline || '',
          subheadline: portfolioData?.subheadline || '',
          portfolioData,
          personalFullName: selectedCv.personal.fullName,
          personalTitle: selectedCv.personal.title,
          personalSummary: selectedCv.personal.summary,
          personalEmail: selectedCv.personal.email,
          personalPhone: selectedCv.personal.phone,
          personalLocation: selectedCv.personal.location,
        }),
      }));
      notify(
        commitMessage?.trim()
          ? `Version « ${commitMessage.trim()} » enregistrée dans l’historique.`
          : saved.isPublic
            ? 'Votre CV en ligne est à jour et prêt à partager !'
            : 'Modifications enregistrées (page gardée privée).',
        'success'
      );
      return true;
    } catch (err: unknown) {
      notify(
        formatApiErrorMessage(err, 'Erreur lors de la publication du CV en ligne.'),
        'error'
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (slug: string) => {
    if (!hasActiveOnlineCvSubscription) {
      notify(
        'Un Pass Portfolio 30j ou Pass Recherche 90j actif est requis pour copier votre lien public.',
        'error'
      );
      setDashboardTab('credits');
      return;
    }
    const url = `${origin}/?cv=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      notify('Lien du CV en ligne copié.', 'success');
      window.setTimeout(() => setCopiedSlug((cur) => (cur === slug ? null : cur)), 2000);
    } catch {
      notify('Impossible de copier automatiquement le lien.', 'error');
    }
  };

  const handleDelete = async (record: OnlineCVRecord) => {
    setDeletingId(record.id);
    try {
      await deleteOnlineCv(record.id);
      setOnlineCvs((prev) => prev.filter((item) => item.id !== record.id));
      setSavedFingerprints((prev) => {
        if (!(record.cvId in prev)) return prev;
        const next = { ...prev };
        delete next[record.cvId];
        return next;
      });
      setDeleteModalTarget(null);
      notify('Lien public retiré. Votre brouillon est conservé.', 'info');
    } catch (err: unknown) {
      notify(
        formatApiErrorMessage(err, 'Impossible de retirer ce CV en ligne.'),
        'error'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmPermanentDelete = async (
    doc: CVDocument,
    record: OnlineCVRecord | null
  ) => {
    const busyKey = record?.id || doc.id;
    setDeletingId(busyKey);
    try {
      if (record) {
        await deleteOnlineCv(record.id);
        setOnlineCvs((prev) => prev.filter((item) => item.id !== record.id));
      }
      setSavedFingerprints((prev) => {
        if (!(doc.id in prev)) return prev;
        const next = { ...prev };
        delete next[doc.id];
        return next;
      });

      const remaining = cvList.filter((item) => item.id !== doc.id);
      if (remaining.length > 0) {
        deleteCv(doc.id);
        if (selectedCvId === doc.id) {
          setSelectedCvId(remaining[0].id);
          setEditorOpen(false);
        }
      } else {
        updateCvById(doc.id, (prev) => ({
          ...prev,
          portfolioTheme: undefined,
          portfolioData: undefined,
        }));
        setSelectedTheme('agency-yellow');
        setEditorOpen(false);
        notify(
          'Version en ligne supprimée et modèle libéré (votre dernier document CV est conservé).',
          'info'
        );
      }
      setDeleteModalTarget(null);
    } catch (err: unknown) {
      notify(
        formatApiErrorMessage(err, 'Impossible de supprimer ce CV en ligne.'),
        'error'
      );
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    if (!deleteModalTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deletingId) {
        setDeleteModalTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteModalTarget, deletingId]);

  const previewDoc = useMemo(
    () =>
      selectedCv
        ? {
            ...selectedCv,
            portfolioTheme: selectedTheme,
            portfolioData: portfolioData || undefined,
            personal: showContact
              ? selectedCv.personal
              : { ...selectedCv.personal, email: '', phone: '' },
          }
        : null,
    [selectedCv, selectedTheme, portfolioData, showContact]
  );

  const statusLabel = existingForSelected
    ? existingForSelected.isPublic
      ? 'Public'
      : 'Privé'
    : 'Brouillon';

  const onlinePlan = subscriptionPlans.find((p) => p.planKey === 'online_cv_monthly');

  return (
    <>
      {!editorOpen ? (
        <OnlineCvDocumentsHub
          cvList={cvList}
          selectedCvId={selectedCv?.id || ''}
          onlineByCvId={onlineByCvId}
          unreadMessagesCount={unreadMessagesCount}
          copiedSlug={copiedSlug}
          deletingId={deletingId}
          onOpenEditorForCv={(cvId) => {
            handleSelectCv(cvId);
            setEditorOpen(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onCreateNewCv={() => setCreateOnlineModalOpen(true)}
          onCopySlug={(slug) => void handleCopy(slug)}
          onRequestDeleteCv={(doc, rec) => setDeleteModalTarget({ doc, record: rec })}
          onGoToStats={() => setDashboardTab('online-cv-stats')}
          onGoToMessages={() => setDashboardTab('online-cv-messages')}
          onGoToTalents={() => {
            setRoute('talents');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      ) : (
        <GutenbergBlockEditorPanel
          cvList={cvList}
          selectedCv={selectedCv}
          selectedCvId={selectedCv?.id || ''}
          onSelectCvId={handleSelectCv}
          onOpenCreateCv={() => setCreateOnlineModalOpen(true)}
          onBackToHub={() => {
            setEditorOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        themeId={selectedTheme}
        onChooseTheme={handleChooseTheme}
        data={portfolioData}
        previewDoc={previewDoc}
        onPortfolioChange={handlePortfolioDataChange}
        onCvChange={(updater) => {
          if (selectedCv) updateCvById(selectedCv.id, updater);
        }}
        onUploadImage={uploadPortfolioImage}
        onNotify={notify}
        onPublish={(commitMessage) => handlePublish(commitMessage)}
        saving={saving}
        canPublish={Boolean(selectedCv)}
        hasUnsavedChanges={hasUnsavedChanges}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenFullscreenPreview={() => setPreviewOpen(true)}
        slugInput={slugInput}
        onSlugInputChange={setSlugInput}
        cleanSlug={cleanSlug}
        slugError={slugValidation.errorMessage}
        liveUrl={liveUrl}
        isPublic={isPublic}
        onIsPublicChange={setIsPublic}
        showContact={showContact}
        onShowContactChange={setShowContact}
        allowPdfDownload={allowPdfDownload}
        onAllowPdfDownloadChange={setAllowPdfDownload}
        existingForSelected={existingForSelected}
        onlineCvMap={onlineByCvId}
        copiedSlug={copiedSlug}
        onCopySlug={(slug) => void handleCopy(slug)}
        deletingId={deletingId}
        onDeleteOnlineCv={(rec) => {
          const targetDoc = cvList.find((c) => c.id === rec.cvId) || selectedCv;
          if (targetDoc) {
            setDeleteModalTarget({ doc: targetDoc, record: rec });
          } else {
            void handleDelete(rec);
          }
        }}
        statusLabel={statusLabel}
        hasActiveSubscription={hasActiveOnlineCvSubscription}
        subscriptionExpiresAt={subscriptionEntitlements.onlineCvExpiresAt}
        onlinePlanPriceXof={onlinePlan?.priceXof ?? 1000}
        onlinePlanDurationDays={onlinePlan?.durationDays ?? 30}
        isAdmin={user?.role === 'administrateur'}
        onGoToCredits={() => setDashboardTab('credits')}
        onGoToSettings={() => setDashboardTab('settings')}
        onGoToTalents={() => {
          setRoute('talents');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        unreadMessagesCount={unreadMessagesCount}
        onUnreadCountChange={setUnreadMessagesCount}
        fetchAnalytics={stableFetchAnalytics}
        fetchMessages={stableFetchMessages}
        onToggleMessageRead={updateOnlineCvMessageRead}
        onDeleteMessage={deleteOnlineCvMessage}
        fetchRevisions={stableFetchRevisions}
        onRollbackRevision={rollbackOnlineCvRevision}
        onRevisionRestored={(result) => {
          setOnlineCvs((prev) =>
            dedupeOnlineCvsByCvId([
              result.onlineCv,
              ...prev.filter((item) => item.cvId !== result.onlineCv.cvId),
            ])
          );
          setSlugInput(result.onlineCv.slug);
          setIsPublic(result.onlineCv.isPublic);
          setShowContact(result.onlineCv.showContact);
          setAllowPdfDownload(result.onlineCv.allowPdfDownload);
          const nextTheme = resolvePortfolioTheme(result.snapshot);
          setSelectedTheme(nextTheme);
          setHistoryPast([]);
          setHistoryFuture([]);
          if (selectedCv) {
            const restoredDoc = {
              ...result.snapshot,
              id: selectedCv.id,
              portfolioTheme: nextTheme,
            };
            const restoredPortfolio = normalizePortfolioData(restoredDoc, nextTheme);
            updateCvById(selectedCv.id, () => restoredDoc);
            setSavedFingerprints((prev) => ({
              ...prev,
              [selectedCv.id]: computeOnlineCvFingerprint({
                cvId: selectedCv.id,
                themeId: nextTheme,
                slug: result.onlineCv.slug,
                isPublic: result.onlineCv.isPublic,
                showContact: result.onlineCv.showContact,
                allowPdfDownload: result.onlineCv.allowPdfDownload,
                headline: restoredPortfolio.headline || '',
                subheadline: restoredPortfolio.subheadline || '',
                portfolioData: restoredPortfolio,
                personalFullName: restoredDoc.personal?.fullName || '',
                personalTitle: restoredDoc.personal?.title || '',
                personalSummary: restoredDoc.personal?.summary || '',
                personalEmail: restoredDoc.personal?.email || '',
                personalPhone: restoredDoc.personal?.phone || '',
                personalLocation: restoredDoc.personal?.location || '',
              }),
            }));
          }
        }}
        />
      )}

      <CreateOnlineCvModal
        open={createOnlineModalOpen}
        onClose={() => setCreateOnlineModalOpen(false)}
        cvList={cvList}
        onlineByCvId={onlineByCvId}
        onSelectTheme={handleCreateOnlineCvWithTheme}
        onOpenExistingCv={(cvId) => {
          handleSelectCv(cvId);
          setEditorOpen(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <UnlockTemplateModal
        mode="online-cv"
        template={unlockThemeTarget?.virtualTemplate || null}
        onClose={() => setUnlockThemeTarget(null)}
        onUnlocked={() => {
          const targetThemeId = unlockThemeTarget?.meta.id;
          setUnlockThemeTarget(null);
          if (!targetThemeId) return;
          applyThemeToSelectedCv(targetThemeId);
        }}
      />

      {deleteModalTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[135] bg-[#050A38]/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !deletingId && setDeleteModalTarget(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-online-cv-title"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white border border-[#DCE7F0] rounded-2xl shadow-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                    <Trash2 size={17} />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="delete-online-cv-title"
                      className="text-base font-bold text-[#050A38] truncate"
                    >
                      {deleteModalTarget.record
                        ? 'Supprimer ce CV en ligne ?'
                        : 'Supprimer ce brouillon ?'}
                    </h2>
                    <p className="text-xs text-[#64748B] truncate">
                      {deleteModalTarget.doc.docTitle ||
                        deleteModalTarget.doc.personal?.fullName ||
                        'CV sans titre'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() => setDeleteModalTarget(null)}
                  aria-label="Fermer"
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF] cursor-pointer disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </div>

              <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed">
                {deleteModalTarget.record ? (
                  <>
                    Vous pouvez uniquement <strong>retirer le lien public</strong> (le brouillon reste dans votre compte) ou <strong>supprimer définitivement</strong> ce CV en ligne afin de libérer le modèle.
                    {cvList.length <= 1 &&
                      ' Comme c’est votre dernier CV, seule la version en ligne sera supprimée et le modèle sera libéré.'}
                  </>
                ) : cvList.length > 1 ? (
                  'Ce brouillon sera supprimé définitivement et son modèle redeviendra disponible.'
                ) : (
                  'Comme c’est votre dernier CV, la configuration CV en ligne sera réinitialisée pour libérer le modèle sans perdre votre document.'
                )}
              </p>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() => setDeleteModalTarget(null)}
                  className={`h-9 px-4 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-xs font-semibold text-[#050A38] cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                >
                  Annuler
                </button>

                {deleteModalTarget.record && (
                  <button
                    type="button"
                    disabled={Boolean(deletingId)}
                    onClick={() => void handleDelete(deleteModalTarget.record!)}
                    className={`h-9 px-3.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-800 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                  >
                    {deletingId === deleteModalTarget.record.id && (
                      <Loader2 size={13} className="animate-spin" />
                    )}
                    <span>Dépublier seulement</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() =>
                    void handleConfirmPermanentDelete(
                      deleteModalTarget.doc,
                      deleteModalTarget.record
                    )
                  }
                  className={`h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
                >
                  {deletingId && <Loader2 size={13} className="animate-spin" />}
                  <span>
                    {cvList.length > 1
                      ? 'Supprimer définitivement'
                      : 'Libérer le modèle'}
                  </span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Fullscreen Preview Modal */}
      {previewOpen && previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-[#1e1e1e]/75 backdrop-blur-xs flex flex-col p-1.5 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu du CV en ligne"
        >
          <div className="bg-white rounded-t-[4px] border border-[#e0e0e0] px-3 sm:px-5 h-12 flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs sm:text-sm font-semibold text-[#1e1e1e] truncate">
              Aperçu plein écran — {PORTFOLIO_TEMPLATES.find((t) => t.id === selectedTheme)?.name}
            </span>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className={`h-8 w-8 rounded-[2px] hover:bg-[#f0f0f0] text-[#1e1e1e] flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
              aria-label="Fermer l’aperçu"
            >
              <X size={18} />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-auto bg-[#f0f0f0] rounded-b-[4px] border-x border-b border-[#e0e0e0] flex justify-center p-1.5 sm:p-5">
            <div className="w-full max-w-[1180px] min-w-0 bg-white shadow-xl border border-[#dcdcde] overflow-hidden h-fit">
              {selectedTheme === 'classic-a4' ? (
                <div className="p-2.5 sm:p-4 flex flex-col items-center bg-[#EFF4FA] gap-4">
                  <div className="w-full max-w-[210mm] mx-auto">
                    <CVRenderer doc={previewDoc} />
                  </div>
                  <ClassicA4ProjectsShowcase
                    doc={previewDoc}
                    showContact={showContact}
                    editMode={false}
                  />
                </div>
              ) : (
                <PortfolioRenderer
                  doc={previewDoc}
                  themeId={selectedTheme}
                  showContact={showContact}
                  editMode={false}
                  onUploadHeroFile={(file) => void handleQuickHeroUpload(file)}
                  heroUploading={heroUploading}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
