import React, { useId, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Lock,
  Play,
  Terminal,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';

const PRO_EASE = [0.22, 1, 0.36, 1] as const;

type AssistantId = 'perplexity' | 'google' | 'chatgpt' | 'gemini' | 'claude';

interface AssistantNode {
  id: AssistantId;
  name: string;
  roleLabel: string;
  connectionNote: string;
}

const ASSISTANTS: AssistantNode[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    roleLabel: 'Connecteur OAuth',
    connectionNote: 'Découverte OAuth 2.1 + PKCE, 87 outils MCP',
  },
  {
    id: 'claude',
    name: 'Claude',
    roleLabel: 'Édition & relecture',
    connectionNote: 'Accès direct aux 87 outils de votre espace Wemantche',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    roleLabel: 'Structuration & contenu',
    connectionNote: 'Pilotage des CV A4, lettres, candidatures et ATS via MCP',
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    roleLabel: 'Recherche & synthèse',
    connectionNote: 'Serveur MCP distant compatible OAuth 2.1',
  },
  {
    id: 'google',
    name: 'Autres clients',
    roleLabel: 'API & jetons Bearer',
    connectionNote: 'Interopérabilité via jetons Bearer et protocole MCP standard',
  },
];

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
    label: 'CV A4 et ATS',
    prompt: 'Analyse mon CV face à cette offre produit et ajoute les mots-clés manquants',
    mcpAction: 'Analyse ATS exécutée et rubriques mises à jour',
    mcpBadge: 'Outil MCP · CV et ATS',
    mcpToolDetail: 'Expériences, mots-clés et rubriques synchronisés',
    resultTitle: 'CV enregistré',
    resultDetail: 'Prêt pour export PDF A4',
    previewType: 'theme',
    assistantId: 'chatgpt',
  },
  {
    id: 'projects',
    label: 'Lettre et suivi',
    prompt: 'Rédige une lettre de motivation pour cette offre et ajoute la candidature au suivi',
    mcpAction: 'Lettre créée et candidature ajoutée au tableau',
    mcpBadge: 'Outil MCP · Candidatures',
    mcpToolDetail: 'En-tête assorti au CV et statut « À envoyer »',
    resultTitle: 'Dossier prêt',
    resultDetail: 'Accessible dans votre espace',
    previewType: 'projects',
    assistantId: 'claude',
  },
  {
    id: 'sections',
    label: 'Structure du portfolio',
    prompt: 'Ajoute une section FAQ, réordonne mes projets et mets à jour mon CV en ligne',
    mcpAction: 'Sections réordonnées et enregistrées',
    mcpBadge: 'Outil MCP · Sections',
    mcpToolDetail: 'Ordre et visibilité mis à jour en base',
    resultTitle: 'Page synchronisée',
    resultDetail: 'Point de restauration sauvegardé',
    previewType: 'sections',
    assistantId: 'gemini',
  },
  {
    id: 'privacy',
    label: 'Visibilité du lien',
    prompt: 'Passe mon lien en privé le temps de relire ma version anglaise',
    mcpAction: 'Accès public suspendu sans perte d’URL',
    mcpBadge: 'Outil MCP · Publication',
    mcpToolDetail: 'Statut de publication mis à jour',
    resultTitle: 'Lien passé en privé',
    resultDetail: 'Réactivable à tout moment',
    previewType: 'privacy',
    assistantId: 'perplexity',
  },
];

function McpBrandMark({ size = 20, className = '' }: { size?: number; className?: string }) {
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

function AssistantLogo({ id, size = 18 }: { id: AssistantId; size?: number }) {
  const reactId = useId().replace(/:/g, '');

  switch (id) {
    case 'perplexity':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M19.785 0v7.272H22.5V17.62h-2.935V24l-7.037-6.194v6.145h-1.091v-6.152L4.392 24v-6.465H1.5V7.188h2.884V0l7.053 6.494V.19h1.09v6.49L19.786 0zm-7.257 9.044v7.319l5.946 5.234V14.44l-5.946-5.397zm-1.099-.08l-5.946 5.398v7.235l5.946-5.234V8.965zm8.136 7.58h1.844V8.349H13.46l6.105 5.54v2.655zm-8.982-8.28H2.59v8.195h1.8v-2.576l6.192-5.62zM5.475 2.476v4.71h5.115l-5.115-4.71zm13.219 0l-5.115 4.71h5.115v-4.71z"
            fill="#0F766E"
          />
        </svg>
      );
    case 'google':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M23 12.245c0-.905-.075-1.565-.236-2.25h-10.54v4.083h6.186c-.124 1.014-.797 2.542-2.294 3.569l-.021.136 3.332 2.53.23.022C21.779 18.417 23 15.593 23 12.245z"
            fill="#0B56A4"
          />
          <path
            d="M12.225 23c3.03 0 5.574-.978 7.433-2.665l-3.542-2.688c-.948.648-2.22 1.1-3.891 1.1a6.745 6.745 0 01-6.386-4.572l-.132.011-3.465 2.628-.045.124C4.043 20.531 7.835 23 12.225 23z"
            fill="#166534"
          />
          <path
            d="M5.84 14.175A6.65 6.65 0 015.463 12c0-.758.138-1.491.361-2.175l-.006-.147-3.508-2.67-.115.054A10.831 10.831 0 001 12c0 1.772.436 3.447 1.197 4.938l3.642-2.763z"
            fill="#B45309"
          />
          <path
            d="M12.225 5.253c2.108 0 3.529.892 4.34 1.638l3.167-3.031C17.787 2.088 15.255 1 12.225 1 7.834 1 4.043 3.469 2.197 7.062l3.63 2.763a6.77 6.77 0 016.398-4.572z"
            fill="#B91C1C"
          />
        </svg>
      );
    case 'chatgpt':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="#050A38" fillRule="evenodd" aria-hidden="true">
          <path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z" />
        </svg>
      );
    case 'gemini': {
      const gId = `gm-${reactId}`;
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={gId} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
              <stop stopColor="#0B56A4" />
              <stop offset="1" stopColor="#050A38" />
            </linearGradient>
          </defs>
          <path
            d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z"
            fill={`url(#${gId})`}
          />
        </svg>
      );
    }
    case 'claude':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z"
            fill="#9A3412"
          />
        </svg>
      );
  }
}

