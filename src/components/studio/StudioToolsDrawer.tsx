import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Database,
  Download,
  Loader2,
  Play,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { apiUrl, parseApiJson } from '../../utils/api';

export interface StudioToolCategory {
  id: string;
  label: string;
  description: string;
}

export interface StudioToolCatalogItem {
  name: string;
  description: string;
  category: string;
  accessTier: 'open' | 'cv_suite' | 'portfolio';
  isMutation: boolean;
  requiredScope: string;
  requiredParams: string[];
  inputSchema: Record<string, unknown>;
}

export interface StudioResourceItem {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
}

export interface StudioPromptArg {
  name: string;
  description: string;
  required: boolean;
}

export interface StudioPromptItem {
  name: string;
  description: string;
  arguments: StudioPromptArg[];
}

export type StudioDrawerTab = 'tools' | 'resources' | 'prompts';

interface StudioToolsDrawerProps {
  open: boolean;
  initialTab?: StudioDrawerTab;
  onClose: () => void;
  sessionToken: string | null;
  toolsCount: number;
  categories: StudioToolCategory[];
  tools: StudioToolCatalogItem[];
  resources: StudioResourceItem[];
  prompts: StudioPromptItem[];
  availableCvs?: Array<{ id: string; label: string }>;
  availablePortfolios?: Array<{ id: string; label: string }>;
  loading: boolean;
  onAskAiWithTool: (tool: StudioToolCatalogItem) => void;
  onAskAiWithPrompt: (text: string) => void;
  onToolExecuted?: (payload: {
    tool: string;
    isMutation: boolean;
    summary: string;
    result: unknown;
  }) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/35 focus-visible:ring-offset-1';

const TIER_LABEL: Record<StudioToolCatalogItem['accessTier'], string> = {
  open: 'Ouvert',
  cv_suite: 'Suite CV',
  portfolio: 'Portfolio',
};

function buildDefaultArgsTemplate(tool: StudioToolCatalogItem): string {
  const schema = (tool.inputSchema || {}) as {
    properties?: Record<string, { type?: string }>;
  };
  const props = schema.properties && typeof schema.properties === 'object' ? schema.properties : {};
  const obj: Record<string, unknown> = {};
  for (const key of tool.requiredParams) {
    const t = props[key]?.type;
    if (t === 'boolean') obj[key] = false;
    else if (t === 'number' || t === 'integer') obj[key] = 0;
    else if (t === 'array') obj[key] = [];
    else if (t === 'object') obj[key] = {};
    else obj[key] = '';
  }
  return JSON.stringify(obj, null, 2);
}

function getSchemaParamHints(tool: StudioToolCatalogItem): Array<{
  key: string;
  type: string;
  required: boolean;
  enumValues?: string[];
}> {
  const schema = (tool.inputSchema || {}) as {
    properties?: Record<string, { type?: string; enum?: unknown[] }>;
  };
  const props = schema.properties && typeof schema.properties === 'object' ? schema.properties : {};
  const reqSet = new Set(tool.requiredParams);
  return Object.entries(props).map(([key, def]) => ({
    key,
    type: String(def?.type || 'any'),
    required: reqSet.has(key),
    enumValues:
      Array.isArray(def?.enum) && def.enum.length > 0
        ? def.enum.map(String).slice(0, 12)
        : undefined,
  }));
}

function downloadJsonFile(filename: string, data: string) {
  const blob = new Blob([data], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function StudioToolsDrawer({
  open,
  initialTab = 'tools',
  onClose,
  sessionToken,
  toolsCount,
  categories,
  tools,
  resources,
  prompts,
  availableCvs = [],
  availablePortfolios = [],
  loading,
  onAskAiWithTool,
  onAskAiWithPrompt,
  onToolExecuted,
}: StudioToolsDrawerProps) {
  const [activeTab, setActiveTab] = useState<StudioDrawerTab>(initialTab);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedTool, setExpandedTool] = useState<string | null>(null);
  const [argsDraft, setArgsDraft] = useState<string>('{}');
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<{ summary: string; result: unknown } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Resources state
  const [expandedResource, setExpandedResource] = useState<string | null>(null);
  const [resourceLoading, setResourceLoading] = useState(false);
  const [resourceError, setResourceError] = useState<string | null>(null);
  const [resourceContent, setResourceContent] = useState<{ uri: string; text: string } | null>(null);

  // Prompts state
  const [expandedPrompt, setExpandedPrompt] = useState<string | null>(null);
  const [promptArgs, setPromptArgs] = useState<Record<string, string>>({});
  const [promptLoading, setPromptLoading] = useState(false);
  const [promptError, setPromptError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tools.filter((t) => {
      if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;
      if (!q) return true;
      return `${t.name} ${t.description}`.toLowerCase().includes(q);
    });
  }, [tools, search, selectedCategory]);

  const filteredResources = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return resources;
    return resources.filter((r) => `${r.uri} ${r.name} ${r.description}`.toLowerCase().includes(q));
  }, [resources, search]);

  const filteredPrompts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return prompts;
    return prompts.filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(q));
  }, [prompts, search]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleToggleTool = (tool: StudioToolCatalogItem) => {
    if (expandedTool === tool.name) {
      setExpandedTool(null);
      setRunError(null);
      setRunResult(null);
      return;
    }
    setExpandedTool(tool.name);
    setArgsDraft(buildDefaultArgsTemplate(tool));
    setRunError(null);
    setRunResult(null);
  };

  const handleRunDirect = async (tool: StudioToolCatalogItem) => {
    if (!sessionToken) {
      setRunError('Connectez-vous pour exécuter les outils Wemantche.');
      return;
    }
    let parsedArgs: Record<string, unknown> = {};
    try {
      const raw = argsDraft.trim();
      const val = raw ? JSON.parse(raw) : {};
      if (!val || typeof val !== 'object' || Array.isArray(val)) {
        setRunError('Les arguments doivent être un objet JSON valide (ex. { "cvId": "..." }).');
        return;
      }
      parsedArgs = val as Record<string, unknown>;
    } catch {
      setRunError('JSON invalide. Vérifiez la syntaxe des arguments.');
      return;
    }

    setRunning(true);
    setRunError(null);
    setRunResult(null);
    try {
      const res = await fetch(apiUrl('/api/ai/tools/execute'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ tool: tool.name, args: parsedArgs }),
      });
      const data = await parseApiJson<{
        ok: boolean;
        tool: string;
        isMutation: boolean;
        summary: string;
        result: unknown;
      }>(res, 'Échec de l’exécution de cet outil.');
      setRunResult({ summary: data.summary, result: data.result });
      onToolExecuted?.({
        tool: data.tool,
        isMutation: data.isMutation,
        summary: data.summary,
        result: data.result,
      });
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Erreur inattendue.');
    } finally {
      setRunning(false);
    }
  };

  const handleReadResource = async (resItem: StudioResourceItem) => {
    if (expandedResource === resItem.uri && resourceContent?.uri === resItem.uri) {
      setExpandedResource(null);
      return;
    }
    setExpandedResource(resItem.uri);
    setResourceError(null);
    if (!sessionToken) {
      setResourceError('Connectez-vous pour lire les ressources Wemantche.');
      return;
    }
    setResourceLoading(true);
    setResourceContent(null);
    try {
      const res = await fetch(apiUrl('/api/ai/resources/read'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ uri: resItem.uri }),
      });
      const data = await parseApiJson<{
        ok: boolean;
        content: { uri: string; mimeType: string; text: string };
      }>(res, 'Impossible de lire cette ressource.');
      setResourceContent({ uri: data.content.uri, text: data.content.text });
    } catch (err) {
      setResourceError(err instanceof Error ? err.message : 'Erreur lors de la lecture.');
    } finally {
      setResourceLoading(false);
    }
  };

  const handleTogglePrompt = (p: StudioPromptItem) => {
    if (expandedPrompt === p.name) {
      setExpandedPrompt(null);
      setPromptError(null);
      return;
    }
    setExpandedPrompt(p.name);
    setPromptError(null);
    const defaults: Record<string, string> = {};
    for (const arg of p.arguments) {
      if (arg.name === 'cvId' && availableCvs[0]) defaults.cvId = availableCvs[0].id;
      else if (arg.name === 'portfolioId' && availablePortfolios[0]) {
        defaults.portfolioId = availablePortfolios[0].id;
      } else {
        defaults[arg.name] = '';
      }
    }
    setPromptArgs(defaults);
  };

  const handleLaunchPrompt = async (p: StudioPromptItem) => {
    const missing = p.arguments.find((a) => a.required && !(promptArgs[a.name] || '').trim());
    if (missing) {
      setPromptError(`Champ requis : ${missing.name}`);
      return;
    }
    if (!sessionToken) {
      setPromptError('Connectez-vous pour utiliser les prompts guidés.');
      return;
    }
    setPromptLoading(true);
    setPromptError(null);
    try {
      const res = await fetch(apiUrl('/api/ai/prompts/get'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ name: p.name, arguments: promptArgs }),
      });
      const data = await parseApiJson<{
        messages?: Array<{ content?: { text?: string } }>;
      }>(res, 'Impossible de charger ce prompt guidé.');
      const text = data.messages?.[0]?.content?.text || '';
      if (!text) {
        setPromptError('Le prompt généré est vide.');
        return;
      }
      onAskAiWithPrompt(text);
      onClose();
    } catch (err) {
      setPromptError(err instanceof Error ? err.message : 'Erreur lors du chargement du prompt.');
    } finally {
      setPromptLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="no-print fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#050A38]/35 backdrop-blur-[1px]"
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Catalogue des capacités Studio AI"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl h-full bg-white border-l border-[#E1EAF8] flex flex-col text-[#050A38] shadow-2xl shadow-[#050A38]/12"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#E1EAF8] flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-0.5 min-w-0">
                <h2 className="font-display text-base font-bold text-[#050A38]">
                  Catalogue d’outils
                </h2>
                <p className="text-xs text-[#64748B] tabular-nums">
                  {toolsCount || tools.length} outils · {resources.length} ressources · {prompts.length} prompts guidés
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer le catalogue"
                className={`w-9 h-9 rounded-lg hover:bg-[#F4F8FF] text-[#64748B] hover:text-[#050A38] flex items-center justify-center cursor-pointer shrink-0 transition-colors ${FOCUS_RING}`}
              >
                <X size={17} />
              </button>
            </div>

            {/* Tabs + Search + Category Filter */}
            <div className="px-5 pt-3.5 pb-3 border-b border-[#E1EAF8] space-y-3 shrink-0 bg-[#F8FAFC]">
              <div
                role="tablist"
                aria-label="Catégories du catalogue"
                className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#EFF4FB] border border-[#E1EAF8]"
              >
                {(
                  [
                    { id: 'tools', label: `Outils`, count: toolsCount || tools.length, icon: Wrench },
                    { id: 'resources', label: `Ressources`, count: resources.length, icon: Database },
                    { id: 'prompts', label: `Prompts`, count: prompts.length, icon: BookOpen },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`h-8 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                        active
                          ? 'bg-white text-[#050A38] shadow-2xs'
                          : 'text-[#64748B] hover:text-[#050A38]'
                      }`}
                    >
                      <Icon size={13} className={active ? 'text-[#0B56A4]' : ''} />
                      <span>{tab.label}</span>
                      <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    activeTab === 'tools'
                      ? 'Filtrer par nom ou usage (cv, lettre, ats, portfolio…)'
                      : activeTab === 'resources'
                        ? 'Filtrer une ressource wemantche://…'
                        : 'Filtrer un prompt guidé…'
                  }
                  className={`w-full h-9 pl-9 pr-3 rounded-lg bg-white border border-[#E1EAF8] text-xs text-[#050A38] placeholder:text-[#94A3B8] focus:border-[#0B56A4] ${FOCUS_RING}`}
                />
              </div>

              {activeTab === 'tools' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING} ${
                      selectedCategory === 'all'
                        ? 'bg-[#050A38] text-white'
                        : 'text-[#475569] hover:bg-white hover:text-[#050A38]'
                    }`}
                  >
                    Tous ({tools.length})
                  </button>
                  {categories.map((cat) => {
                    const count = tools.filter((t) => t.category === cat.id).length;
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING} ${
                          active
                            ? 'bg-[#050A38] text-white'
                            : 'text-[#475569] hover:bg-white hover:text-[#050A38]'
                        }`}
                      >
                        {cat.label.split(',')[0]} ({count})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* List Body */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#E1EAF8]">
              {loading ? (
                <div className="py-14 flex items-center justify-center gap-2 text-xs text-[#64748B]">
                  <Loader2 size={15} className="animate-spin text-[#0B56A4]" />
                  <span>Chargement du catalogue…</span>
                </div>
              ) : activeTab === 'tools' ? (
                filteredTools.length === 0 ? (
                  <div className="py-12 px-6 text-center text-xs text-[#64748B]">
                    Aucun outil ne correspond à votre recherche.
                  </div>
                ) : (
                  filteredTools.map((tool) => {
                    const isOpen = expandedTool === tool.name;
                    const paramHints = isOpen ? getSchemaParamHints(tool) : [];
                    const resultJson =
                      isOpen && runResult ? JSON.stringify(runResult.result, null, 2) : '';
                    return (
                      <div key={tool.name} className={isOpen ? 'bg-[#F8FAFC]' : 'bg-white'}>
                        <button
                          type="button"
                          onClick={() => handleToggleTool(tool)}
                          className={`w-full px-5 py-3.5 text-left flex items-start justify-between gap-3 cursor-pointer hover:bg-[#F4F8FF]/70 transition-colors ${FOCUS_RING}`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              <code className="font-mono font-semibold text-[#0B56A4]">
                                {tool.name}
                              </code>
                              <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                              <span className="text-[11px] text-[#64748B]">
                                {TIER_LABEL[tool.accessTier]}
                              </span>
                              {tool.isMutation && (
                                <>
                                  <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                                  <span className="text-[11px] font-medium text-amber-700">
                                    Écriture
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-xs text-[#475569] leading-relaxed line-clamp-2">
                              {tool.description}
                            </p>
                          </div>
                          <ChevronRight
                            size={15}
                            className={`text-[#94A3B8] shrink-0 mt-1 transition-transform ${
                              isOpen ? 'rotate-90 text-[#0B56A4]' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="px-5 pb-4 pt-1 space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onAskAiWithTool(tool);
                                  onClose();
                                }}
                                className={`h-8 px-3 rounded-lg bg-[#050A38] hover:bg-[#0B56A4] text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                              >
                                <ArrowUpRight size={13} />
                                <span>Utiliser dans l’assistant</span>
                              </button>
                            </div>

                            {paramHints.length > 0 && (
                              <div className="text-[11px] text-[#64748B] font-mono leading-relaxed">
                                Paramètres :{' '}
                                {paramHints.map((p, idx) => (
                                  <span
                                    key={p.key}
                                    title={p.enumValues ? `Valeurs : ${p.enumValues.join(', ')}` : p.type}
                                  >
                                    {idx > 0 ? ', ' : ''}
                                    <span className="text-[#050A38]">{p.key}</span>
                                    {p.required ? <span className="text-amber-700">*</span> : ''}
                                    <span className="text-[#94A3B8]">:{p.type}</span>
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="space-y-1.5">
                              <label className="block text-[11px] font-medium text-[#475569]">
                                Arguments JSON (exécution directe)
                              </label>
                              <textarea
                                rows={4}
                                value={argsDraft}
                                onChange={(e) => setArgsDraft(e.target.value)}
                                spellCheck={false}
                                className={`w-full rounded-lg bg-white border border-[#E1EAF8] px-3 py-2 text-[11.5px] font-mono text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
                              />
                              <button
                                type="button"
                                disabled={running}
                                onClick={() => void handleRunDirect(tool)}
                                className={`h-8 px-3.5 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                              >
                                {running ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <Play size={12} />
                                )}
                                <span>Exécuter</span>
                              </button>
                            </div>

                            {runError && (
                              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
                                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                                <span>{runError}</span>
                              </div>
                            )}

                            {runResult && (
                              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5 min-w-0">
                                    <CheckCircle2 size={14} className="shrink-0" />
                                    <span className="truncate">{runResult.summary}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => void copyText(`tool:${tool.name}`, resultJson)}
                                      className="h-7 px-2 rounded-md bg-white border border-emerald-200 hover:bg-emerald-100/60 text-[11px] font-medium text-emerald-900 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      {copiedKey === `tool:${tool.name}` ? <Check size={11} /> : <Copy size={11} />}
                                      <span>Copier</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => downloadJsonFile(`${tool.name}.json`, resultJson)}
                                      className="h-7 px-2 rounded-md bg-white border border-emerald-200 hover:bg-emerald-100/60 text-[11px] font-medium text-emerald-900 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Download size={11} />
                                      <span>JSON</span>
                                    </button>
                                  </div>
                                </div>
                                <pre className="max-h-48 overflow-auto text-[11px] font-mono text-[#050A38] bg-white border border-emerald-200/70 rounded-md p-2.5 whitespace-pre-wrap break-all">
                                  {resultJson}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )
              ) : activeTab === 'resources' ? (
                filteredResources.length === 0 ? (
                  <div className="py-12 px-6 text-center text-xs text-[#64748B]">
                    Aucune ressource trouvée.
                  </div>
                ) : (
                  filteredResources.map((item) => {
                    const isOpen = expandedResource === item.uri;
                    const loaded = resourceContent?.uri === item.uri ? resourceContent.text : null;
                    return (
                      <div key={item.uri} className={isOpen ? 'bg-[#F8FAFC]' : 'bg-white'}>
                        <button
                          type="button"
                          onClick={() => void handleReadResource(item)}
                          className={`w-full px-5 py-3.5 text-left flex items-start justify-between gap-3 cursor-pointer hover:bg-[#F4F8FF]/70 transition-colors ${FOCUS_RING}`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="text-[13px] font-semibold text-[#050A38]">{item.name}</div>
                            <code className="block text-[11px] font-mono text-[#0B56A4] truncate">
                              {item.uri}
                            </code>
                            <p className="text-xs text-[#64748B]">{item.description}</p>
                          </div>
                          <ChevronRight
                            size={15}
                            className={`text-[#94A3B8] shrink-0 mt-1 transition-transform ${
                              isOpen ? 'rotate-90 text-[#0B56A4]' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="px-5 pb-4 pt-1 space-y-2.5">
                            {resourceLoading && (
                              <div className="flex items-center gap-2 text-xs text-[#64748B] py-2">
                                <Loader2 size={13} className="animate-spin text-[#0B56A4]" />
                                <span>Lecture de la ressource…</span>
                              </div>
                            )}
                            {resourceError && (
                              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
                                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                                <span>{resourceError}</span>
                              </div>
                            )}
                            {loaded && (
                              <>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAskAiWithPrompt(
                                        `Analyse cette ressource (${item.uri} — ${item.name}) et résume les points clés :\n\n${loaded.slice(0, 6000)}`
                                      );
                                      onClose();
                                    }}
                                    className={`h-8 px-3 rounded-lg bg-[#050A38] hover:bg-[#0B56A4] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                                  >
                                    <ArrowUpRight size={13} />
                                    <span>Analyser dans l’assistant</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void copyText(`res:${item.uri}`, loaded)}
                                    className="h-8 px-2.5 rounded-lg bg-white border border-[#E1EAF8] hover:bg-[#F4F8FF] text-xs font-medium text-[#050A38] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    {copiedKey === `res:${item.uri}` ? <Check size={12} /> : <Copy size={12} />}
                                    <span>Copier</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      downloadJsonFile(
                                        `${item.uri.replace(/[^a-z0-9]+/gi, '-')}.json`,
                                        loaded
                                      )
                                    }
                                    className="h-8 px-2.5 rounded-lg bg-white border border-[#E1EAF8] hover:bg-[#F4F8FF] text-xs font-medium text-[#050A38] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Download size={12} />
                                    <span>JSON</span>
                                  </button>
                                </div>
                                <pre className="max-h-56 overflow-auto text-[11px] font-mono text-[#050A38] bg-white border border-[#E1EAF8] rounded-lg p-3 whitespace-pre-wrap break-all">
                                  {loaded}
                                </pre>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )
              ) : filteredPrompts.length === 0 ? (
                <div className="py-12 px-6 text-center text-xs text-[#64748B]">
                  Aucun prompt guidé trouvé.
                </div>
              ) : (
                filteredPrompts.map((p) => {
                  const isOpen = expandedPrompt === p.name;
                  return (
                    <div key={p.name} className={isOpen ? 'bg-[#F8FAFC]' : 'bg-white'}>
                      <button
                        type="button"
                        onClick={() => handleTogglePrompt(p)}
                        className={`w-full px-5 py-3.5 text-left flex items-start justify-between gap-3 cursor-pointer hover:bg-[#F4F8FF]/70 transition-colors ${FOCUS_RING}`}
                      >
                        <div className="min-w-0 space-y-1">
                          <code className="text-xs font-mono font-semibold text-[#0B56A4]">
                            {p.name}
                          </code>
                          <p className="text-xs text-[#475569] leading-relaxed">
                            {p.description}
                          </p>
                        </div>
                        <ChevronRight
                          size={15}
                          className={`text-[#94A3B8] shrink-0 mt-1 transition-transform ${
                            isOpen ? 'rotate-90 text-[#0B56A4]' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="px-5 pb-4 pt-1 space-y-3">
                          {p.arguments.map((arg) => {
                            const val = promptArgs[arg.name] || '';
                            if (arg.name === 'cvId' && availableCvs.length > 0) {
                              return (
                                <label key={arg.name} className="block space-y-1">
                                  <span className="text-[11px] font-medium text-[#475569]">
                                    {arg.description}
                                    {arg.required && <span className="text-amber-700"> *</span>}
                                  </span>
                                  <select
                                    value={val}
                                    onChange={(e) =>
                                      setPromptArgs((prev) => ({ ...prev, [arg.name]: e.target.value }))
                                    }
                                    className={`w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1EAF8] text-xs text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
                                  >
                                    <option value="">Sélectionner un CV…</option>
                                    {availableCvs.map((cv) => (
                                      <option key={cv.id} value={cv.id}>
                                        {cv.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              );
                            }
                            if (arg.name === 'portfolioId' && availablePortfolios.length > 0) {
                              return (
                                <label key={arg.name} className="block space-y-1">
                                  <span className="text-[11px] font-medium text-[#475569]">
                                    {arg.description}
                                    {arg.required && <span className="text-amber-700"> *</span>}
                                  </span>
                                  <select
                                    value={val}
                                    onChange={(e) =>
                                      setPromptArgs((prev) => ({ ...prev, [arg.name]: e.target.value }))
                                    }
                                    className={`w-full h-9 px-2.5 rounded-lg bg-white border border-[#E1EAF8] text-xs text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
                                  >
                                    <option value="">Sélectionner un portfolio…</option>
                                    {availablePortfolios.map((pf) => (
                                      <option key={pf.id} value={pf.id}>
                                        {pf.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              );
                            }
                            if (arg.name === 'jobDescription') {
                              return (
                                <label key={arg.name} className="block space-y-1">
                                  <span className="text-[11px] font-medium text-[#475569]">
                                    {arg.description}
                                    {arg.required && <span className="text-amber-700"> *</span>}
                                  </span>
                                  <textarea
                                    rows={4}
                                    value={val}
                                    onChange={(e) =>
                                      setPromptArgs((prev) => ({ ...prev, [arg.name]: e.target.value }))
                                    }
                                    placeholder="Collez le texte complet de l’offre…"
                                    className={`w-full px-3 py-2 rounded-lg bg-white border border-[#E1EAF8] text-xs text-[#050A38] placeholder:text-[#94A3B8] focus:border-[#0B56A4] ${FOCUS_RING}`}
                                  />
                                </label>
                              );
                            }
                            return (
                              <label key={arg.name} className="block space-y-1">
                                <span className="text-[11px] font-medium text-[#475569]">
                                  {arg.description}
                                  {arg.required && <span className="text-amber-700"> *</span>}
                                </span>
                                <input
                                  type="text"
                                  value={val}
                                  onChange={(e) =>
                                    setPromptArgs((prev) => ({ ...prev, [arg.name]: e.target.value }))
                                  }
                                  className={`w-full h-9 px-3 rounded-lg bg-white border border-[#E1EAF8] text-xs text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
                                />
                              </label>
                            );
                          })}

                          {promptError && (
                            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
                              <AlertCircle size={14} className="shrink-0 mt-0.5" />
                              <span>{promptError}</span>
                            </div>
                          )}

                          <button
                            type="button"
                            disabled={promptLoading}
                            onClick={() => void handleLaunchPrompt(p)}
                            className={`h-8 px-3.5 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                          >
                            {promptLoading ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <ArrowUpRight size={13} />
                            )}
                            <span>Charger dans l’assistant</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
