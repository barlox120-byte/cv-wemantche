import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { WemantcheProvider, useWemantche } from './context/WemantcheContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ToastStack } from './components/ToastStack';
import { HomeView } from './components/views/HomeView';
import { TemplatesGalleryView } from './components/views/TemplatesGalleryView';
import { DashboardView } from './components/views/DashboardView';
import { LoginView } from './components/views/LoginView';
import { CVImportAgentsModal } from './components/modals/CVImportAgentsModal';

function AppShell() {
  const { route } = useWemantche();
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
            {route === 'home' && <HomeView />}
            {route === 'templates' && <TemplatesGalleryView />}
            {(route === 'workspace' || route === 'studio') && <DashboardView />}
            {route === 'login' && <LoginView />}
          </motion.div>
        </AnimatePresence>
      </main>

      {!isStandaloneView && <Footer />}
      <CVImportAgentsModal />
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