function ResultPreviewStrip({ type }: { type: PromptScenario['previewType'] }) {
  switch (type) {
    case 'theme':
      return (
        <div className="pt-3 border-t border-[#DCE5F2] flex items-center justify-between gap-3 text-[11.5px] font-mono tabular-nums text-[#475569]">
          <span>Contrôle ATS</span>
          <span className="font-semibold text-[#166534]">Exemple : rapport généré</span>
        </div>
      );
    case 'projects':
      return (
        <div className="pt-3 border-t border-[#DCE5F2] flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#334155]">
          <span className="px-2 py-0.5 rounded-md bg-[#F6F8FC] border border-[#DCE5F2]">CV assorti</span>
          <span className="px-2 py-0.5 rounded-md bg-[#F6F8FC] border border-[#DCE5F2]">Lettre PDF</span>
          <span className="px-2 py-0.5 rounded-md bg-[#F6F8FC] border border-[#DCE5F2]">À envoyer</span>
        </div>
      );
    case 'sections':
      return (
        <div className="pt-3 border-t border-[#DCE5F2] flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#334155]">
          <span>Présentation</span>
          <span aria-hidden="true" className="text-[#94A3B8]">/</span>
          <span>Projets</span>
          <span aria-hidden="true" className="text-[#94A3B8]">/</span>
          <span className="font-semibold text-[#0B56A4]">FAQ</span>
        </div>
      );
    case 'privacy':
      return (
        <div className="pt-3 border-t border-[#DCE5F2] flex items-center justify-between gap-2 text-[11.5px] text-[#475569]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#050A38]">
            <Lock size={13} strokeWidth={1.75} className="text-[#0B56A4]" />
            <span>Lien privé</span>
          </span>
          <span>URL conservée</span>
        </div>
      );
  }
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
    () => ASSISTANTS.find((a) => a.id === activeAssistantId) || ASSISTANTS[0],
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

  return (
    <section
      id="mcp"
      className="bg-[#F6F8FC] border-y border-[#DCE5F2] py-16 sm:py-24 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
        {/* Asymmetric Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
          <div className="lg:col-span-7 space-y-3">
            <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0B56A4]">
              <McpBrandMark size={14} className="text-[#050A38]" />
              <span>Connecteur MCP · OAuth 2.1 + PKCE</span>
            </p>
            <h2 className="font-display text-[1.9rem] sm:text-[2.4rem] lg:text-[2.65rem] font-extrabold tracking-[-0.025em] leading-[1.12] text-[#050A38] text-balance">
              Connectez votre espace carrière à vos outils de travail
            </h2>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <p className="text-[14.5px] sm:text-[15px] text-[#475569] leading-[1.6]">
              Reliez ChatGPT, Claude, Gemini ou tout client compatible MCP pour
              mettre à jour vos CV A4, lettres, candidatures et votre portfolio
              sans quitter votre conversation.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => openDashboardTab('settings')}
                className="h-10 px-4 rounded-lg bg-[#050A38] hover:bg-[#0B56A4] text-white text-[13px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Configurer le connecteur</span>
                <ArrowRight size={14} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => void handleCopyEndpoint()}
                className="h-10 px-4 rounded-lg bg-white hover:bg-[#F6F8FC] border border-[#DCE5F2] text-[#050A38] text-[13px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedUrl ? (
                  <Check size={14} strokeWidth={1.75} className="text-[#166534]" />
                ) : (
                  <Copy size={14} strokeWidth={1.75} className="text-[#64748B]" />
                )}
                <span>{copiedUrl ? 'Adresse copiée' : 'Copier l’adresse MCP'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Interactive Specification Sheet */}
        <div className="bg-white border border-[#DCE5F2] rounded-2xl overflow-hidden">
          {/* Top selector rail: assistants */}
          <div className="border-b border-[#DCE5F2] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#F6F8FC]/60">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Choisir un assistant">
              {ASSISTANTS.map((node) => {
                const isSelected = activeAssistantId === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => {
                      setActiveAssistantId(node.id);
                      setPulseCount((c) => c + 1);
                    }}
                    aria-pressed={isSelected}
                    className={`h-9 px-3 rounded-lg text-[12.5px] font-semibold inline-flex items-center gap-2 border transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-white border-[#0B56A4] text-[#050A38]'
                        : 'bg-transparent border-transparent text-[#475569] hover:text-[#050A38] hover:bg-white'
                    }`}
                  >
                    <AssistantLogo id={node.id} size={15} />
                    <span>{node.name}</span>
                  </button>
                );
              })}
            </div>

            <span className="text-[11.5px] font-mono text-[#64748B] tabular-nums">
              87 outils · {activeAssistant.roleLabel}
            </span>
          </div>

          {/* Interactive Prompt & Scenario Row */}
          <div className="p-5 sm:p-7 border-b border-[#DCE5F2] space-y-4">
            <form onSubmit={handlePromptSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 flex items-center bg-[#F6F8FC] border border-[#DCE5F2] rounded-lg px-3.5 h-11 focus-within:border-[#0B56A4] focus-within:bg-white transition-colors">
                <Terminal size={15} strokeWidth={1.75} className="text-[#64748B] mr-2.5 shrink-0" />
                <input
                  type="text"
                  value={promptValue}
                  onChange={(e) => setPromptValue(e.target.value)}
                  aria-label="Exemple de commande envoyée à votre espace via MCP"
                  placeholder="Saisissez une instruction de test…"
                  className="w-full bg-transparent text-[13.5px] text-[#050A38] placeholder:text-[#64748B] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-5 rounded-lg bg-[#0B56A4] hover:bg-[#050A38] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play size={13} strokeWidth={1.75} />
                <span>Simuler le flux</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11.5px] font-medium text-[#64748B] mr-1">Exemples :</span>
              {PROMPT_SCENARIOS.map((sc) => {
                const active = sc.id === activeScenarioId;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectScenario(sc)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#050A38] border-[#050A38] text-white'
                        : 'bg-white border-[#DCE5F2] text-[#475569] hover:border-[#0B56A4]/40 hover:text-[#050A38]'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Step Hairline Pipeline (No glows, no blur, crisp tabular ledger) */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeScenarioId}-${activeAssistantId}-${pulseCount}`}
              initial={prefersReducedMotion ? false : { opacity: 0.7, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0.7, y: -4 }}
              transition={{ duration: 0.18, ease: PRO_EASE }}
              className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#DCE5F2]"
            >
              {/* Step 01 */}
              <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#64748B] uppercase tracking-wider">
                    <span>01 · Instruction</span>
                    <AssistantLogo id={activeAssistant.id} size={16} />
                  </div>
                  <p className="text-[14px] font-semibold text-[#050A38]">
                    {activeAssistant.name}
                  </p>
                  <p className="text-[13px] text-[#475569] leading-relaxed bg-[#F6F8FC] border border-[#DCE5F2] rounded-lg px-3.5 py-2.5">
                    « {promptValue.trim() || activeScenario.prompt} »
                  </p>
                </div>
                <p className="text-[11.5px] text-[#64748B]">
                  {activeAssistant.connectionNote}
                </p>
              </div>

              {/* Step 02 */}
              <div className="p-5 sm:p-6 flex flex-col justify-between gap-4 bg-[#F6F8FC]/40">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#64748B] uppercase tracking-wider">
                    <span>02 · Serveur MCP</span>
                    <span className="inline-flex items-center gap-1 text-[#0B56A4]">
                      <Lock size={11} strokeWidth={1.75} />
                      OAuth 2.1
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#050A38] text-white flex items-center justify-center shrink-0">
                      <McpBrandMark size={17} />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <p className="text-[14px] font-semibold text-[#050A38] leading-snug">
                        {activeScenario.mcpAction}
                      </p>
                      <p className="text-[12.5px] text-[#475569]">
                        {activeScenario.mcpToolDetail}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-[11.5px] font-mono text-[#64748B] truncate">
                  {activeScenario.mcpBadge}
                </p>
              </div>

              {/* Step 03 */}
              <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#64748B] uppercase tracking-wider">
                    <span>03 · Résultat</span>
                    <span className="inline-flex items-center gap-1 text-[#166534] font-semibold">
                      <Check size={12} strokeWidth={1.75} />
                      Enregistré
                    </span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[14px] font-semibold text-[#050A38]">
                      {activeScenario.resultTitle}
                    </p>
                    <p className="text-[12.5px] text-[#475569]">
                      {activeScenario.resultDetail}
                    </p>
                  </div>
                </div>
                <ResultPreviewStrip type={activeScenario.previewType} />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
