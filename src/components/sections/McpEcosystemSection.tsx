import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  History,
  Layers,
  Lock,
  MessageSquare,
  Palette,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';

const AVATAR_LEAD = '/src/assets/images/avatar_candidat_2_1797681449755.jpg';
const AVATAR_USER = '/src/assets/images/avatar_candidat_1_1797681449391.jpg';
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
  dotColor: string;
  lineIndex: number;
}

const ASSISTANTS: AssistantNode[] = [
  {
    id: 'perplexity',
    name: 'Perplexity',
    roleLabel: 'Recherche & synthèse',
    connectionNote: 'Serveur MCP distant compatible OAuth 2.1',
    accent: '#0F172A',
    dotColor: '#64748B',
    lineIndex: 0,
  },
  {
    id: 'google',
    name: 'Google IA',
    roleLabel: 'Analyse & rédaction',
    connectionNote: 'Interopérabilité via jetons Bearer et API MCP',
    accent: '#2563EB',
    dotColor: '#3B82F6',
    lineIndex: 1,
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    roleLabel: 'Connecteur natif OAuth',
    connectionNote: 'Découverte OAuth 2.1 + PKCE active, 26 outils MCP',
    accent: '#0D9488',
    dotColor: '#10B981',
    lineIndex: 2,
  },
  {
    id: 'gemini',
    name: 'Gemini',
    roleLabel: 'Structuration & contenu',
    connectionNote: 'Pilotage des sections, projets et styles via MCP',
    accent: '#4F46E5',
    dotColor: '#6366F1',
    lineIndex: 3,
  },
  {
    id: 'claude',
    name: 'Claude',
    roleLabel: 'Édition & relecture',
    connectionNote: 'Connexion directe aux 26 outils de votre portfolio',
    accent: '#D97745',
    dotColor: '#EA580C',
    lineIndex: 4,
  },
];

interface PromptScenario {
  id: string;
  label: string;
  prompt: string;
  mcpAction: string;
  mcpBadge: string;
  resultTitle: string;
  resultDetail: string;
  assistantId: AssistantId;
}

const PROMPT_SCENARIOS: PromptScenario[] = [
  {
    id: 'theme',
    label: 'Changer le thème',
    prompt: 'Passe mon CV en ligne en thème Designer Amber et affine le titre',
    mcpAction: 'Thème Designer Amber & en-tête appliqués',
    mcpBadge: 'Outil MCP · Design',
    resultTitle: 'Portfolio publié en direct',
    resultDetail: 'Restauration 1 clic sauvegardée',
    assistantId: 'chatgpt',
  },
  {
    id: 'projects',
    label: 'Ajouter des projets',
    prompt: 'Ajoute mes 3 derniers projets SaaS avec tags et liens démo',
    mcpAction: 'Section Projets mise à jour (3/6 publiés)',
    mcpBadge: 'Outil MCP · Projets',
    resultTitle: 'Cartes projets en ligne',
    resultDetail: 'Visibles sur les 5 modèles',
    assistantId: 'claude',
  },
  {
    id: 'sections',
    label: 'Structurer la page',
    prompt: 'Ajoute une section FAQ, des témoignages et réordonne la page',
    mcpAction: 'Nouvelles sections & animations configurées',
    mcpBadge: 'Outil MCP · Sections',
    resultTitle: 'Mise en page synchronisée',
    resultDetail: 'Ordre sauvegardé dans le snapshot',
    assistantId: 'gemini',
  },
  {
    id: 'privacy',
    label: 'Visibilité & lien',
    prompt: 'Passe mon lien en privé le temps de relire ma version anglaise',
    mcpAction: 'Accès public suspendu et version traduite',
    mcpBadge: 'Outil MCP · Publication',
    resultTitle: 'Confidentialité appliquée',
    resultDetail: 'Prêt à republier à tout moment',
    assistantId: 'perplexity',
  },
];

