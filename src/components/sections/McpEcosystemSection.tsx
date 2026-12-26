import React, { useId, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  History,
  Layers,
  Lock,
  Palette,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';

const AVATAR_LEAD = '/src/assets/images/avatar_candidat_2_1797681449755.jpg';
const AVATAR_RESULT = '/src/assets/images/avatar_candidat_3_1797681450228.jpg';

const PRO_EASE = [0.16, 1, 0.3, 1] as const;
const REVEAL_VIEWPORT = { once: true, amount: 0.14 } as const;

type AssistantId = 'perplexity' | 'google' | 'chatgpt' | 'gemini' | 'claude';

interface AssistantNode {
  id: AssistantId;
  name: string;
  roleLabel: string;
  connectionNote: string;
  accent: string;
  glowRgba: string;
  /** Exact coordinates inside viewBox="0 0 760 280" so SVG wires lock dead-center */
  cx: number;
  cy: number;
  isHero?: boolean;
  delay: number;
}

const ARCH_W = 760;
const ARCH_H = 280;
const HUB_X = 380;
const HUB_Y = 232;

const ASSISTANTS: AssistantNode[] = [
  {
    id: 'perplexity',
    name: 'Perplexity',
    roleLabel: 'Recherche & synthèse',
    connectionNote: 'Serveur MCP distant compatible OAuth 2.1',
    accent: '#22B8CD',
    glowRgba: 'rgba(34, 184, 205, 0.38)',
    cx: 100,
    cy: 162,
    delay: 0,
  },
  {
    id: 'google',
    name: 'Google IA',
    roleLabel: 'Analyse & rédaction',
    connectionNote: 'Interopérabilité via jetons Bearer et API MCP',
    accent: '#4285F4',
    glowRgba: 'rgba(66, 133, 244, 0.38)',
    cx: 222,
    cy: 80,
    delay: 0.3,
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    roleLabel: 'Connecteur natif OAuth',
    connectionNote: 'Découverte OAuth 2.1 + PKCE active, 87 outils MCP',
    accent: '#10A37F',
    glowRgba: 'rgba(16, 163, 127, 0.42)',
    cx: 380,
    cy: 46,
    isHero: true,
    delay: 0.6,
  },
  {
    id: 'gemini',
    name: 'Gemini',
    roleLabel: 'Structuration & contenu',
    connectionNote: 'Pilotage des CV A4, lettres, candidatures, ATS et portfolios via MCP',
    accent: '#3186FF',
    glowRgba: 'rgba(49, 134, 255, 0.42)',
    cx: 538,
    cy: 80,
    delay: 0.9,
  },
  {
    id: 'claude',
    name: 'Claude',
    roleLabel: 'Édition & relecture',
    connectionNote: 'Connexion directe aux 87 outils de votre suite Wemantche',
    accent: '#D97757',
    glowRgba: 'rgba(217, 119, 87, 0.42)',
    cx: 660,
    cy: 162,
    delay: 1.2,
  },
];

function buildArchWirePath(node: AssistantNode): string {
  if (node.cx === HUB_X) {
    return `M ${node.cx} ${node.cy} L ${HUB_X} ${HUB_Y}`;
  }
  const midX = (node.cx + HUB_X) / 2;
  const ctrlY = node.cy < 110 ? node.cy + 44 : node.cy - 34;
  return `M ${node.cx} ${node.cy} Q ${midX} ${ctrlY} ${HUB_X} ${HUB_Y}`;
}

interface PromptScenario {
  id: string;
  label: string;
  prompt: string;
  mcpAction: string;
  mcpBadge: string;
  mcpToolDetail: string;
  resultTitle: string;
  resultDetail: string;
  previewType: 'theme' | 'projects' | 'sections' | 'privacy';
  assistantId: AssistantId;
}

const PROMPT_SCENARIOS: PromptScenario[] = [
  {
    id: 'theme',
    label: 'CV A4 & ATS',
    prompt: 'Analyse mon CV face à cette offre produit et ajoute les mots-clés manquants',
    mcpAction: 'Score ATS calculé & CV A4 mis à jour',
    mcpBadge: 'Outil MCP · CV & ATS',
    mcpToolDetail: 'Expériences, mots-clés & rubriques synchronisés',
    resultTitle: 'CV optimisé enregistré',
    resultDetail: 'Prêt pour export PDF immédiat',
    previewType: 'theme',
    assistantId: 'chatgpt',
  },
  {
    id: 'projects',
    label: 'Lettre & candidature',
    prompt: 'Rédige une lettre de motivation pour Stripe et ajoute la candidature en suivi',
    mcpAction: 'Lettre créée & candidature ajoutée au tableau',
    mcpBadge: 'Outil MCP · Candidatures',
    mcpToolDetail: 'En-tête assorti au CV & statut « À envoyer »',
    resultTitle: 'Dossier prêt à envoyer',
    resultDetail: 'Accessible dans votre espace',
    previewType: 'projects',
    assistantId: 'claude',
  },
  {
    id: 'sections',
    label: 'Structurer la page',
    prompt: 'Ajoute une section FAQ, des témoignages et réordonne mon CV en ligne',
    mcpAction: 'Nouvelles sections & animations configurées',
    mcpBadge: 'Outil MCP · Sections',
    mcpToolDetail: 'Ordre & visibilité enregistrés',
    resultTitle: 'Mise en page synchronisée',
    resultDetail: 'Snapshot sauvegardé en base',
    previewType: 'sections',
    assistantId: 'gemini',
  },
  {
    id: 'privacy',
    label: 'Visibilité & lien',
    prompt: 'Passe mon lien en privé le temps de relire ma version anglaise',
    mcpAction: 'Accès public suspendu et version traduite',
    mcpBadge: 'Outil MCP · Publication',
    mcpToolDetail: 'Statut mis à jour sans perte de lien',
    resultTitle: 'Confidentialité appliquée',
    resultDetail: 'Prêt à republier à tout moment',
    previewType: 'privacy',
    assistantId: 'perplexity',
  },
];

/** Official Model Context Protocol (MCP) mark */
function McpBrandMark({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden="true"
      className={className}
    >
      <path d="M15.688 2.343a2.588 2.588 0 00-3.61 0l-9.626 9.44a.863.863 0 01-1.203 0 .823.823 0 010-1.18l9.626-9.44a4.313 4.313 0 016.016 0 4.116 4.116 0 011.204 3.54 4.3 4.3 0 013.609 1.18l.05.05a4.115 4.115 0 010 5.9l-8.706 8.537a.274.274 0 000 .393l1.788 1.754a.823.823 0 010 1.18.863.863 0 01-1.203 0l-1.788-1.753a1.92 1.92 0 010-2.754l8.706-8.538a2.47 2.47 0 000-3.54l-.05-.049a2.588 2.588 0 00-3.607-.003l-7.172 7.034-.002.002-.098.097a.863.863 0 01-1.204 0 .823.823 0 010-1.18l7.273-7.133a2.47 2.47 0 00-.003-3.537z" />
      <path d="M14.485 4.703a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a4.115 4.115 0 000 5.9 4.314 4.314 0 006.016 0l7.12-6.982a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a2.588 2.588 0 01-3.61 0 2.47 2.47 0 010-3.54l7.12-6.982z" />
    </svg>
  );
}

/** Authentic official brand vector logos sourced from @lobehub/icons-static-svg */
function AssistantLogo({ id, size = 30 }: { id: AssistantId; size?: number }) {
  const reactId = useId().replace(/:/g, '');

  switch (id) {
    case 'perplexity':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M19.785 0v7.272H22.5V17.62h-2.935V24l-7.037-6.194v6.145h-1.091v-6.152L4.392 24v-6.465H1.5V7.188h2.884V0l7.053 6.494V.19h1.09v6.49L19.786 0zm-7.257 9.044v7.319l5.946 5.234V14.44l-5.946-5.397zm-1.099-.08l-5.946 5.398v7.235l5.946-5.234V8.965zm8.136 7.58h1.844V8.349H13.46l6.105 5.54v2.655zm-8.982-8.28H2.59v8.195h1.8v-2.576l6.192-5.62zM5.475 2.476v4.71h5.115l-5.115-4.71zm13.219 0l-5.115 4.71h5.115v-4.71z"
            fill="#22B8CD"
            fillRule="nonzero"
          />
        </svg>
      );

    case 'google':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M23 12.245c0-.905-.075-1.565-.236-2.25h-10.54v4.083h6.186c-.124 1.014-.797 2.542-2.294 3.569l-.021.136 3.332 2.53.23.022C21.779 18.417 23 15.593 23 12.245z"
            fill="#4285F4"
          />
          <path
            d="M12.225 23c3.03 0 5.574-.978 7.433-2.665l-3.542-2.688c-.948.648-2.22 1.1-3.891 1.1a6.745 6.745 0 01-6.386-4.572l-.132.011-3.465 2.628-.045.124C4.043 20.531 7.835 23 12.225 23z"
            fill="#34A853"
          />
          <path
            d="M5.84 14.175A6.65 6.65 0 015.463 12c0-.758.138-1.491.361-2.175l-.006-.147-3.508-2.67-.115.054A10.831 10.831 0 001 12c0 1.772.436 3.447 1.197 4.938l3.642-2.763z"
            fill="#FBBC05"
          />
          <path
            d="M12.225 5.253c2.108 0 3.529.892 4.34 1.638l3.167-3.031C17.787 2.088 15.255 1 12.225 1 7.834 1 4.043 3.469 2.197 7.062l3.63 2.763a6.77 6.77 0 016.398-4.572z"
            fill="#EB4335"
          />
        </svg>
      );

    case 'chatgpt':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="#10A37F"
          fillRule="evenodd"
          aria-hidden="true"
        >
          <path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z" />
        </svg>
      );

    case 'gemini': {
      const g0 = `gm0-${reactId}`;
      const g1 = `gm1-${reactId}`;
      const g2 = `gm2-${reactId}`;
      const starPath =
        'M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z';
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <defs>
            <linearGradient gradientUnits="userSpaceOnUse" id={g0} x1="7" x2="11" y1="15.5" y2="12">
              <stop stopColor="#08B962" />
              <stop offset="1" stopColor="#08B962" stopOpacity="0" />
            </linearGradient>
            <linearGradient gradientUnits="userSpaceOnUse" id={g1} x1="8" x2="11.5" y1="5.5" y2="11">
              <stop stopColor="#F94543" />
              <stop offset="1" stopColor="#F94543" stopOpacity="0" />
            </linearGradient>
            <linearGradient gradientUnits="userSpaceOnUse" id={g2} x1="3.5" x2="17.5" y1="13.5" y2="12">
              <stop stopColor="#FABC12" />
              <stop offset=".46" stopColor="#FABC12" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={starPath} fill="#3186FF" />
          <path d={starPath} fill={`url(#${g0})`} />
          <path d={starPath} fill={`url(#${g1})`} />
          <path d={starPath} fill={`url(#${g2})`} />
        </svg>
      );
    }

    case 'claude':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z"
            fill="#D97757"
            fillRule="nonzero"
          />
        </svg>
      );
  }
}

