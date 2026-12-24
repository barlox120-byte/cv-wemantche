import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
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
  Sparkles,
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
    enumValues: Array.isArray(def?.enum) && def.enum.length > 0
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
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Catalogue MCP Studio AI"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl h-full bg-[#080C14] border-l border-white/[0.1] flex flex-col text-white shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/[0.09] flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Wrench size={15} className="text-[#38BDF8]" />
                  <span>Capacités MCP dans Studio AI</span>
                </div>
                <p className="text-[11.5px] text-white/55">
                  {toolsCount || tools.length} outils, {resources.length} ressources et {prompts.length} prompts guidés identiques au serveur MCP.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer le catalogue"
                className="w-8 h-8 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-white/75 hover:text-white cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            {/* MCP Pillar Tabs */}
            <div className="px-5 pt-3 pb-2.5 border-b border-white/[0.07] space-y-2.5 shrink-0">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.045] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setActiveTab('tools')}
                  className={`h-8 rounded-lg text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === 'tools'
                      ? 'bg-[#199BE2] text-white'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  <Wrench size={12} />
                  <span>Outils ({toolsCount || tools.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('resources')}
                  className={`h-8 rounded-lg text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === 'resources'
                      ? 'bg-[#199BE2] text-white'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  <Database size={12} />
                  <span>Ressources ({resources.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('prompts')}
                  className={`h-8 rounded-lg text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === 'prompts'
                      ? 'bg-[#199BE2] text-white'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  <BookOpen size={12} />
                  <span>Prompts ({prompts.length})</span>
                </button>
              </div>

              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    activeTab === 'tools'
                      ? 'Rechercher un outil (cv, lettre, ats, portfolio, seo, favicon…)'
                      : activeTab === 'resources'
                        ? 'Rechercher une ressource wemantche://…'
                        : 'Rechercher un prompt guidé…'
                  }
                  className="w-full h-9 pl-9 pr-3 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#199BE2]/70"
                />
              </div>

              {activeTab === 'tools' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      selectedCategory === 'all'
                        ? 'bg-[#199BE2]/25 text-[#7DD3FC] border border-[#199BE2]/45'
                        : 'bg-white/[0.04] text-white/65 border border-white/[0.08] hover:text-white'
                    }`}
                  >
                    Tous ({tools.length})
                  </button>
                  {categories.map((cat) => {
                    const count = tools.filter((t) => t.category === cat.id).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          selectedCategory === cat.id
                            ? 'bg-[#199BE2]/25 text-[#7DD3FC] border border-[#199BE2]/45'
                            : 'bg-white/[0.04] text-white/65 border border-white/[0.08] hover:text-white'
                        }`}
                      >
                        {cat.label.split(',')[0]} ({count})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
              {loading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-white/55">
                  <Loader2 size={15} className="animate-spin text-[#38BDF8]" />
                  <span>Chargement des capacités MCP…</span>
                </div>
              ) : activeTab === 'tools' ? (
                filteredTools.length === 0 ? (
                  <div className="py-10 text-center text-xs text-white/45">
                    Aucun outil ne correspond à votre recherche.
                  </div>
                ) : (
                  filteredTools.map((tool) => {
                    const isOpen = expandedTool === tool.name;
                    const paramHints = isOpen ? getSchemaParamHints(tool) : [];
                    const resultJson =
                      isOpen && runResult ? JSON.stringify(runResult.result, null, 2) : '';
                    return (
                      <div
                        key={tool.name}
                        className={`rounded-xl border transition-colors ${
                          isOpen
                            ? 'bg-[#0D1624] border-[#199BE2]/40'
                            : 'bg-white/[0.025] border-white/[0.08] hover:border-white/[0.15]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleTool(tool)}
                          className="w-full px-3.5 py-3 text-left flex items-start justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <code className="text-[11.5px] font-mono font-semibold text-[#7DD3FC]">
                                {tool.name}
                              </code>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-white/55">
                                {TIER_LABEL[tool.accessTier]}
                              </span>
                              {tool.isMutation && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                                  Écriture
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] text-white/60 leading-relaxed line-clamp-2">
                              {tool.description}
                            </p>
                          </div>
                          <ChevronRight
                            size={14}
                            className={`text-white/40 shrink-0 mt-1 transition-transform ${isOpen ? 'rotate-90 text-[#38BDF8]' : ''}`}
                          />
                        </button>

                        {isOpen && (
                          <div className="px-3.5 pb-3.5 pt-2 border-t border-white/[0.07] space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onAskAiWithTool(tool);
                                  onClose();
                                }}
                                className="h-8 px-3 rounded-lg bg-[#199BE2]/20 hover:bg-[#199BE2]/30 border border-[#199BE2]/40 text-[11px] font-semibold text-[#7DD3FC] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Sparkles size={12} />
                                <span>Demander à Studio AI</span>
                              </button>
                            </div>

                            {paramHints.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {paramHints.map((p) => (
                                  <span
                                    key={p.key}
                                    title={p.enumValues ? `Valeurs: ${p.enumValues.join(', ')}` : p.type}
                                    className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-white/65 border border-white/[0.07]"
                                  >
                                    {p.key}
                                    {p.required ? <span className="text-amber-300">*</span> : ''}
                                    <span className="text-white/35">:{p.type}</span>
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="space-y-1.5">
                              <label className="block text-[10.5px] font-medium text-white/55">
                                Arguments JSON (exécution directe)
                              </label>
                              <textarea
                                rows={4}
                                value={argsDraft}
                                onChange={(e) => setArgsDraft(e.target.value)}
                                spellCheck={false}
                                className="w-full rounded-lg bg-[#05080F] border border-white/[0.1] px-2.5 py-2 text-[11px] font-mono text-white/90 focus:outline-none focus:border-[#199BE2]/60"
                              />
                              <button
                                type="button"
                                disabled={running}
                                onClick={() => void handleRunDirect(tool)}
                                className="h-8 px-3.5 rounded-lg bg-[#199BE2] hover:bg-[#1486C6] disabled:opacity-50 text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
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
                              <div className="rounded-lg bg-red-500/12 border border-red-400/30 px-2.5 py-2 text-[11px] text-red-200 flex items-start gap-2">
                                <AlertCircle size={13} className="shrink-0 mt-0.5 text-red-300" />
                                <span>{runError}</span>
                              </div>
                            )}

                            {runResult && (
                              <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/25 p-2.5 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1.5">
                                    <CheckCircle2 size={13} />
                                    <span>{runResult.summary}</span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => void copyText(`tool:${tool.name}`, resultJson)}
                                      className="h-6 px-2 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[10px] text-white/80 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      {copiedKey === `tool:${tool.name}` ? <Check size={10} /> : <Copy size={10} />}
                                      <span>Copier</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => downloadJsonFile(`${tool.name}.json`, resultJson)}
                                      className="h-6 px-2 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[10px] text-white/80 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Download size={10} />
                                      <span>JSON</span>
                                    </button>
                                  </div>
                                </div>
                                <pre className="max-h-48 overflow-auto text-[10px] font-mono text-white/75 bg-black/35 rounded-md p-2 whitespace-pre-wrap break-all">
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
                  <div className="py-10 text-center text-xs text-white/45">
                    Aucune ressource MCP trouvée.
                  </div>
                ) : (
                  filteredResources.map((item) => {
                    const isOpen = expandedResource === item.uri;
                    const loaded = resourceContent?.uri === item.uri ? resourceContent.text : null;
                    return (
                      <div
                        key={item.uri}
                        className={`rounded-xl border transition-colors ${
                          isOpen
                            ? 'bg-[#0D1624] border-[#199BE2]/40'
                            : 'bg-white/[0.025] border-white/[0.08] hover:border-white/[0.15]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handleReadResource(item)}
                          className="w-full px-3.5 py-3 text-left flex items-start justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="text-xs font-semibold text-white">{item.name}</div>
                            <code className="block text-[10.5px] font-mono text-[#7DD3FC] truncate">
                              {item.uri}
                            </code>
                            <p className="text-[11px] text-white/55">{item.description}</p>
                          </div>
                          <ChevronRight
                            size={14}
                            className={`text-white/40 shrink-0 mt-1 transition-transform ${isOpen ? 'rotate-90 text-[#38BDF8]' : ''}`}
                          />
                        </button>

                        {isOpen && (
                          <div className="px-3.5 pb-3.5 pt-2 border-t border-white/[0.07] space-y-2">
                            {resourceLoading && (
                              <div className="flex items-center gap-2 text-[11px] text-white/60 py-2">
                                <Loader2 size={13} className="animate-spin text-[#38BDF8]" />
                                <span>Lecture de la ressource…</span>
                              </div>
                            )}
                            {resourceError && (
                              <div className="rounded-lg bg-red-500/12 border border-red-400/30 px-2.5 py-2 text-[11px] text-red-200 flex items-start gap-2">
                                <AlertCircle size={13} className="shrink-0 mt-0.5 text-red-300" />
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
                                        `Analyse cette ressource MCP (${item.uri} — ${item.name}) et résume les points clés :\n\n${loaded.slice(0, 6000)}`
                                      );
                                      onClose();
                                    }}
                                    className="h-7 px-2.5 rounded-lg bg-[#199BE2]/20 hover:bg-[#199BE2]/30 border border-[#199BE2]/40 text-[11px] font-semibold text-[#7DD3FC] inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Sparkles size={11} />
                                    <span>Analyser dans Studio AI</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void copyText(`res:${item.uri}`, loaded)}
                                    className="h-7 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-[10.5px] text-white/80 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    {copiedKey === `res:${item.uri}` ? <Check size={11} /> : <Copy size={11} />}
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
                                    className="h-7 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-[10.5px] text-white/80 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Download size={11} />
                                    <span>JSON</span>
                                  </button>
                                </div>
                                <pre className="max-h-56 overflow-auto text-[10px] font-mono text-white/75 bg-black/40 rounded-lg p-2.5 whitespace-pre-wrap break-all">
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
                <div className="py-10 text-center text-xs text-white/45">
                  Aucun prompt guidé trouvé.
                </div>
              ) : (
                filteredPrompts.map((p) => {
                  const isOpen = expandedPrompt === p.name;
                  return (
                    <div
                      key={p.name}
                      className={`rounded-xl border transition-colors ${
                        isOpen
                          ? 'bg-[#0D1624] border-[#199BE2]/40'
                          : 'bg-white/[0.025] border-white/[0.08] hover:border-white/[0.15]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleTogglePrompt(p)}
                        className="w-full px-3.5 py-3 text-left flex items-start justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0 space-y-1">
                          <code className="text-[11.5px] font-mono font-semibold text-[#7DD3FC]">
                            {p.name}
                          </code>
                          <p className="text-[11.5px] text-white/60 leading-relaxed">
                            {p.description}
                          </p>
                        </div>
                        <ChevronRight
                          size={14}
                          className={`text-white/40 shrink-0 mt-1 transition-transform ${isOpen ? 'rotate-90 text-[#38BDF8]' : ''}`}
                        />
                      </button>

                      {isOpen && (
                        <div className="px-3.5 pb-3.5 pt-2 border-t border-white/[0.07] space-y-2.5">
                          {p.arguments.map((arg) => {
                            const val = promptArgs[arg.name] || '';
                            if (arg.name === 'cvId' && availableCvs.length > 0) {
                              return (
                                <label key={arg.name} className="block space-y-1">
                                  <span className="text-[10.5px] text-white/65">
                                    {arg.description}
                                    {arg.required && <span className="text-amber-300"> *</span>}
                                  </span>
                                  <select
                                    value={val}
                                    onChange={(e) =>
                                      setPromptArgs((prev) => ({ ...prev, [arg.name]: e.target.value }))
                                    }
                                    className="w-full h-9 px-2.5 rounded-lg bg-[#05080F] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-[#199BE2]/60"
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
                                  <span className="text-[10.5px] text-white/65">
                                    {arg.description}
                                    {arg.required && <span className="text-amber-300"> *</span>}
                                  </span>
                                  <select
                                    value={val}
                                    onChange={(e) =>
                                      setPromptArgs((prev) => ({ ...prev, [arg.name]: e.target.value }))
                                    }
                                    className="w-full h-9 px-2.5 rounded-lg bg-[#05080F] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-[#199BE2]/60"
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
                                  <span className="text-[10.5px] text-white/65">
                                    {arg.description}
                                    {arg.required && <span className="text-amber-300"> *</span>}
                                  </span>
                                  <textarea
                                    rows={4}
                                    value={val}
                                    onChange={(e) =>
                                      setPromptArgs((prev) => ({ ...prev, [arg.name]: e.target.value }))
                                    }
                                    placeholder="Collez le texte complet de l’offre…"
                                    className="w-full px-2.5 py-2 rounded-lg bg-[#05080F] border border-white/[0.12] text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-[#199BE2]/60"
                                  />
                                </label>
                              );
                            }
                            return (
                              <label key={arg.name} className="block space-y-1">
                                <span className="text-[10.5px] text-white/65">
                                  {arg.description}
                                  {arg.required && <span className="text-amber-300"> *</span>}
                                </span>
                                <input
                                  type="text"
                                  value={val}
                                  onChange={(e) =>
                                    setPromptArgs((prev) => ({ ...prev, [arg.name]: e.target.value }))
                                  }
                                  className="w-full h-9 px-2.5 rounded-lg bg-[#05080F] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-[#199BE2]/60"
                                />
                              </label>
                            );
                          })}

                          {promptError && (
                            <div className="rounded-lg bg-red-500/12 border border-red-400/30 px-2.5 py-2 text-[11px] text-red-200 flex items-start gap-2">
                              <AlertCircle size={13} className="shrink-0 mt-0.5 text-red-300" />
                              <span>{promptError}</span>
                            </div>
                          )}

                          <button
                            type="button"
                            disabled={promptLoading}
                            onClick={() => void handleLaunchPrompt(p)}
                            className="h-8 px-3.5 rounded-lg bg-[#199BE2] hover:bg-[#1486C6] disabled:opacity-50 text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {promptLoading ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Sparkles size={12} />
                            )}
                            <span>Lancer dans Studio AI</span>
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
