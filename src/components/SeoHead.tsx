import { useEffect } from 'react';
import type { AppRoute } from '../types/wemantche';
import { getRouteKeywords } from '../data/seoKeywords';

const BASE_URL = 'https://cv.wemantche.com';

interface RouteSeoConfig {
  title: string;
  description: string;
  canonicalPath: string;
  robots: string;
}

const ROUTE_SEO: Record<AppRoute, RouteSeoConfig> = {
  home: {
    title: 'Wemantche CV Go — CV A4 ATS, Lettres & Portfolio IA',
    description:
      'Créez votre CV A4 compatible ATS, une lettre assortie et un portfolio en ligne avec Studio AI. 27 modèles pros, export PDF/Word et Mobile Money dès 500 FCFA.',
    canonicalPath: '/',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  templates: {
    title: '27 Modèles de CV A4 & ATS — Wemantche CV Go',
    description:
      'Explorez 27 modèles de CV A4 professionnels (Exécutif, ATS, Éditorial et Bento) avec lettres de motivation assorties et export PDF/Word sans logo.',
    canonicalPath: '/?page=templates',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
  },
  talents: {
    title: 'Annuaire des Talents & Portfolios — Wemantche CV Go',
    description:
      'Découvrez les CV en ligne et portfolios interactifs des talents francophones publiés sur Wemantche CV Go. Recherche par métier, ville et disponibilité.',
    canonicalPath: '/?page=talents',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
  },
  legal: {
    title: 'Mentions légales & confidentialité — Wemantche CV Go',
    description:
      'Consultez les mentions légales, la politique de confidentialité et les conditions d’utilisation de la plateforme Wemantche CV Go.',
    canonicalPath: '/?page=legal',
    robots: 'index, follow',
  },
  login: {
    title: 'Connexion — Wemantche CV Go',
    description:
      'Connectez-vous à votre espace Wemantche CV Go pour accéder à vos CV A4, lettres de motivation, analyses ATS et portfolio en ligne.',
    canonicalPath: '/?page=login',
    robots: 'noindex, nofollow',
  },
  workspace: {
    title: 'Tableau de bord — Wemantche CV Go',
    description: 'Espace personnel Wemantche CV Go.',
    canonicalPath: '/',
    robots: 'noindex, nofollow',
  },
  studio: {
    title: 'Studio CV A4 — Wemantche CV Go',
    description: 'Éditeur privé Wemantche CV Go.',
    canonicalPath: '/',
    robots: 'noindex, nofollow',
  },
};

function setMetaByName(name: string, content: string): void {
  let el = document.querySelector(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setMetaByProperty(property: string, content: string): void {
  let el = document.querySelector(`meta[property="${property}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', property);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string): void {
  let el = document.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

const TEMPLATE_GROUP_SEO: Record<string, { title: string; description: string }> = {
  ats: {
    title: 'Modèles de CV ATS & Exécutif — Wemantche CV Go',
    description:
      'Découvrez nos modèles de CV A4 optimisés pour les logiciels ATS (Workday, Taleo, Greenhouse, SmartRecruiters) et profils exécutifs.',
  },
  contraste: {
    title: 'Modèles de CV Contraste & Sombre — Wemantche CV Go',
    description:
      'Parcourez nos modèles de CV A4 à fort contraste et colonne sombre avec lettres de motivation assorties et export PDF/Word.',
  },
  marine: {
    title: 'Modèles de CV Éditorial & Lumineux — Wemantche CV Go',
    description:
      'Explorez nos modèles de CV A4 clairs, éditoriaux et élégants conçus pour une lecture fluide par les recruteurs et ATS.',
  },
  creatif: {
    title: 'Modèles de CV Créatif & Bento — Wemantche CV Go',
    description:
      'Sélectionnez un modèle de CV A4 créatif ou Bento moderne avec mise en page calibrée et lettre de motivation assortie.',
  },
};

const LEGAL_TAB_SEO: Record<string, { title: string; description: string }> = {
  cgv: {
    title: 'Conditions générales de vente (CGV) — Wemantche CV Go',
    description:
      'Consultez les conditions générales de vente, tarifs en FCFA, Pass, crédits et paiements Mobile Money FedaPay de Wemantche CV Go.',
  },
  cgu: {
    title: 'Conditions générales d’utilisation (CGU) — Wemantche CV Go',
    description:
      'Consultez les conditions générales d’utilisation de la plateforme Wemantche CV Go, du Studio AI et des portfolios publics.',
  },
  confidentialite: {
    title: 'Politique de confidentialité — Wemantche CV Go',
    description:
      'Découvrez comment Wemantche CV Go protège vos données personnelles, vos CV, lettres de motivation et informations de compte.',
  },
};

export function SeoHead({ route }: { route: AppRoute }) {
  useEffect(() => {
    const baseConfig = ROUTE_SEO[route] || ROUTE_SEO.home;
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    let title = baseConfig.title;
    let description = baseConfig.description;
    let canonicalPath = baseConfig.canonicalPath;

    if (route === 'templates') {
      const group = (params?.get('group') || '').trim().toLowerCase();
      const groupSeo = TEMPLATE_GROUP_SEO[group];
      if (groupSeo) {
        title = groupSeo.title;
        description = groupSeo.description;
        canonicalPath = `/?page=templates&group=${group}`;
      }
    } else if (route === 'legal') {
      const tab = (params?.get('tab') || '').trim().toLowerCase();
      const tabSeo = LEGAL_TAB_SEO[tab];
      if (tabSeo) {
        title = tabSeo.title;
        description = tabSeo.description;
        canonicalPath = `/?page=legal&tab=${tab}`;
      }
    }

    const url = `${BASE_URL}${canonicalPath}`;
    document.title = title;
    setMetaByName('description', description);
    setMetaByName('keywords', getRouteKeywords(route));
    setMetaByName('robots', baseConfig.robots);
    setMetaByProperty('og:title', title);
    setMetaByProperty('og:description', description);
    setMetaByProperty('og:url', url);
    setMetaByName('twitter:title', title);
    setMetaByName('twitter:description', description);
    setMetaByName('twitter:url', url);
    setCanonical(url);
  }, [route]);

  return null;
}