/** Mini scenario preview inside the result card so the workflow ends in a tangible visual */
function ResultPreviewStrip({ type }: { type: PromptScenario['previewType'] }) {
  switch (type) {
    case 'theme':
      return (
        <div className="flex items-center gap-1.5 pt-2">
          <span className="h-2 flex-1 rounded-full bg-[#E2E8F0] overflow-hidden">
            <span className="block h-full w-[88%] rounded-full bg-[#10B981]" />
          </span>
          <span className="ml-auto text-[10.5px] font-semibold text-[#047857]">Score ATS 88 %</span>
        </div>
      );
    case 'projects':
      return (
        <div className="grid grid-cols-3 gap-1.5 pt-2">
          {['CV assorti', 'Lettre PDF', 'À envoyer'].map((title) => (
            <div
              key={title}
              className="rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-1.5 py-1 text-[9.5px] font-semibold text-[#334155] truncate text-center"
            >
              {title}
            </div>
          ))}
        </div>
      );
    case 'sections':
      return (
        <div className="flex items-center gap-1.5 pt-2">
          {['Héros', 'Projets', 'FAQ', 'Avis'].map((s, idx) => (
            <span
              key={s}
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                idx >= 2
                  ? 'bg-[#EEF2FF] text-[#4338CA] border border-[#C7D2FE]'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0]'
              }`}
            >
              {s}
            </span>
          ))}
        </div>
      );
    case 'privacy':
      return (
        <div className="flex items-center justify-between gap-2 pt-2">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-[#0F172A]">
            <Lock size={11} className="text-[#4F46E5]" />
            <span>Lien privé</span>
          </div>
          <span className="text-[10.5px] text-[#64748B]">Version EN prête</span>
        </div>
      );
  }
}

/** Pixel-locked horizontal connector between workflow stages (desktop) */
function HorizontalFlowConnector({
  fromColor,
  toColor,
  delay = 0,
  reduced = false,
}: {
  fromColor: string;
  toColor: string;
  delay?: number;
  reduced?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `hflow-${uid}`;
  const glowId = `hglow-${uid}`;
  const pathD = 'M 6 32 C 26 32, 46 32, 66 32';

  return (
    <div className="hidden lg:flex items-center justify-center w-full" aria-hidden="true">
      <svg width="72" height="64" viewBox="0 0 72 64" fill="none" className="overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="72" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={fromColor} />
            <stop offset="100%" stopColor={toColor} />
          </linearGradient>
          <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <path
          d={pathD}
          stroke={`url(#${gradId})`}
          strokeWidth="2.2"
          strokeDasharray="4 4"
          strokeOpacity="0.85"
          filter={`url(#${glowId})`}
        >
          {!reduced && (
            <animate attributeName="stroke-dashoffset" from="16" to="0" dur="1.2s" repeatCount="indefinite" />
          )}
        </path>
        {!reduced && (
          <circle r="4" fill="#FFFFFF" stroke={toColor} strokeWidth="2" filter={`url(#${glowId})`}>
            <animateMotion dur="1.9s" begin={`${delay}s`} repeatCount="indefinite" path={pathD} />
          </circle>
        )}
        <circle cx="6" cy="32" r="3.5" fill={fromColor} />
        <circle cx="66" cy="32" r="3.5" fill={toColor} />
      </svg>
    </div>
  );
}

/** Pixel-locked vertical connector between workflow stages (mobile/tablet) */
function VerticalFlowConnector({
  fromColor,
  toColor,
  reduced = false,
}: {
  fromColor: string;
  toColor: string;
  reduced?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `vflow-${uid}`;

  return (
    <div className="flex lg:hidden items-center justify-center h-7" aria-hidden="true">
      <svg width="24" height="28" viewBox="0 0 24 28" fill="none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={fromColor} />
            <stop offset="100%" stopColor={toColor} />
          </linearGradient>
        </defs>
        <path d="M 12 3 L 12 25" stroke={`url(#${gradId})`} strokeWidth="2" strokeDasharray="3 3">
          {!reduced && (
            <animate attributeName="stroke-dashoffset" from="12" to="0" dur="1.1s" repeatCount="indefinite" />
          )}
        </path>
        <circle cx="12" cy="3" r="2.8" fill={fromColor} />
        <circle cx="12" cy="25" r="2.8" fill={toColor} />
      </svg>
    </div>
  );
}

export function McpEcosystemSection() {
  const { openDashboardTab } = useWemantche();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [activeAssistantId, setActiveAssistantId] = useState<AssistantId>('chatgpt');
  const [activeScenarioId, setActiveScenarioId] = useState<string>(PROMPT_SCENARIOS[0].id);
  const [promptValue, setPromptValue] = useState<string>(PROMPT_SCENARIOS[0].prompt);
  const [pulseCount, setPulseCount] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const activeAssistant = useMemo(
    () => ASSISTANTS.find((a) => a.id === activeAssistantId) || ASSISTANTS[2],
    [activeAssistantId]
  );

  const activeScenario = useMemo(
    () => PROMPT_SCENARIOS.find((s) => s.id === activeScenarioId) || PROMPT_SCENARIOS[0],
    [activeScenarioId]
  );

  const mcpEndpoint =
    typeof window !== 'undefined' ? `${window.location.origin}/mcp` : '/mcp';

  const handleSelectScenario = (scenario: PromptScenario) => {
    setActiveScenarioId(scenario.id);
    setActiveAssistantId(scenario.assistantId);
    setPromptValue(scenario.prompt);
    setPulseCount((c) => c + 1);
  };

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPulseCount((c) => c + 1);
  };

  const handleCopyEndpoint = async () => {
    try {
      await navigator.clipboard.writeText(mcpEndpoint);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  const ambientTiles = [
    {
      Icon: Palette,
      bg: 'bg-[#FEF3C7]/90 text-[#B45309]',
      glow: 'shadow-[0_18px_40px_-10px_rgba(245,158,11,0.28)]',
      cls: 'hidden xl:flex top-24 left-[5%]',
      rotate: -12,
      driftY: -10,
      duration: 6.4,
    },
    {
      Icon: Layers,
      bg: 'bg-[#E0F2FE]/90 text-[#0369A1]',
      glow: 'shadow-[0_18px_40px_-10px_rgba(14,165,233,0.25)]',
      cls: 'hidden xl:flex top-64 left-[2.8%]',
      rotate: 7,
      driftY: 12,
      duration: 7.4,
    },
    {
      Icon: Lock,
      bg: 'bg-[#ECFDF5]/90 text-[#047857]',
      glow: 'shadow-[0_18px_40px_-10px_rgba(16,185,129,0.26)]',
      cls: 'hidden xl:flex top-28 right-[5%]',
      rotate: 11,
      driftY: -11,
      duration: 6.8,
    },
    {
      Icon: History,
      bg: 'bg-[#EDE9FE]/90 text-[#6D28D9]',
      glow: 'shadow-[0_18px_40px_-10px_rgba(124,58,237,0.28)]',
      cls: 'hidden xl:flex top-64 right-[2.8%]',
      rotate: -7,
      driftY: 10,
      duration: 8,
    },
  ];

  return (
    <section
      id="mcp"
      className="max-w-[1360px] mx-auto px-3 sm:px-5 lg:px-8 py-8 sm:py-12 scroll-mt-16"
    >
      <div
        className="relative overflow-hidden rounded-[22px] sm:rounded-[32px] border border-[#DCE9FD] py-12 sm:py-16 lg:py-20 px-4 sm:px-8 shadow-[0_24px_70px_-28px_rgba(11,86,164,0.14)]"
        style={{
          backgroundImage: [
            'radial-gradient(60% 80% at 12% 24%, rgba(147, 197, 253, 0.55) 0%, rgba(219, 234, 254, 0.32) 48%, transparent 78%)',
            'radial-gradient(56% 78% at 88% 30%, rgba(186, 230, 253, 0.58) 0%, rgba(219, 234, 254, 0.32) 50%, transparent 80%)',
            'radial-gradient(52% 48% at 50% 0%, rgba(255, 255, 255, 0.96) 0%, transparent 76%)',
            'linear-gradient(135deg, #DBEAFE 0%, #FFFFFF 50%, #E0F2FE 100%)',
          ].join(', '),
        }}
      >
        {/* Subtle architectural dot texture masked behind copy (same as hero) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              'radial-gradient(rgba(11, 86, 164, 0.10) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            maskImage:
              'radial-gradient(ellipse 68% 54% at 50% 24%, black 20%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 68% 54% at 50% 24%, black 20%, transparent 100%)',
          }}
        />

        {/* Subtle top specular rim highlight (same as hero) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent"
        />

        {/* Dynamic ambient aurora orbs synced to active assistant brand color */}
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? undefined
            : { x: [0, 28, -16, 0], y: [0, -16, 10, 0], scale: [1, 1.08, 0.96, 1] }
        }
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[380px] rounded-full blur-[110px] opacity-50 transition-colors duration-700"
        style={{
          background: `radial-gradient(ellipse, ${activeAssistant.glowRgba} 0%, rgba(99, 102, 241, 0.14) 55%, transparent 78%)`,
        }}
      />

      {/* Levitating ambient glass tiles flanking wide desktop viewports */}
      {ambientTiles.map(({ Icon, bg, glow, cls, rotate, driftY, duration }, i) => (
        <motion.div
          key={i}
          aria-hidden="true"
          initial={{ rotate, y: 0 }}
          animate={
            prefersReducedMotion
              ? undefined
              : { y: [0, driftY, 0], rotate: [rotate, rotate + (i % 2 === 0 ? 4 : -4), rotate] }
          }
          transition={{ duration, repeat: Infinity, ease: 'easeInOut', delay: i * 0.45 }}
          className={`pointer-events-none select-none absolute w-13 h-13 rounded-2xl ${bg} ${glow} backdrop-blur-sm border border-white/90 items-center justify-center opacity-75 ${cls}`}
        >
          <Icon size={22} strokeWidth={2} />
        </motion.div>
      ))}

      <div className="relative z-10 max-w-[1140px] mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
        {/* Editorial Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.45, ease: PRO_EASE }}
          className="max-w-2xl mx-auto text-center space-y-3"
        >
          <div className="inline-flex items-center justify-center gap-2 text-[12.5px] font-semibold text-[#0B56A4] tracking-[-0.005em]">
            <McpBrandMark size={14} className="text-[#050A38]" />
            <span>Connecteur MCP</span>
            <span className="text-[#94A3B8]" aria-hidden="true">·</span>
            <span>OAuth 2.1 + PKCE</span>
            <span className="text-[#94A3B8]" aria-hidden="true">·</span>
            <span>87 outils temps réel</span>
          </div>

          <h2 className="font-display text-[1.95rem] sm:text-[2.75rem] lg:text-[3.1rem] font-extrabold tracking-[-0.035em] leading-[1.09] text-[#050A38] text-balance">
            Pilotez Toute Votre Suite Carrière Depuis Vos{' '}
            <span className="bg-gradient-to-r from-[#0B56A4] via-[#4F46E5] to-[#0EA5E9] bg-clip-text text-transparent">
              Assistants IA
            </span>
          </h2>

          <p className="text-[14.5px] sm:text-[15.5px] text-[#475569] leading-[1.6] max-w-[590px] mx-auto">
            Connectez ChatGPT, Claude, Gemini ou tout client compatible MCP pour
            gérer vos CV A4, lettres de motivation, candidatures, analyses ATS
            et CV en ligne en direct depuis la conversation.
          </p>
        </motion.div>

        {/* PART 1: Pixel-Locked AI Logo Arch + Official MCP Hub + Prompt Bar */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.48, delay: 0.06, ease: PRO_EASE }}
          className="max-w-[760px] mx-auto space-y-5"
        >
          {/* Exact coordinate space so every curved line hits dead-center at ALL screen sizes */}
          <div
            className="relative w-full mx-auto"
            style={{ aspectRatio: `${ARCH_W} / ${ARCH_H}` }}
          >
            {/* Dynamic glow spotlight directly under central MCP hub */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-0 w-[44%] h-[58%] rounded-full blur-[54px] transition-colors duration-500"
              style={{ background: activeAssistant.glowRgba, opacity: 0.44 }}
            />

            <svg
              aria-hidden="true"
              viewBox={`0 0 ${ARCH_W} ${ARCH_H}`}
              className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
            >
              <defs>
                <filter id="mcpArchGlow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {ASSISTANTS.map((node) => {
                const isSelected = activeAssistantId === node.id;
                const d = buildArchWirePath(node);
                return (
                  <g key={node.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke={isSelected ? node.accent : '#B4C3E0'}
                      strokeWidth={isSelected ? 2.5 : 1.4}
                      strokeDasharray={isSelected ? '6 6' : '4 6'}
                      strokeOpacity={isSelected ? 0.95 : 0.65}
                      filter={isSelected ? 'url(#mcpArchGlow)' : undefined}
                    >
                      {isSelected && !prefersReducedMotion && (
                        <animate
                          attributeName="stroke-dashoffset"
                          from="24"
                          to="0"
                          dur="1.05s"
                          repeatCount="indefinite"
                        />
                      )}
                    </path>

                    {isSelected && !prefersReducedMotion && (
                      <circle
                        r="5"
                        fill="#FFFFFF"
                        stroke={node.accent}
                        strokeWidth="2.4"
                        filter="url(#mcpArchGlow)"
                      >
                        <animateMotion
                          dur="1.7s"
                          repeatCount="indefinite"
                          path={d}
                        />
                      </circle>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* 5 Real AI Logo Badges locked to exact (cx, cy) percentages */}
            {ASSISTANTS.map((node) => {
              const isSelected = activeAssistantId === node.id;
              const leftPct = (node.cx / ARCH_W) * 100;
              const topPct = (node.cy / ARCH_H) * 100;

              return (
                <div
                  key={node.id}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                >
                  <motion.button
                    type="button"
                    onClick={() => {
                      setActiveAssistantId(node.id);
                      setPulseCount((c) => c + 1);
                    }}
                    aria-label={`Sélectionner ${node.name}`}
                    aria-pressed={isSelected}
                    whileHover={prefersReducedMotion ? undefined : { scale: 1.09, y: -3 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                    className={`relative rounded-full bg-white flex items-center justify-center cursor-pointer transition-shadow duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4] ${
                      node.isHero
                        ? 'w-14 h-14 sm:w-20 sm:h-20'
                        : 'w-12 h-12 sm:w-[70px] sm:h-[70px]'
                    } ${
                      isSelected
                        ? ''
                        : 'shadow-[0_14px_34px_-12px_rgba(15,23,42,0.14)] ring-1 ring-black/[0.05] hover:shadow-[0_18px_40px_-10px_rgba(15,23,42,0.18)]'
                    }`}
                    style={
                      isSelected
                        ? {
                            boxShadow: `0 0 0 2.5px ${node.accent}, 0 0 0 7px ${node.glowRgba.replace(/0\.\d+\)/, '0.14)')}, 0 0 36px -2px ${node.glowRgba}`,
                          }
                        : undefined
                    }
                  >
                    {isSelected && !prefersReducedMotion && (
                      <motion.span
                        aria-hidden="true"
                        initial={{ scale: 0.96, opacity: 0.65 }}
                        animate={{ scale: 1.44, opacity: 0 }}
                        transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
                        className="pointer-events-none absolute inset-0 rounded-full border-2"
                        style={{ borderColor: node.accent }}
                      />
                    )}
                    <span className="scale-[0.76] sm:scale-100 inline-flex items-center justify-center">
                      <AssistantLogo id={node.id} size={node.isHero ? 34 : 30} />
                    </span>
                  </motion.button>

                  {/* Crisp micro name label beneath each AI logo on tablet/desktop */}
                  <span
                    className={`hidden sm:block absolute left-1/2 -translate-x-1/2 -bottom-6 text-[11px] whitespace-nowrap transition-colors ${
                      isSelected ? 'font-bold text-[#050A38]' : 'font-medium text-[#64748B]'
                    }`}
                  >
                    {node.name}
                  </span>
                </div>
              );
            })}

            {/* Central Glowing Official MCP Hub locked to exact (HUB_X, HUB_Y) */}
            <div
              style={{
                left: `${(HUB_X / ARCH_W) * 100}%`,
                top: `${(HUB_Y / ARCH_H) * 100}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center"
            >
              {!prefersReducedMotion && (
                <>
                  <motion.span
                    aria-hidden="true"
                    animate={{ scale: [1, 1.85], opacity: [0.5, 0] }}
                    transition={{ duration: 2.3, repeat: Infinity, ease: 'easeOut' }}
                    className="pointer-events-none absolute inset-0 rounded-2xl border"
                    style={{ borderColor: activeAssistant.accent }}
                  />
                  <motion.span
                    aria-hidden="true"
                    animate={{ scale: [1, 1.55], opacity: [0.4, 0] }}
                    transition={{ duration: 2.3, repeat: Infinity, ease: 'easeOut', delay: 1.15 }}
                    className="pointer-events-none absolute inset-0 rounded-2xl border border-[#4F46E5]/55"
                  />
                </>
              )}
              <motion.div
                key={`hub-${pulseCount}`}
                initial={{ scale: 0.9, rotate: -6 }}
                animate={{ scale: [0.95, 1.1, 1], rotate: 0 }}
                transition={{ duration: 0.36, ease: PRO_EASE }}
                className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#050A38] via-[#1E3A8A] to-[#4F46E5] text-white flex items-center justify-center shadow-[0_0_32px_rgba(79,70,229,0.48),0_16px_32px_-10px_rgba(5,10,56,0.45)] border border-white/25"
                title="Serveur MCP Wemantche"
                aria-hidden="true"
              >
                <McpBrandMark size={24} />
              </motion.div>
            </div>
          </div>

          {/* Interactive Prompt Command Bar with live selected AI logo */}
          <div className="relative max-w-[600px] mx-auto group pt-1">
            <motion.div
              aria-hidden="true"
              animate={
                prefersReducedMotion
                  ? undefined
                  : { opacity: [0.4, 0.72, 0.4] }
              }
              transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute -inset-1 rounded-full blur-xl opacity-55 group-hover:opacity-90 group-focus-within:opacity-100 transition-opacity duration-300"
              style={{
                background: `linear-gradient(90deg, ${activeAssistant.glowRgba} 0%, rgba(99, 102, 241, 0.5) 55%, rgba(56, 189, 248, 0.45) 100%)`,
              }}
            />

            <form
              onSubmit={handlePromptSubmit}
              className="relative bg-white/95 backdrop-blur-md rounded-full border border-[#D4E1F6] shadow-[0_20px_48px_-18px_rgba(37,99,235,0.24)] p-2 pl-3.5 sm:pl-4 flex items-center gap-3 focus-within:border-[#4F46E5]/70 transition-all"
            >
              <div
                className="w-8 h-8 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0"
                title={activeAssistant.name}
              >
                <AssistantLogo id={activeAssistant.id} size={18} />
              </div>

              <input
                type="text"
                value={promptValue}
                onChange={(e) => setPromptValue(e.target.value)}
                aria-label="Exemple de commande envoyée à votre CV en ligne via MCP"
                placeholder="Demandez une modification à votre portfolio…"
                className="flex-1 min-w-0 bg-transparent text-[13.5px] sm:text-[14px] text-[#050A38] placeholder:text-[#94A3B8] focus:outline-none truncate"
              />

              <motion.button
                type="submit"
                aria-label="Exécuter la simulation MCP"
                whileHover={prefersReducedMotion ? undefined : { scale: 1.06 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                className="relative overflow-hidden h-10 px-4 rounded-full bg-gradient-to-r from-[#050A38] via-[#1D4ED8] to-[#4F46E5] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 shadow-[0_0_22px_rgba(79,70,229,0.45)] cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700"
                />
                <Sparkles size={14} className="relative z-10" />
                <span className="relative z-10 hidden sm:inline">Tester</span>
              </motion.button>
            </form>
          </div>

          {/* Scenario Segmented Tabs with sliding active indicator */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {PROMPT_SCENARIOS.map((sc) => {
              const active = sc.id === activeScenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScenario(sc)}
                  className={`relative px-3.5 py-1.5 text-[12px] font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-white'
                      : 'bg-white/85 hover:bg-white text-[#475569] hover:text-[#050A38] border border-[#E1EAF8]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mcpScenarioActiveTab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#050A38] shadow-[0_8px_18px_-6px_rgba(5,10,56,0.48)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{sc.label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* PART 2: Balanced Horizontal 3-Stage Dot-Grid Workflow Board (Pixel-Locked Connectors) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.48, delay: 0.1, ease: PRO_EASE }}
          className="relative rounded-[26px] border border-[#DCE7F7] bg-[#FAFBFD] overflow-hidden shadow-[0_24px_60px_-28px_rgba(37,99,235,0.16)]"
          style={{
            backgroundImage: 'radial-gradient(#CBD5E1 1.15px, transparent 1.15px)',
            backgroundSize: '24px 24px',
          }}
        >
          {/* Ambient radial glow under the pipeline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[220px] rounded-full blur-[90px] opacity-40 transition-colors duration-700"
            style={{
              background: `radial-gradient(ellipse, ${activeAssistant.glowRgba} 0%, rgba(99, 102, 241, 0.2) 50%, rgba(16, 185, 129, 0.14) 80%, transparent 100%)`,
            }}
          />

          {/* Soft vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 84% 80% at 50% 50%, transparent 45%, rgba(250, 251, 253, 0.9) 100%)',
            }}
          />

          <div className="relative z-10 p-5 sm:p-8 lg:p-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeScenarioId}-${activeAssistantId}-${pulseCount}`}
                initial={{ opacity: 0.72, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0.72, y: -4 }}
                transition={{ duration: 0.22, ease: PRO_EASE }}
                className="grid grid-cols-1 lg:grid-cols-[1fr_72px_1.08fr_72px_1fr] items-stretch lg:items-center gap-0"
              >
                {/* STAGE 1: Assistant Prompt Card */}
                <div className="rounded-2xl bg-white/95 backdrop-blur-sm border border-[#E2E8F0] shadow-[0_14px_34px_-16px_rgba(15,23,42,0.12)] hover:-translate-y-0.5 hover:border-[#CBD5E1] transition-all duration-300 p-4 sm:p-5 space-y-3 h-full flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2.5 min-w-0">
                      <img
                        src={AVATAR_LEAD}
                        alt="Compte Wemantche"
                        width={36}
                        height={36}
                        className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-sm shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-bold text-[#050A38] leading-tight truncate">
                          {activeAssistant.name}
                        </p>
                        <p className="text-[11px] text-[#64748B] leading-tight truncate">
                          {activeAssistant.roleLabel}
                        </p>
                      </div>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                      <AssistantLogo id={activeAssistant.id} size={19} />
                    </div>
                  </div>

                  <p className="text-[13px] font-medium text-[#1E293B] leading-relaxed bg-[#F8FAFC] border border-[#E2E8F0]/80 rounded-xl px-3.5 py-2.5">
                    « {promptValue.trim() || activeScenario.prompt} »
                  </p>
                </div>

                {/* CONNECTOR 1 */}
                <HorizontalFlowConnector
                  fromColor={activeAssistant.accent}
                  toColor="#4F46E5"
                  delay={0}
                  reduced={prefersReducedMotion}
                />
                <VerticalFlowConnector
                  fromColor={activeAssistant.accent}
                  toColor="#4F46E5"
                  reduced={prefersReducedMotion}
                />

                {/* STAGE 2: Luminous MCP Orchestration Hub Card */}
                <div className="rounded-2xl p-[1.5px] bg-gradient-to-br from-[#60A5FA]/80 via-[#4F46E5]/80 to-[#10B981]/75 shadow-[0_20px_48px_-18px_rgba(79,70,229,0.34)] hover:-translate-y-0.5 transition-transform duration-300 h-full">
                  <div className="rounded-[14.5px] bg-white p-4 sm:p-5 space-y-3 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-[11.5px] font-semibold text-[#4F46E5]">
                        <Wand2 size={14} />
                        <span>{activeScenario.mcpBadge}</span>
                      </div>
                      <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                        <Lock size={11} className="text-[#4F46E5]" />
                        <span>OAuth 2.1</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#050A38] to-[#4F46E5] text-white flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(79,70,229,0.35)]">
                        <McpBrandMark size={19} />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[14px] font-bold text-[#050A38] leading-snug">
                          {activeScenario.mcpAction}
                        </p>
                        <p className="text-[12px] text-[#64748B]">
                          {activeScenario.mcpToolDetail}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* CONNECTOR 2 */}
                <HorizontalFlowConnector
                  fromColor="#4F46E5"
                  toColor="#10B981"
                  delay={0.75}
                  reduced={prefersReducedMotion}
                />
                <VerticalFlowConnector
                  fromColor="#4F46E5"
                  toColor="#10B981"
                  reduced={prefersReducedMotion}
                />

                {/* STAGE 3: Live Portfolio Output Card */}
                <div className="rounded-2xl bg-white/95 backdrop-blur-sm border border-[#D1FAE5] shadow-[0_16px_38px_-16px_rgba(16,185,129,0.24)] hover:-translate-y-0.5 hover:shadow-[0_20px_46px_-14px_rgba(16,185,129,0.32)] transition-all duration-300 p-4 sm:p-5 h-full flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-[#34D399] to-[#059669] text-white flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(16,185,129,0.45)]">
                        {!prefersReducedMotion && (
                          <motion.span
                            aria-hidden="true"
                            animate={{ scale: [1, 1.5], opacity: [0.55, 0] }}
                            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
                            className="pointer-events-none absolute inset-0 rounded-xl border border-[#10B981]/65"
                          />
                        )}
                        <Check size={17} strokeWidth={2.8} className="relative z-10" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-[#050A38] truncate">
                          {activeScenario.resultTitle}
                        </p>
                        <p className="text-[11.5px] text-[#64748B] truncate">
                          {activeScenario.resultDetail}
                        </p>
                      </div>
                    </div>
                    <img
                      src={AVATAR_RESULT}
                      alt="Portfolio mis à jour"
                      width={34}
                      height={34}
                      className="w-8.5 h-8.5 rounded-full object-cover ring-2 ring-[#ECFDF5] shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <ResultPreviewStrip type={activeScenario.previewType} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Clean Action Row + Grounded Facts */}
        <div className="flex flex-col items-center gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto max-w-[340px] sm:max-w-none">
            <motion.button
              type="button"
              onClick={() => openDashboardTab('settings')}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              className="group relative overflow-hidden h-11 px-6 rounded-xl bg-gradient-to-r from-[#050A38] via-[#0B56A4] to-[#4F46E5] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_14px_34px_-8px_rgba(79,70,229,0.46)] hover:shadow-[0_18px_40px_-8px_rgba(79,70,229,0.58)] transition-shadow cursor-pointer whitespace-nowrap"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700"
              />
              <span className="relative z-10">Connecter ChatGPT &amp; MCP</span>
              <ArrowRight size={15} className="relative z-10 transition-transform duration-200 group-hover:translate-x-0.5" />
            </motion.button>

            <button
              type="button"
              onClick={() => void handleCopyEndpoint()}
              className="h-11 px-5 rounded-xl bg-white/95 hover:bg-[#F4F8FF] border border-[#DCE7F0] hover:border-[#BFD4F5] text-[#050A38] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)] transition-all cursor-pointer whitespace-nowrap"
            >
              {copiedUrl ? <Check size={15} className="text-[#059669]" /> : <Copy size={15} className="text-[#64748B]" />}
              <span>{copiedUrl ? 'Adresse MCP copiée' : 'Copier l’adresse MCP'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12.5px] text-[#64748B] text-center">
            <span>{activeAssistant.name} · {activeAssistant.connectionNote}</span>
            <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">·</span>
            <span>Restauration en 1 clic</span>
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
