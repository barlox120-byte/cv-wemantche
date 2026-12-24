import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  History,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { getEffectiveTemplatePriceCredits } from '../../utils/templatePricing';
import type { McpTokenRecord, PortfolioRevisionRecord } from '../../types/wemantche';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

function formatShortDate(iso?: string | null): string {
  if (!iso) return 'Jamais';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ChatGptMcpSettingsCard() {
  const {
    user,
    hasActiveAiSubscription,
    hasActiveOnlineCvSubscription,
    unlockedTemplateIds,
    templatePrices,
    openDashboardTab,
    getMcpInfo,
    listMcpTokens,
    createMcpToken,
    revokeMcpToken,
    listPortfolioRevisions,
    rollbackPortfolioRevision,
    notify,
  } = useWemantche();

  const isAdmin = user?.role === 'administrateur';
  const minUnitTemplateCredits = CV_TEMPLATES.reduce((min, tpl) => {
    const p = getEffectiveTemplatePriceCredits(tpl.id, templatePrices);
    return p < min ? p : min;
  }, Infinity);
  const displayMinUnitCredits = Number.isFinite(minUnitTemplateCredits)
    ? minUnitTemplateCredits
    : 100;
  const canUseCvMcp =
    isAdmin || hasActiveAiSubscription || unlockedTemplateIds.length > 0;
  const canUsePortfolioMcp = isAdmin || hasActiveOnlineCvSubscription;
  const canUseMcp = canUseCvMcp || canUsePortfolioMcp;

  const actionsRef = useRef({
    getMcpInfo,
    listMcpTokens,
    listPortfolioRevisions,
  });
  actionsRef.current = { getMcpInfo, listMcpTokens, listPortfolioRevisions };

  const [endpointUrl, setEndpointUrl] = useState<string>('');
  const [dbConfigured, setDbConfigured] = useState<boolean>(true);
  const [toolsCount, setToolsCount] = useState<number>(87);
  const [tokens, setTokens] = useState<McpTokenRecord[]>([]);
  const [revisions, setRevisions] = useState<PortfolioRevisionRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [creating, setCreating] = useState<boolean>(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [showAllRevisions, setShowAllRevisions] = useState<boolean>(false);

  const [tokenName, setTokenName] = useState<string>('Mon ChatGPT');
  const [tokenMode, setTokenMode] = useState<'read_write' | 'read'>('read_write');
  const [expiresInDays, setExpiresInDays] = useState<string>('90');
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'url' | 'token' | 'name' | 'desc' | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sessionMissing, setSessionMissing] = useState<boolean>(false);

  const userId = user?.id ?? null;

  const refreshAll = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setLoadError(null);
    setSessionMissing(false);
    try {
      const info = await actionsRef.current.getMcpInfo();
      if (!info) {
        setSessionMissing(true);
        setTokens([]);
        setRevisions([]);
        return;
      }
      setEndpointUrl(info.endpointUrl);
      setDbConfigured(info.dbConfigured);
      setToolsCount(info.toolsCount);
      if (info.dbConfigured) {
        const [tokList, revList] = await Promise.all([
          actionsRef.current.listMcpTokens(),
          actionsRef.current.listPortfolioRevisions(),
        ]);
        setTokens(tokList);
        setRevisions(revList);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Impossible de contacter le serveur API pour la connexion ChatGPT.'
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handleCopy = async (value: string, field: 'url' | 'token' | 'name' | 'desc') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      const labelMap: Record<'url' | 'token' | 'name' | 'desc', string> = {
        url: 'Adresse du serveur MCP copiée.',
        token: 'Clé d’accès ChatGPT copiée. Conservez-la en lieu sûr.',
        name: 'Nom du connecteur copié.',
        desc: 'Description copiée.',
      };
      notify(labelMap[field], 'success');
      window.setTimeout(() => setCopiedField(null), 2200);
    } catch {
      notify('Copie automatique impossible. Sélectionnez et copiez le texte.', 'error');
    }
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = tokenName.trim();
    if (!cleanName) {
      notify('Donnez un nom à cette clé d’accès (ex. : Mon ChatGPT).', 'error');
      return;
    }
    setCreating(true);
    try {
      const days = expiresInDays === 'never' ? null : Number(expiresInDays);
      const res = await createMcpToken({
        name: cleanName,
        mode: tokenMode,
        expiresInDays: days,
      });
      setRevealedToken(res.rawToken);
      if (res.endpointUrl) setEndpointUrl(res.endpointUrl);
      setTokens((prev) => [res.token, ...prev]);
      notify('Clé d’accès ChatGPT créée. Copiez-la maintenant, elle ne sera plus affichée.', 'success');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de créer la clé d’accès.',
        'error'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleRevokeToken = async (token: McpTokenRecord) => {
    setRevokingId(token.id);
    try {
      await revokeMcpToken(token.id);
      setTokens((prev) =>
        prev.map((t) =>
          t.id === token.id ? { ...t, revokedAt: new Date().toISOString() } : t
        )
      );
      notify(`Clé « ${token.name} » révoquée immédiatement.`, 'info');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de révoquer cette clé.',
        'error'
      );
    } finally {
      setRevokingId(null);
    }
  };

  const handleRollback = async (revision: PortfolioRevisionRecord) => {
    setRestoringId(revision.id);
    try {
      const result = await rollbackPortfolioRevision(revision.id);
      if (result?.slugConflict && result.warning) {
        notify(`Contenu restauré. ${result.warning}`, 'info');
      } else {
        notify(`Portfolio « ${revision.portfolioTitle} » restauré avec succès.`, 'success');
      }
      await refreshAll();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Impossible de restaurer cette version.',
        'error'
      );
    } finally {
      setRestoringId(null);
    }
  };

  const nowMs = Date.now();
  const isTokenExpired = (t: McpTokenRecord) => {
    if (!t.expiresAt) return false;
    const exp = new Date(t.expiresAt).getTime();
    return Number.isFinite(exp) && exp <= nowMs;
  };
  const activeTokens = tokens.filter((t) => !t.revokedAt && !isTokenExpired(t));
  const expiredTokens = tokens.filter((t) => !t.revokedAt && isTokenExpired(t));

  return (
    <section
      aria-labelledby="settings-mcp-heading"
      className="lg:col-span-12 bg-white p-5 sm:p-6 rounded-2xl border border-[#E1EAF8] space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E1EAF8]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
            <Link2 size={18} />
          </div>
          <div className="min-w-0">
            <h2
              id="settings-mcp-heading"
              className="text-sm font-bold text-[#050A38]"
            >
              Connexion ChatGPT &amp; IA (MCP temps réel)
            </h2>
            <p className="text-xs text-[#64748B]">
              Pilotez toute votre suite Wemantche depuis ChatGPT, Claude ou Gemini : CV A4, lettres de motivation, candidatures, analyse ATS et CV en ligne.
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs font-semibold text-[#050A38] whitespace-nowrap">
            {toolsCount} outils disponibles
          </div>
          <div className="text-[11px] text-[#64748B] whitespace-nowrap">
            3 compte + 17 suite + 67 portfolio
          </div>
        </div>
      </div>

      {!user ? (
        <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B]">
          Connectez-vous à votre compte Wemantche CV Go pour générer une clé d’accès personnelle ChatGPT.
        </div>
      ) : (
        <div className="space-y-5">
          {!canUseMcp && (
            <div className="p-4 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Lock size={16} className="text-[#C2410C] shrink-0 mt-0.5" />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold text-[#9A3412]">
                    Inclus dès 1 modèle de CV acheté (dès {displayMinUnitCredits} crédit{displayMinUnitCredits > 1 ? 's' : ''}) ou avec un Pass actif
                  </div>
                  <p className="text-[11px] text-[#9A3412]/90">
                    Achetez un modèle de CV (CV A4, lettres, candidatures, ATS) ou activez Portfolio 30j / Pass Sprint 30j / Pass Recherche 90j pour connecter votre assistant IA via MCP.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openDashboardTab('credits')}
                className={`h-9 px-4 bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                Activer une offre
              </button>
            </div>
          )}

          {/* Active MCP Permissions Summary */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#050A38] flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-[#0B56A4]" />
                <span>Autorisations MCP actives sur votre compte</span>
              </h3>
              <span className="text-[11px] font-medium text-[#64748B]">
                Scopes : suite &amp; portfolio
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-lg bg-white border border-[#E1EAF8] space-y-0.5">
                <div className="text-[11px] font-bold text-[#050A38]">
                  Compte &amp; catalogue
                </div>
                <p className="text-[11px] text-[#059669] font-medium">
                  Autorisé (lecture)
                </p>
                <p className="text-[10.5px] text-[#64748B]">
                  Droits, crédits, cibles et modèles disponibles (3 outils)
                </p>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#E1EAF8] space-y-0.5">
                <div className="text-[11px] font-bold text-[#050A38]">
                  CV A4, Lettres, Candidatures &amp; ATS
                </div>
                <p
                  className={`text-[11px] font-medium ${
                    canUseCvMcp ? 'text-[#059669]' : 'text-[#9A3412]'
                  }`}
                >
                  {canUseCvMcp ? 'Autorisé' : 'Modèle CV ou Pass requis'}
                </p>
                <p className="text-[10.5px] text-[#64748B]">
                  CV PDF, lettres, suivi candidatures et score ATS (17 outils)
                </p>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#E1EAF8] space-y-0.5">
                <div className="text-[11px] font-bold text-[#050A38]">
                  CV en ligne &amp; Portfolios
                </div>
                <p
                  className={`text-[11px] font-medium ${
                    canUsePortfolioMcp ? 'text-[#059669]' : 'text-[#9A3412]'
                  }`}
                >
                  {canUsePortfolioMcp ? 'Autorisé' : 'Portfolio 30j ou Pass 90j requis'}
                </p>
                <p className="text-[10.5px] text-[#64748B]">
                  Thèmes, sections, médias, SEO, stats et messages (67 outils)
                </p>
              </div>
            </div>
          </div>

          {/* Fast OAuth Connect Bar */}
          <div className="p-4 rounded-xl bg-[#E7F0FF]/70 border border-[#0B56A4]/20 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-[#050A38]">
                  Connexion rapide à ChatGPT (OAuth automatique)
                </div>
                <p className="text-[11px] text-[#475569]">
                  ChatGPT n’autorise pas encore le pré-remplissage automatique depuis un site externe (seules les apps publiées dans l’annuaire OpenAI ont une installation en 1 clic). Cliquez ci-dessous pour copier l’adresse et ouvrir ChatGPT directement.
                </p>
              </div>
              <a
                href="https://chatgpt.com/apps"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void handleCopy(endpointUrl || `${window.location.origin}/mcp`, 'url')}
                className={`h-10 px-4 bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <ExternalLink size={14} />
                <span>Connecter à ChatGPT</span>
              </a>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopy('Wemantche CV', 'name')}
                className={`h-9 px-3 bg-white hover:bg-[#F8FAFC] border border-[#E1EAF8] rounded-lg text-left flex items-center justify-between gap-2 text-xs text-[#050A38] cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <span className="truncate">
                  <span className="font-semibold text-[#64748B]">Nom : </span>
                  Wemantche CV
                </span>
                {copiedField === 'name' ? (
                  <Check size={13} className="text-[#0B56A4] shrink-0" />
                ) : (
                  <Copy size={13} className="text-[#64748B] shrink-0" />
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    `Suite Wemantche CV : créer/modifier tout CV A4, lettre, candidature, ATS et portfolio uniquement sur ${window.location.host} via ce MCP (jamais dans le chat, Canvas, Python ou fichier local).`,
                    'desc'
                  )
                }
                className={`h-9 px-3 bg-white hover:bg-[#F8FAFC] border border-[#E1EAF8] rounded-lg text-left flex items-center justify-between gap-2 text-xs text-[#050A38] cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <span className="truncate">
                  <span className="font-semibold text-[#64748B]">Description : </span>
                  Créer/modifier uniquement sur Wemantche…
                </span>
                {copiedField === 'desc' ? (
                  <Check size={13} className="text-[#0B56A4] shrink-0" />
                ) : (
                  <Copy size={13} className="text-[#64748B] shrink-0" />
                )}
              </button>
            </div>
          </div>

          {/* Endpoint URL */}
          <div className="space-y-1.5">
            <label
              htmlFor="mcp-endpoint-url"
              className="block text-xs font-semibold text-[#050A38]"
            >
              Adresse du serveur MCP (copiée automatiquement au clic)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="mcp-endpoint-url"
                type="text"
                readOnly
                value={endpointUrl || `${window.location.origin}/mcp`}
                className={`flex-1 min-w-0 h-10 px-3 text-xs font-mono bg-[#F8FAFC] border border-[#E1EAF8] rounded-lg text-[#050A38] ${FOCUS_RING}`}
              />
              <button
                type="button"
                onClick={() => void handleCopy(endpointUrl || `${window.location.origin}/mcp`, 'url')}
                className={`h-10 px-4 bg-[#E7F0FF] hover:bg-[#E1EAF8] border border-[#E1EAF8] text-[#0B56A4] text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                {copiedField === 'url' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedField === 'url' ? 'Copié' : 'Copier l’adresse'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#64748B]">
              Découverte OAuth 2.1 + PKCE active automatiquement — aucun ID client ni secret requis.
            </p>
          </div>

          {sessionMissing && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900"
            >
              Reconnectez-vous à votre compte pour activer la création et la gestion des clés d’accès ChatGPT.
            </div>
          )}

          {!sessionMissing && !dbConfigured && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900"
            >
              Le service de clés d’accès MCP est temporairement indisponible. Réessayez plus tard.
            </div>
          )}

          {loadError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {loadError}
            </div>
          )}

          {/* One-time revealed raw token */}
          {revealedToken && (
            <div
              role="status"
              className="p-4 rounded-xl bg-[#E7F0FF] border border-[#0B56A4]/30 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-[#050A38] flex items-center gap-1.5">
                    <ShieldCheck size={15} className="text-[#0B56A4]" />
                    <span>Votre nouvelle clé d’accès (affichée une seule fois)</span>
                  </div>
                  <p className="text-[11px] text-[#475569]">
                    Copiez-la maintenant et collez-la comme jeton Bearer dans ChatGPT. Par sécurité, nous ne stockons jamais cette clé en clair.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRevealedToken(null)}
                  className="text-[11px] font-semibold text-[#475569] hover:text-[#050A38] cursor-pointer whitespace-nowrap"
                >
                  Fermer
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  aria-label="Nouvelle clé d’accès ChatGPT"
                  value={revealedToken}
                  className="flex-1 min-w-0 h-10 px-3 text-xs font-mono bg-white border border-[#0B56A4]/30 rounded-lg text-[#050A38]"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy(revealedToken, 'token')}
                  className={`h-10 px-4 bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  {copiedField === 'token' ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedField === 'token' ? 'Clé copiée' : 'Copier la clé'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Create new token form */}
          <form
            onSubmit={handleCreateToken}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] items-end"
          >
            <div className="md:col-span-5 space-y-1">
              <label
                htmlFor="mcp-token-name"
                className="block text-xs font-semibold text-[#050A38]"
              >
                Nom de la clé
              </label>
              <input
                id="mcp-token-name"
                type="text"
                maxLength={80}
                value={tokenName}
                onChange={(e) => setTokenName(e.target.value)}
                placeholder="Ex. : ChatGPT Bureau"
                className={`w-full h-10 px-3 text-sm bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
              />
            </div>

            <div className="md:col-span-3 space-y-1">
              <label
                htmlFor="mcp-token-mode"
                className="block text-xs font-semibold text-[#050A38]"
              >
                Autorisations
              </label>
              <select
                id="mcp-token-mode"
                value={tokenMode}
                onChange={(e) => setTokenMode(e.target.value as 'read_write' | 'read')}
                className={`w-full h-10 px-3 text-xs font-medium bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
              >
                <option value="read_write">Lecture &amp; modification (suite complète)</option>
                <option value="read">Lecture seule (consultation &amp; ATS)</option>
              </select>
            </div>

            <div className="md:col-span-2 space-y-1">
              <label
                htmlFor="mcp-token-expiry"
                className="block text-xs font-semibold text-[#050A38]"
              >
                Expiration
              </label>
              <select
                id="mcp-token-expiry"
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
                className={`w-full h-10 px-3 text-xs font-medium bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
              >
                <option value="30">30 jours</option>
                <option value="90">90 jours</option>
                <option value="365">1 an</option>
                <option value="never">Sans limite</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={creating || !dbConfigured || sessionMissing || !canUseMcp}
                className={`w-full h-10 px-4 bg-[#0B56A4] hover:bg-[#082A73] disabled:opacity-50 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                <span>Générer</span>
              </button>
            </div>
          </form>

          {/* Active Keys List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#050A38] flex items-center gap-1.5">
                <KeyRound size={14} className="text-[#0B56A4]" />
                <span>Clés actives ({activeTokens.length})</span>
              </h3>
              {loading && (
                <span className="text-[11px] text-[#64748B] inline-flex items-center gap-1">
                  <Loader2 size={12} className="animate-spin" />
                  Actualisation…
                </span>
              )}
            </div>

            {activeTokens.length === 0 ? (
              <p className="text-xs text-[#64748B] py-3 px-3.5 rounded-lg border border-dashed border-[#E1EAF8] bg-[#FAFBFD]">
                Aucune clé active pour le moment. Générez une clé ci-dessus pour connecter ChatGPT à vos CV A4, lettres, candidatures et portfolios.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg overflow-hidden">
                {activeTokens.map((tok) => {
                  const canWrite =
                    tok.scopes.includes('suite:write') ||
                    tok.scopes.includes('portfolio:write');
                  return (
                    <li
                      key={tok.id}
                      className="px-3.5 py-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#050A38]">{tok.name}</span>
                          <span className="font-mono text-[11px] text-[#64748B]">
                            {tok.tokenPrefix}…
                          </span>
                          <span className="text-[11px] font-medium text-[#0B56A4]">
                            {canWrite ? 'Lecture & modification' : 'Lecture seule'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B]">
                          Dernière utilisation : {formatShortDate(tok.lastUsedAt)}
                          {tok.expiresAt ? ` · Expire le ${formatShortDate(tok.expiresAt)}` : ' · Sans expiration'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={revokingId === tok.id}
                        onClick={() => void handleRevokeToken(tok)}
                        aria-label={`Révoquer la clé ${tok.name}`}
                        className={`h-8 px-3 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 disabled:opacity-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
                      >
                        {revokingId === tok.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Trash2 size={13} />
                        )}
                        <span>Révoquer</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {expiredTokens.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-[11px] font-semibold text-amber-800">
                  Clés expirées ({expiredTokens.length}) — à révoquer ou remplacer
                </p>
                <ul className="divide-y divide-amber-100 border border-amber-200 rounded-lg overflow-hidden bg-amber-50/40">
                  {expiredTokens.map((tok) => (
                    <li
                      key={tok.id}
                      className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#050A38] line-through opacity-75">
                            {tok.name}
                          </span>
                          <span className="font-mono text-[11px] text-[#64748B]">
                            {tok.tokenPrefix}…
                          </span>
                          <span className="text-[11px] font-medium text-amber-800">Expirée</span>
                        </div>
                        <p className="text-[11px] text-[#64748B]">
                          Expirée le {formatShortDate(tok.expiresAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={revokingId === tok.id}
                        onClick={() => void handleRevokeToken(tok)}
                        aria-label={`Supprimer la clé expirée ${tok.name}`}
                        className={`h-8 px-3 text-xs font-semibold text-amber-900 border border-amber-300 hover:bg-amber-100 disabled:opacity-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
                      >
                        {revokingId === tok.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Trash2 size={13} />
                        )}
                        <span>Retirer</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Recent Revisions & 1-click Rollback */}
          <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
            <h3 className="text-xs font-bold text-[#050A38] flex items-center gap-1.5">
              <History size={14} className="text-[#0B56A4]" />
              <span>Dernières modifications enregistrées ({revisions.length})</span>
            </h3>
            {revisions.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                Chaque changement effectué depuis ChatGPT est sauvegardé ici pour vous permettre de revenir à une version précédente directement.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg overflow-hidden">
                {(showAllRevisions ? revisions : revisions.slice(0, 6)).map((rev) => (
                  <li
                    key={rev.id}
                    className="px-3.5 py-2.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-medium text-[#050A38] truncate">
                        {rev.summary}
                      </div>
                      <p className="text-[11px] text-[#64748B]">
                        {rev.portfolioTitle} ({rev.portfolioSlug}) · {formatShortDate(rev.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={restoringId === rev.id}
                      onClick={() => void handleRollback(rev)}
                      aria-label={`Restaurer la version avant ${rev.summary}`}
                      className={`h-8 px-3 text-xs font-semibold text-[#050A38] bg-[#F8FAFC] hover:bg-[#E7F0FF] border border-[#E1EAF8] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
                    >
                      {restoringId === rev.id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <RotateCcw size={13} />
                      )}
                      <span>Restaurer</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {revisions.length > 6 && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowAllRevisions((prev) => !prev)}
                  className={`text-xs font-semibold text-[#0B56A4] hover:text-[#082A73] cursor-pointer ${FOCUS_RING} rounded`}
                >
                  {showAllRevisions
                    ? 'Afficher moins'
                    : `Voir tout l’historique (${revisions.length})`}
                </button>
              </div>
            )}
          </div>

          {/* 3-step guide */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <h3 className="text-xs font-bold text-[#050A38]">
              Comment connecter ChatGPT en 3 étapes
            </h3>
            <ol className="text-xs text-[#475569] space-y-1.5 list-decimal list-inside">
              <li>
                Cliquez sur <strong>Connecter à ChatGPT</strong> ci-dessus (l’adresse MCP est copiée automatiquement) puis ajoutez un serveur MCP personnalisé.
              </li>
              <li>
                Collez l’adresse, sélectionnez <strong>OAuth</strong> (laissez ID client / Secret vides), puis connectez-vous à votre compte Wemantche dans la fenêtre de confirmation.
              </li>
              <li>
                Pour vos <strong>CV A4, lettres, candidatures et analyses ATS</strong>, ChatGPT agit directement. Pour un <strong>CV en ligne</strong>, il vous demande d’abord de sélectionner le CV source (<strong>1 CV = 1 CV en ligne</strong>) ou le portfolio existant à modifier.
              </li>
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
