import React, { useEffect, useState } from 'react';
import { ArrowLeft, FileText, Lock, Receipt, Scale } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import {
  formatNavHash,
  loadPersistedNav,
  parseNavHash,
  savePersistedNav,
} from '../../utils/navPersistence';

export type LegalTabId = 'mentions' | 'cgu' | 'cgv' | 'confidentialite';

const LEGAL_TABS: {
  id: LegalTabId;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  { id: 'mentions', label: 'Mentions légales', icon: Scale },
  { id: 'cgv', label: 'Conditions de vente (CGV)', icon: Receipt },
  { id: 'cgu', label: 'Conditions d’utilisation', icon: FileText },
  { id: 'confidentialite', label: 'Confidentialité', icon: Lock },
];

export function LegalView({ initialTab = 'mentions' }: { initialTab?: LegalTabId }) {
  const { setRoute, dashboardTab, studioSubTab } = useWemantche();
  const [tab, setTab] = useState<LegalTabId>(() => {
    if (typeof window !== 'undefined') {
      const rawTab = (new URLSearchParams(window.location.search).get('tab') || '')
        .trim()
        .toLowerCase();
      if (LEGAL_TABS.some((item) => item.id === rawTab)) {
        return rawTab as LegalTabId;
      }
      const hashTab = parseNavHash(window.location.hash)?.legalTab;
      if (hashTab) return hashTab;
    }
    return loadPersistedNav()?.legalTab ?? initialTab;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    savePersistedNav({
      route: 'legal',
      dashboardTab,
      studioSubTab,
      legalTab: tab,
    });
    const nextHash = formatNavHash({
      route: 'legal',
      dashboardTab,
      studioSubTab,
      legalTab: tab,
    });
    if ((window.location.hash || '') !== nextHash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${nextHash}`
      );
    }
  }, [tab, dashboardTab, studioSubTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHash = () => {
      const parsed = parseNavHash(window.location.hash);
      if (parsed?.route === 'legal' && parsed.legalTab) {
        setTab(parsed.legalTab);
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-8">
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            setRoute('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B56A4] hover:text-[#082A73] transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Retour à l’accueil</span>
        </button>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#0B56A4]">
            Agence Wemantche · Dernière mise à jour : 22 décembre 2026
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#050A38]">
            Informations légales &amp; transparence
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Documents légaux Wemantche"
          className="flex flex-wrap gap-2 pt-2 border-b border-[#E1EAF8] pb-3"
        >
          {LEGAL_TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0B56A4] text-white'
                    : 'bg-white border border-[#E1EAF8] text-[#475569] hover:text-[#050A38] hover:border-[#0B56A4]/40'
                }`}
              >
                <Icon size={13} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <article className="bg-white rounded-2xl border border-[#E1EAF8] p-6 sm:p-10 space-y-6 text-[14px] leading-relaxed text-[#334155] shadow-[0_8px_28px_rgba(11,86,164,0.05)]">
        {tab === 'mentions' && (
          <>
            <h2 className="font-display text-xl font-bold text-[#050A38]">
              1. Éditeur du site
            </h2>
            <p>
              Le service <strong>Wemantche CV Go</strong> est édité par{' '}
              <strong>Agence Wemantche</strong>, établie à Cotonou, République du Bénin.
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Site web :</strong> https://wemantche.com
              </li>
              <li>
                <strong>E-mail de contact :</strong>{' '}
                <a
                  href="mailto:contact@wemantche.com"
                  className="text-[#0B56A4] underline underline-offset-2"
                >
                  contact@wemantche.com
                </a>
              </li>
              <li>
                <strong>Support WhatsApp :</strong> +229 01 49 48 98 71
              </li>
              <li>
                <strong>Zone de service :</strong> Bénin, Afrique de l’Ouest et international.
              </li>
            </ul>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              2. Propriété intellectuelle
            </h2>
            <p>
              L’ensemble des 27 modèles de CV A4, des 20 papiers à en-tête assortis, des
              textes, de l’interface et de la marque Wemantche demeurent la propriété
              exclusive de l’Agence Wemantche. L’utilisateur conserve l’entière propriété
              des données et contenus personnels qu’il saisit dans ses CV et lettres.
            </p>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              3. Hébergement et paiements
            </h2>
            <p>
              Les paiements en ligne en francs CFA (XOF) sont traités de façon sécurisée
              par le prestataire agréé <strong>FedaPay</strong> (Mobile Money &amp; cartes
              bancaires). Aucune donnée bancaire ni code secret Mobile Money n’est stocké
              sur les serveurs de Wemantche.
            </p>
          </>
        )}

        {tab === 'cgv' && (
          <>
            <h2 className="font-display text-xl font-bold text-[#050A38]">
              1. Modèle tarifaire &amp; absence d’abonnement caché
            </h2>
            <p>
              Toutes les formules Wemantche fonctionnent en{' '}
              <strong>paiement unique en FCFA (XOF), sans prélèvement automatique ni
              reconduction tacite</strong>. La composition et la prévisualisation dans le
              studio sont accessibles avant achat ; l’export PDF/Word, les fonctionnalités
              IA et l’hébergement du CV en ligne public nécessitent une offre payante active.
            </p>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              2. Détail des offres
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Modèle à l’unité (dès 100 crédits) :</strong> achat unique valable à
                vie pour 1 modèle de CV A4 et 1 modèle de lettre (en-tête) au choix,
                modifications manuelles libres dans le Studio et export PDF/Word sans
                filigrane (quota de 4 exports PDF par modèle, 16 au total par compte).
              </li>
              <li>
                <strong>Pass Sprint 30j (3 000 FCFA) :</strong> accès de 30 jours à 5 modèles
                de CV &amp; 12 en-têtes de lettres, exports PDF/Word sans filigrane (4 exports
                PDF par modèle, 16 au total par compte) et outils IA complets (rédaction,
                import, ATS, entretien).
              </li>
              <li>
                <strong>Pass Recherche 90j (6 000 FCFA) :</strong> tout inclus pendant 90
                jours : 13 modèles de CV &amp; 12 en-têtes de lettres, exports PDF/Word sans
                filigrane (4 par modèle, 16 au total), outils IA inclus, publication et
                hébergement du CV en ligne public.
              </li>
              <li>
                <strong>Portfolio 30j (1 000 FCFA) :</strong> publication et hébergement du
                CV en ligne public (lien personnalisé, formulaire recruteur, statistiques)
                pendant 30 jours.
              </li>
            </ul>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              3. Activation, reçus et remboursements
            </h2>
            <p>
              Les droits achetés sont activés immédiatement après confirmation de la
              transaction par FedaPay. Un reçu officiel imprimable est disponible dans
              l’onglet <em>Crédits &amp; Pass</em> de votre tableau de bord. Les contenus
              numériques débloqués immédiatement étant non restituables, aucun remboursement
              n’est effectué après utilisation ou export, sauf erreur technique avérée ou
              double facturation constatée par notre support.
            </p>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              4. Réclamations
            </h2>
            <p>
              Pour toute question relative à un paiement FedaPay, écrivez à{' '}
              <a
                href="mailto:contact@wemantche.com"
                className="text-[#0B56A4] underline underline-offset-2"
              >
                contact@wemantche.com
              </a>{' '}
              ou contactez le support WhatsApp au <strong>+229 01 49 48 98 71</strong> avec
              le numéro de transaction (#ID).
            </p>
          </>
        )}

        {tab === 'cgu' && (
          <>
            <h2 className="font-display text-xl font-bold text-[#050A38]">
              1. Accès au service &amp; compte utilisateur
            </h2>
            <p>
              L’utilisateur s’engage à fournir des informations exactes lors de la création
              de son compte et à préserver la confidentialité de ses identifiants. Un compte
              est strictement personnel et ne peut être cédé ni partagé à des fins
              commerciales sans accord écrit de l’Agence Wemantche.
            </p>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              2. Usage acceptable &amp; outils IA
            </h2>
            <p>
              Les suggestions générées par les assistants IA (rédaction de CV, lettre de
              motivation, analyse ATS, simulation d’entretien) constituent une aide à la
              rédaction. L’utilisateur reste seul responsable de l’exactitude des faits,
              diplômes et expériences présentés dans ses candidatures.
            </p>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              3. CV en ligne public
            </h2>
            <p>
              Lorsque vous activez la publication d’un CV en ligne, vous autorisez la
              diffusion publique des informations que vous y incluez (nom, titre,
              expériences, réalisations, coordonnées choisies). Vous pouvez désactiver la
              publication à tout moment depuis votre tableau de bord.
            </p>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              4. Disponibilité &amp; suspension
            </h2>
            <p>
              Wemantche s’efforce d’assurer une disponibilité continue du service, hors
              opérations de maintenance. Tout abus, tentative de contournement de la
              facturation ou publication de contenu illicite peut entraîner la suspension
              immédiate du compte.
            </p>
          </>
        )}

        {tab === 'confidentialite' && (
          <>
            <h2 className="font-display text-xl font-bold text-[#050A38]">
              1. Données collectées
            </h2>
            <p>
              Nous collectons uniquement les données nécessaires au fonctionnement du
              service : identité et e-mail de compte, contenu de vos CV et lettres,
              historique des achats (identifiant FedaPay, montant, statut), et messages
              reçus via le formulaire de votre CV en ligne public.
            </p>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              2. Utilisation et partage des données
            </h2>
            <p>
              Vos données ne sont <strong>jamais vendues</strong> à des tiers. Elles sont
              uniquement transmises aux sous-traitants techniques indispensables (paiement
              FedaPay, hébergement base de données, traitement IA lorsque vous déclenchez
              explicitement une action IA).
            </p>

            <h2 className="font-display text-xl font-bold text-[#050A38] pt-2">
              3. Vos droits (accès, rectification, suppression)
            </h2>
            <p>
              Vous pouvez modifier ou supprimer vos CV, lettres et informations de compte à
              tout moment depuis votre espace personnel. Pour demander la suppression
              complète et définitive de votre compte et de toutes vos données, envoyez un
              e-mail à{' '}
              <a
                href="mailto:contact@wemantche.com"
                className="text-[#0B56A4] underline underline-offset-2"
              >
                contact@wemantche.com
              </a>
              . Nous traitons chaque demande sous 72 heures ouvrées.
            </p>
          </>
        )}
      </article>
    </section>
  );
}
