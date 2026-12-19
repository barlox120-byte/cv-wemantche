import React from 'react';
import { useWemantche } from '../context/WemantcheContext';
import { AppRoute } from '../types/wemantche';

export function Footer() {
  const { route, setRoute, openStudioTab, openDashboardTab, user } = useWemantche();

  const go = (r: AppRoute) => {
    setRoute(r);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer
      className={`no-print bg-white border-t border-[#DCE7F0] ${
        route === 'home' ? 'mt-0' : 'mt-16'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-[#DCE7F0]">
          <div className="md:col-span-2 space-y-3">
            <button
              type="button"
              onClick={() => go('home')}
              className="flex items-center gap-2.5 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
            >
              <img
                src="/images/wemantche-logo.jpg"
                alt="Wemantche"
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                className="w-8 h-8 rounded-xl object-cover border border-[#DCE7F0]"
                referrerPolicy="no-referrer"
              />
              <span className="font-display font-bold text-[#063B73]">WEMANTCHE CV GO</span>
            </button>
            <p className="text-sm text-[#5B7083] max-w-md leading-relaxed">
              Plateforme dédiée à la création de CV professionnels A4 : 20 modèles fidèles gratuits, import IA depuis PDF/Word, analyse ATS et export PDF vectoriel.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0B1F33]">Studio CV</h3>
            <ul className="space-y-2.5 text-sm text-[#5B7083]">
              <li>
                <button
                  type="button"
                  onClick={() => go('templates')}
                  className="hover:text-[#0057B8] transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  Modèles de CV (20)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openStudioTab('editor')}
                  className="hover:text-[#0057B8] transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  Éditeur de CV A4
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openDashboardTab('letter')}
                  className="hover:text-[#0057B8] transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  Lettre de motivation
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openDashboardTab('ats')}
                  className="hover:text-[#0057B8] transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  Analyseur ATS IA
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openStudioTab('interview')}
                  className="hover:text-[#0057B8] transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  Préparation entretien
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0B1F33]">Navigation &amp; Données</h3>
            <ul className="space-y-2.5 text-sm text-[#5B7083]">
              <li>
                <button
                  type="button"
                  onClick={() => go('home')}
                  className="hover:text-[#0057B8] transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  Accueil
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openDashboardTab('overview')}
                  className="hover:text-[#0057B8] transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  Tableau de bord
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openDashboardTab('applications')}
                  className="hover:text-[#0057B8] transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  Suivi candidatures
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    user ? openDashboardTab('credits') : go('login')
                  }
                  className="hover:text-[#0057B8] transition-colors cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
                >
                  {user ? 'Mes CV & Crédits' : 'Se connecter'}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5B7083]">
          <span>© {new Date().getFullYear()} WEMANTCHE CV Go. Vos CV sont sauvegardés localement dans votre navigateur.</span>
          <span>Données personnelles : gestion et suppression immédiate depuis « Mon espace ».</span>
        </div>
      </div>
    </footer>
  );
}