function AssistantGlyph({ id, size = 28 }: { id: AssistantId; size?: number }) {
  switch (id) {
    case 'perplexity':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 4V28M16 11L9 5V14M16 11L23 5V14M7 14H25V23L16 16L7 23V14ZM16 16L10 26M16 16L22 26"
            stroke="#0F172A"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'google':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M27.4 16.3c0-.8-.1-1.6-.2-2.4H16v4.6h6.4c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"
            fill="#4285F4"
          />
          <path
            d="M16 28c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H5.4v3.1C7.4 25.4 11.4 28 16 28Z"
            fill="#34A853"
          />
          <path
            d="M9.4 18.4c-.2-.7-.4-1.5-.4-2.4 0-.8.1-1.6.4-2.4v-3.1H5.4C4.5 12.2 4 14 4 16s.5 3.8 1.4 5.5l4-3.1Z"
            fill="#FBBC05"
          />
          <path
            d="M16 8.7c1.8 0 3.3.6 4.6 1.8l3.4-3.4C21.9 5.2 19.2 4 16 4 11.4 4 7.4 6.6 5.4 10.5l4 3.1c.9-2.8 3.5-4.9 6.6-4.9Z"
            fill="#EA4335"
          />
        </svg>
      );
    case 'chatgpt':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M25.2 13.7a6 6 0 0 0-.5-4.9 6.1 6.1 0 0 0-6.5-2.9A6 6 0 0 0 13.7 4a6.1 6.1 0 0 0-5.8 4.2 6 6 0 0 0-4 2.9 6.1 6.1 0 0 0 .8 7.1 6 6 0 0 0 .5 4.9 6.1 6.1 0 0 0 6.5 2.9 6 6 0 0 0 4.5 1.9 6.1 6.1 0 0 0 5.8-4.2 6 6 0 0 0 4-2.9 6.1 6.1 0 0 0-.8-7.1Z"
            stroke="#10A37F"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M16 10.2l5 2.9v5.8L16 21.8l-5-2.9v-5.8l5-2.9Z"
            stroke="#10A37F"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M16 10.2v-4M21 13.1l3.6-2M21 18.9l3.6 2M16 21.8v4M11 18.9l-3.6 2M11 13.1l-3.6-2"
            stroke="#10A37F"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'gemini':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="wmGeminiStar" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="55%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
          <path
            d="M16 3C16.8 10.8 21.2 15.2 29 16C21.2 16.8 16.8 21.2 16 29C15.2 21.2 10.8 16.8 3 16C10.8 15.2 15.2 10.8 16 3Z"
            fill="url(#wmGeminiStar)"
          />
        </svg>
      );
    case 'claude':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <g stroke="#D97745" strokeWidth="2.4" strokeLinecap="round">
            <line x1="16" y1="5" x2="16" y2="27" />
            <line x1="5" y1="16" x2="27" y2="16" />
            <line x1="8.2" y1="8.2" x2="23.8" y2="23.8" />
            <line x1="23.8" y1="8.2" x2="8.2" y2="23.8" />
            <line x1="11.8" y1="5.8" x2="20.2" y2="26.2" />
            <line x1="20.2" y1="5.8" x2="11.8" y2="26.2" />
            <line x1="5.8" y1="11.8" x2="26.2" y2="20.2" />
            <line x1="26.2" y1="11.8" x2="5.8" y2="20.2" />
          </g>
        </svg>
      );
  }
}

