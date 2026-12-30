import React, { Suspense, useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { WemantcheProvider, useWemantche } from './context/WemantcheContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ToastStack } from './components/ToastStack';
import { OfflineBanner } from './components/OfflineBanner';
import { HomeView } from './components/views/HomeView';
import { PurchaseGateModal } from './components/modals/PurchaseGateModal';
import { SeoHead } from './components/SeoHead';
import { lazyWithRetry } from './components/SilentErrorBoundary';
import { trackAnalyticsEvent } from './utils/analyticsTracker';

const TemplatesGalleryView = lazyWithRetry(() =>
  import('./components/views/TemplatesGalleryView').then((m) => ({
    default: m.TemplatesGalleryView,
  }))
);
const TalentsDirectoryView = lazyWithRetry(() =>
  import('./components/views/TalentsDirectoryView').then((m) => ({
    default: m.TalentsDirectoryView,
  }))
);
const DashboardView = lazyWithRetry(() =>
  import('./components/views/DashboardView').then((m) => ({
    default: m.DashboardView,
  }))
);
const LoginView = lazyWithRetry(() =>
  import('./components/views/LoginView').then((m) => ({
    default: m.LoginView,
  }))
);
const CVImportAgentsModal = lazyWithRetry(() =>
  import('./components/modals/CVImportAgentsModal').then((m) => ({
    default: m.CVImportAgentsModal,
  }))
);
const PublicCVView = lazyWithRetry(() =>
  import('./components/views/PublicCVView').then((m) => ({
    default: m.PublicCVView,
  }))
);
const LegalView = lazyWithRetry(() =>
  import('./components/views/LegalView').then((m) => ({
    default: m.LegalView,
  }))
);

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[#DCE7F0] border-t-[#0057B8] animate-spin" />
    </div>
  );
}

function AppShell() {
  const { route, user, isImportModalOpen, purchaseGateTarget } = useWemantche();
  const publicCvSlug =
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('cv') || '').trim()
      : '';

  const effectiveRoute =
    !user && (route === 'workspace' || route === 'studio') ? 'login' : route;
  const isStandaloneView =
    effectiveRoute === 'login' ||
    effectiveRoute === 'workspace' ||
    effectiveRoute === 'studio';

  const lastTrackedKeyRef = useRef<string>('');
  useEffect(() => {
    const key = publicCvSlug ? `cv:${publicCvSlug}` : `route:${effectiveRoute}`;
    if (lastTrackedKeyRef.current === key) return;
    lastTrackedKeyRef.current = key;
    if (publicCvSlug) {
      trackAnalyticsEvent('online_cv_view', {
        path: `/cv/${publicCvSlug}`,
        meta: { slug: publicCvSlug },
      });
      trackAnalyticsEvent('page_view', {
        path: `/cv/${publicCvSlug}`,
      });
    } else {
      trackAnalyticsEvent('page_view', {
        path: effectiveRoute === 'home' ? '/' : `/${effectiveRoute}`,
        meta: { route: effectiveRoute },
      });
    }
  }, [effectiveRoute, publicCvSlug]);

  if (publicCvSlug) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <PublicCVView slug={publicCvSlug} />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8FF] text-[#050A38]">
      <SeoHead route={effectiveRoute} />
      {!isStandaloneView && <Navbar />}

      <main
        className={
          effectiveRoute === 'home' || isStandaloneView
            ? 'flex-1'
            : 'flex-1 pt-22 sm:pt-24'
        }
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={effectiveRoute}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            <Suspense fallback={<RouteFallback />}>
              {effectiveRoute === 'home' && <HomeView />}
              {effectiveRoute === 'templates' && <TemplatesGalleryView />}
              {effectiveRoute === 'talents' && <TalentsDirectoryView />}
              {(effectiveRoute === 'workspace' || effectiveRoute === 'studio') && (
                <DashboardView />
              )}
              {effectiveRoute === 'login' && <LoginView />}
              {effectiveRoute === 'legal' && <LegalView />}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {!isStandaloneView && <Footer />}
      {isImportModalOpen && (
        <Suspense fallback={null}>
          <CVImportAgentsModal />
        </Suspense>
      )}
      {purchaseGateTarget && <PurchaseGateModal />}
      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <OfflineBanner />
      <WemantcheProvider>
        <AppShell />
      </WemantcheProvider>
    </MotionConfig>
  );
}
