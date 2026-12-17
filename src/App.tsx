import React, { Suspense, lazy } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { WemantcheProvider, useWemantche } from './context/WemantcheContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ToastStack } from './components/ToastStack';
import { HomeView } from './components/views/HomeView';

const TemplatesGalleryView = lazy(() =>
  import('./components/views/TemplatesGalleryView').then((m) => ({
    default: m.TemplatesGalleryView,
  }))
);
const DashboardView = lazy(() =>
  import('./components/views/DashboardView').then((m) => ({
    default: m.DashboardView,
  }))
);
const LoginView = lazy(() =>
  import('./components/views/LoginView').then((m) => ({
    default: m.LoginView,
  }))
);
const CVImportAgentsModal = lazy(() =>
  import('./components/modals/CVImportAgentsModal').then((m) => ({
    default: m.CVImportAgentsModal,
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
  const { route, isImportModalOpen } = useWemantche();
  const isStandaloneView =
    route === 'login' || route === 'workspace' || route === 'studio';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8FC] text-[#0B1F33]">
      {!isStandaloneView && <Navbar />}

      <main
        className={
          route === 'home' || isStandaloneView ? 'flex-1' : 'flex-1 pt-22 sm:pt-24'
        }
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            <Suspense fallback={<RouteFallback />}>
              {route === 'home' && <HomeView />}
              {route === 'templates' && <TemplatesGalleryView />}
              {(route === 'workspace' || route === 'studio') && <DashboardView />}
              {route === 'login' && <LoginView />}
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
      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <WemantcheProvider>
      <AppShell />
    </WemantcheProvider>
  );
}