export function McpEcosystemSection() {
  const { openDashboardTab } = useWemantche();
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

  // Arch positions (percentage X/Y within desktop hub container) matching reference image_96e1f059
  const archPositions: { id: AssistantId; cls: string; sizeCls: string }[] = [
    { id: 'perplexity', cls: 'left-[4%] sm:left-[8%] lg:left-[12%] top-[44%]', sizeCls: 'w-14 h-14 sm:w-18 sm:h-18 lg:w-20 lg:h-20' },
    { id: 'google', cls: 'left-[18%] sm:left-[24%] lg:left-[27%] top-[16%]', sizeCls: 'w-14 h-14 sm:w-18 sm:h-18 lg:w-20 lg:h-20' },
    { id: 'chatgpt', cls: 'left-1/2 -translate-x-1/2 top-[2%]', sizeCls: 'w-16 h-16 sm:w-20 sm:h-20 lg:w-22 lg:h-22' },
    { id: 'gemini', cls: 'right-[18%] sm:right-[24%] lg:right-[27%] top-[16%]', sizeCls: 'w-14 h-14 sm:w-18 sm:h-18 lg:w-20 lg:h-20' },
    { id: 'claude', cls: 'right-[4%] sm:right-[8%] lg:right-[12%] top-[44%]', sizeCls: 'w-14 h-14 sm:w-18 sm:h-18 lg:w-20 lg:h-20' },
  ];

  // Outer floating blurred/sharp tiles inspired by image_5f091376
  const ambientTiles = [
    { Icon: Palette, bg: 'bg-[#FEF3C7] text-[#B45309]', cls: 'hidden lg:flex top-20 left-[4%] -rotate-12 opacity-75 blur-[0.8px]' },
    { Icon: Layers, bg: 'bg-[#E0F2FE] text-[#0369A1]', cls: 'hidden lg:flex top-56 left-[2%] rotate-6 opacity-55 blur-[1.4px]' },
    { Icon: Lock, bg: 'bg-[#ECFDF5] text-[#047857]', cls: 'hidden lg:flex top-24 right-[4%] rotate-12 opacity-75 blur-[0.8px]' },
    { Icon: History, bg: 'bg-[#EDE9FE] text-[#6D28D9]', cls: 'hidden lg:flex top-60 right-[2.5%] -rotate-6 opacity-55 blur-[1.4px]' },
  ];

  return (
    <section
      id="mcp"
      className="relative overflow-hidden py-16 sm:py-24 scroll-mt-16 border-y border-[#E1EAF8]"
      style={{
        backgroundImage: [
          'radial-gradient(58% 48% at 50% 24%, rgba(219, 234, 254, 0.52) 0%, rgba(238, 242, 255, 0.34) 48%, rgba(255, 255, 255, 0.96) 100%)',
          'radial-gradient(38% 35% at 15% 15%, rgba(224, 231, 255, 0.45) 0%, transparent 72%)',
          'radial-gradient(38% 35% at 85% 20%, rgba(219, 234, 254, 0.45) 0%, transparent 72%)',
          'linear-gradient(180deg, #F7F9FF 0%, #FFFFFF 54%, #F8FAFC 100%)',
        ].join(', '),
      }}
    >
      {/* Subtle floating flank tiles inspired by reference 1 */}
      {ambientTiles.map(({ Icon, bg, cls }, i) => (
        <div
          key={i}
          aria-hidden="true"
          className={`pointer-events-none select-none absolute w-13 h-13 rounded-2xl ${bg} shadow-[0_14px_30px_-10px_rgba(15,23,42,0.16)] border border-white/80 items-center justify-center ${cls}`}
        >
          <Icon size={22} strokeWidth={2} />
        </div>
      ))}

      <div className="relative z-10 max-w-[1160px] mx-auto px-4 sm:px-6 space-y-12 sm:space-y-14">
        {/* Header Copy — crisp editorial tone, zero static pill clutter */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.42, ease: PRO_EASE }}
          className="max-w-2xl mx-auto text-center space-y-3"
        >
          <div className="text-[12.5px] font-semibold text-[#0B56A4] tracking-[-0.005em]">
            <span>Connecteur MCP</span>
            <span className="mx-2 text-[#94A3B8]" aria-hidden="true">·</span>
            <span>OAuth 2.1 + PKCE</span>
            <span className="mx-2 text-[#94A3B8]" aria-hidden="true">·</span>
            <span>26 outils temps réel</span>
          </div>

          <h2 className="font-display text-[1.9rem] sm:text-[2.75rem] lg:text-[3.1rem] font-extrabold tracking-[-0.035em] leading-[1.09] text-[#050A38] text-balance">
            Pilotez Votre CV En Ligne Depuis Vos Assistants IA
          </h2>

          <p className="text-[14.5px] sm:text-[15.5px] text-[#475569] leading-[1.6] max-w-[600px] mx-auto">
            Connectez ChatGPT et tout client compatible MCP pour modifier vos
            textes, ajouter vos projets, changer de thème ou publier votre lien
            sans jamais quitter la conversation.
          </p>
        </motion.div>

        {/* PART A — Interactive Arch Hub + Prompt Bar (inspired by reference image_96e1f059) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.46, delay: 0.06, ease: PRO_EASE }}
          className="max-w-[780px] mx-auto space-y-5"
        >
          {/* Semi-circular logo arch + converging dashed SVG connectors */}
          <div className="relative h-[240px] sm:h-[285px] lg:h-[300px] w-full">
            <svg
              aria-hidden="true"
              viewBox="0 0 800 300"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              {[
                { id: 'perplexity' as AssistantId, d: 'M 135 162 Q 260 112 396 250', cx: 135, cy: 162 },
                { id: 'google' as AssistantId, d: 'M 252 96 Q 345 142 398 250', cx: 252, cy: 96 },
                { id: 'chatgpt' as AssistantId, d: 'M 400 78 L 400 246', cx: 400, cy: 78 },
                { id: 'gemini' as AssistantId, d: 'M 548 96 Q 455 142 402 250', cx: 548, cy: 96 },
                { id: 'claude' as AssistantId, d: 'M 665 162 Q 540 112 404 250', cx: 665, cy: 162 },
              ].map((wire) => {
                const isSelected = activeAssistantId === wire.id;
                return (
                  <g key={wire.id}>
                    <path
                      d={wire.d}
                      fill="none"
                      stroke={isSelected ? '#4F46E5' : '#A5B4FC'}
                      strokeWidth={isSelected ? 2 : 1.4}
                      strokeDasharray={isSelected ? '5 5' : '4 6'}
                      strokeOpacity={isSelected ? 0.9 : 0.65}
                    />
                    <circle
                      cx={wire.cx}
                      cy={wire.cy}
                      r={isSelected ? 5 : 3.5}
                      fill={isSelected ? '#4F46E5' : '#93C5FD'}
                    />
                  </g>
                );
              })}
            </svg>

            {/* 5 Circular Assistant Buttons */}
            {archPositions.map((pos) => {
              const node = ASSISTANTS.find((a) => a.id === pos.id)!;
              const isSelected = activeAssistantId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    setActiveAssistantId(node.id);
                    setPulseCount((c) => c + 1);
                  }}
                  aria-label={`Aperçu avec ${node.name}`}
                  aria-pressed={isSelected}
                  className={`absolute ${pos.cls} ${pos.sizeCls} rounded-full bg-white flex items-center justify-center cursor-pointer transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B56A4] ${
                    isSelected
                      ? 'scale-108 shadow-[0_22px_48px_-10px_rgba(79,70,229,0.28)] ring-2 ring-[#6366F1]/55'
                      : 'shadow-[0_16px_38px_-12px_rgba(15,23,42,0.12)] ring-1 ring-black/[0.04] hover:scale-105'
                  }`}
                >
                  <AssistantGlyph id={node.id} size={node.id === 'chatgpt' ? 32 : 28} />
                </button>
              );
            })}

            {/* Central Converging Sparkle Hub */}
            <motion.div
              key={`hub-${pulseCount}`}
              initial={{ scale: 0.92 }}
              animate={{ scale: [0.96, 1.08, 1] }}
              transition={{ duration: 0.35, ease: PRO_EASE }}
              className="absolute left-1/2 -translate-x-1/2 bottom-1 w-13 h-13 rounded-2xl bg-gradient-to-br from-[#60A5FA] via-[#4F46E5] to-[#0B56A4] text-white shadow-[0_16px_36px_-8px_rgba(79,70,229,0.45)] flex items-center justify-center"
              aria-hidden="true"
            >
              <Sparkles size={22} strokeWidth={2.2} />
            </motion.div>
          </div>

          {/* Interactive Prompt Command Bar (exact visual nod to image_96e1f059) */}
          <form
            onSubmit={handlePromptSubmit}
            className="relative max-w-[540px] mx-auto bg-white rounded-full border border-[#DCE7F5] shadow-[0_22px_50px_-16px_rgba(59,130,246,0.24)] p-2 pl-5 flex items-center gap-3 focus-within:border-[#6366F1]/60 focus-within:ring-4 focus-within:ring-[#6366F1]/10 transition-all"
          >
            <Search size={18} className="text-[#94A3B8] shrink-0" aria-hidden="true" />
            <input
              type="text"
              value={promptValue}
              onChange={(e) => setPromptValue(e.target.value)}
              aria-label="Exemple de commande envoyée à votre CV en ligne via MCP"
              placeholder="Demandez une modification à votre portfolio…"
              className="flex-1 min-w-0 bg-transparent text-[13.5px] sm:text-[14px] text-[#050A38] placeholder:text-[#94A3B8] focus:outline-none truncate"
            />
            <button
              type="submit"
              aria-label="Simuler l’exécution MCP"
              className="w-10 h-10 rounded-full bg-gradient-to-br from-[#60A5FA] via-[#4F46E5] to-[#2563EB] hover:brightness-105 active:scale-95 text-white flex items-center justify-center shrink-0 shadow-[0_10px_24px_-6px_rgba(79,70,229,0.5)] cursor-pointer transition-all"
            >
              <Sparkles size={17} />
            </button>
          </form>

          {/* Interactive Scenario Switcher (functional segmented filter tabs) */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            {PROMPT_SCENARIOS.map((sc) => {
              const active = sc.id === activeScenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScenario(sc)}
                  className={`px-3 py-1.5 text-[12px] font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#050A38] text-white'
                      : 'bg-white/80 hover:bg-white text-[#475569] hover:text-[#050A38] border border-[#E1EAF8]'
                  }`}
                >
                  {sc.label}
                </button>
              );
            })}
          </div>

          {/* Unboxed active assistant readout */}
          <div className="text-center text-[12.5px] text-[#64748B]">
            <span className="font-semibold text-[#050A38]">{activeAssistant.name}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{activeAssistant.connectionNote}</span>
          </div>
        </motion.div>

        {/* PART B — Dot-Grid Connected MCP Workflow Canvas (inspired by reference image_eb6bec24) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.5, delay: 0.1, ease: PRO_EASE }}
          className="relative rounded-[28px] border border-[#E1EAF8] bg-[#FAFBFD] overflow-hidden shadow-[0_24px_60px_-28px_rgba(15,23,42,0.12)]"
          style={{
            backgroundImage: 'radial-gradient(#CBD5E1 1.15px, transparent 1.15px)',
            backgroundSize: '26px 26px',
          }}
        >
          {/* Soft vignette so dot-grid fades subtly near edges */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 80% 78% at 50% 50%, transparent 45%, rgba(250, 251, 253, 0.88) 100%)',
            }}
          />

          <div className="relative z-10 p-6 sm:p-10 lg:p-12">
            {/* Curved connecting SVG lines (desktop layout) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1000 390"
              preserveAspectRatio="none"
              className="hidden lg:block pointer-events-none absolute inset-0 w-full h-full"
            >
              <defs>
                <linearGradient id="mcpFlowPink" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F472B6" />
                  <stop offset="55%" stopColor="#6366F1" />
                  <stop offset="100%" stopColor="#2563EB" />
                </linearGradient>
                <linearGradient id="mcpFlowRose" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FB7185" />
                  <stop offset="100%" stopColor="#10B981" />
                </linearGradient>
              </defs>

              {/* Node 1 -> Node 2 */}
              <path
                d="M 410 76 C 485 76, 485 110, 565 110"
                fill="none"
                stroke="url(#mcpFlowPink)"
                strokeWidth="2"
              />
              <circle cx="410" cy="76" r="4" fill="#050A38" />
              <circle cx="565" cy="110" r="4" fill="#050A38" />

              {/* Node 2 -> Node 3 */}
              <path
                d="M 620 156 L 620 202"
                fill="none"
                stroke="url(#mcpFlowPink)"
                strokeWidth="2"
              />
              <circle cx="620" cy="156" r="4" fill="#050A38" />
              <circle cx="620" cy="202" r="4" fill="#050A38" />

              {/* Side auth node -> Node 3 */}
              <path
                d="M 305 268 C 390 268, 390 238, 465 238"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="1.6"
              />
              <circle cx="305" cy="268" r="3.5" fill="#050A38" />
              <circle cx="465" cy="238" r="3.5" fill="#050A38" />

              {/* Node 3 -> Node 4 */}
              <path
                d="M 620 278 C 620 315, 675 315, 675 330"
                fill="none"
                stroke="url(#mcpFlowRose)"
                strokeWidth="2"
              />
              <circle cx="620" cy="278" r="4" fill="#050A38" />
              <circle cx="675" cy="330" r="4" fill="#050A38" />
            </svg>

            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeScenarioId}-${activeAssistantId}-${pulseCount}`}
                initial={{ opacity: 0.72, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0.72, y: -4 }}
                transition={{ duration: 0.22, ease: PRO_EASE }}
                className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-y-7 items-center"
              >
                {/* NODE 1: User Prompt Card */}
                <div className="lg:col-span-5 lg:col-start-1">
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_14px_34px_-14px_rgba(15,23,42,0.12)] px-5 py-4 flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#050A38] flex items-center justify-center shrink-0 mt-0.5">
                      <MessageSquare size={17} />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-[11px] font-medium text-[#64748B]">
                        Votre demande dans {activeAssistant.name}
                      </p>
                      <p className="text-[14px] font-semibold text-[#050A38] leading-snug">
                        « {promptValue.trim() || activeScenario.prompt} »
                      </p>
                    </div>
                  </div>
                </div>

                {/* NODE 2: Connected Candidate + AI Assistant Capsule */}
                <div className="lg:col-span-5 lg:col-start-7 flex lg:justify-start justify-center">
                  <div className="inline-flex items-center gap-3 rounded-full bg-white border border-[#E2E8F0] shadow-[0_14px_34px_-14px_rgba(15,23,42,0.12)] p-2 pr-5">
                    <img
                      src={AVATAR_LEAD}
                      alt="Compte Wemantche"
                      width={48}
                      height={48}
                      className="w-12 h-12 rounded-full object-cover ring-2 ring-white shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div
                      className="w-11 h-11 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0"
                      title={activeAssistant.name}
                    >
                      <AssistantGlyph id={activeAssistant.id} size={22} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[#050A38] leading-tight">
                        {activeAssistant.name}
                      </p>
                      <p className="text-[11.5px] text-[#64748B] leading-tight">
                        {activeAssistant.roleLabel}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Side Auth Capsule: OAuth 2.1 + PKCE */}
                <div className="lg:col-span-4 lg:col-start-1 flex lg:justify-start justify-center">
                  <div className="inline-flex items-center gap-3 rounded-full bg-white border border-[#E2E8F0] shadow-[0_12px_28px_-14px_rgba(15,23,42,0.1)] p-2 pr-4">
                    <img
                      src={AVATAR_USER}
                      alt="Session vérifiée"
                      width={42}
                      height={42}
                      className="w-10.5 h-10.5 rounded-full object-cover ring-2 ring-white shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="w-9 h-9 rounded-full bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                      <Lock size={15} />
                    </div>
                    <div className="text-left">
                      <p className="text-[12px] font-bold text-[#050A38] leading-tight">
                        OAuth 2.1
                      </p>
                      <p className="text-[11px] text-[#64748B] leading-tight">
                        Accès révocable
                      </p>
                    </div>
                  </div>
                </div>

                {/* NODE 3: Executed MCP Tool Action */}
                <div className="lg:col-span-6 lg:col-start-5">
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_14px_34px_-14px_rgba(15,23,42,0.12)] px-5 py-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                      <Wand2 size={20} />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11.5px] font-semibold text-[#059669]">
                        {activeScenario.mcpBadge}
                      </p>
                      <p className="text-[14.5px] font-bold text-[#050A38] leading-snug">
                        {activeScenario.mcpAction}
                      </p>
                    </div>
                  </div>
                </div>

                {/* NODE 4: Result & Rollback */}
                <div className="lg:col-span-6 lg:col-start-6">
                  <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_14px_34px_-14px_rgba(15,23,42,0.12)] px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#10B981] text-white flex items-center justify-center shrink-0">
                        <Check size={18} strokeWidth={2.8} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-[#050A38] truncate">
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
                      width={38}
                      height={38}
                      className="w-9.5 h-9.5 rounded-full object-cover ring-2 ring-[#F1F5F9] shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Clean Action Bar + Verified Specs (zero pills, single primary CTA) */}
        <div className="flex flex-col items-center gap-5">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] text-[#475569]">
            <span>26 outils portfolio &amp; CV en ligne</span>
            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
            <span>Connexion OAuth sans clé manuelle</span>
            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
            <span>Historique &amp; restauration en 1 clic</span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto max-w-[340px] sm:max-w-none">
            <button
              type="button"
              onClick={() => openDashboardTab('settings')}
              className="h-11 px-6 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_14px_30px_-8px_rgba(5,10,56,0.3)] hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <span>Connecter ChatGPT &amp; MCP</span>
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              onClick={() => void handleCopyEndpoint()}
              className="h-11 px-5 rounded-xl bg-white hover:bg-[#F4F8FF] border border-[#DCE7F0] text-[#050A38] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedUrl ? <Check size={15} className="text-[#059669]" /> : <Copy size={15} className="text-[#64748B]" />}
              <span>{copiedUrl ? 'Adresse MCP copiée' : 'Copier l’adresse MCP'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
