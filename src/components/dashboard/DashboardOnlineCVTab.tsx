import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Link2,
  Loader2,
  Lock,
  Mail,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { OnlineCVRecord } from '../../types/wemantche';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40 focus-visible:ring-offset-1';

function sanitizeSlugPreview(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function DashboardOnlineCVTab() {
  const {
    cvList,
    activeCv,
    listOnlineCvs,
    saveOnlineCv,
    deleteOnlineCv,
    notify,
  } = useWemantche();

  const [onlineCvs, setOnlineCvs] = useState<OnlineCVRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const [selectedCvId, setSelectedCvId] = useState<string>(activeCv?.id || cvList[0]?.id || '');
  const [slugInput, setSlugInput] = useState<string>('');
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [showContact, setShowContact] = useState<boolean>(true);
  const [allowPdfDownload, setAllowPdfDownload] = useState<boolean>(true);

  const selectedCv = useMemo(
    () => cvList.find((c) => c.id === selectedCvId) || cvList[0] || null,
    [cvList, selectedCvId]
  );

  const existingForSelected = useMemo(
    () => onlineCvs.find((item) => item.cvId === selectedCv?.id) || null,
    [onlineCvs, selectedCv]
  );

  const listOnlineCvsRef = React.useRef(listOnlineCvs);
  listOnlineCvsRef.current = listOnlineCvs;

  const fetchList = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const items = await listOnlineCvsRef.current();
      setOnlineCvs(items);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Impossible de charger vos CV en ligne.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (!selectedCv) return;
    const match = onlineCvs.find((item) => item.cvId === selectedCv.id);
    if (match) {
      setSlugInput(match.slug);
      setIsPublic(match.isPublic);
      setShowContact(match.showContact);
      setAllowPdfDownload(match.allowPdfDownload);
    } else if (!slugInput) {
      const base =
        selectedCv.personal.fullName || selectedCv.docTitle || 'mon-cv';
      setSlugInput(sanitizeSlugPreview(base));
      setIsPublic(true);
      setShowContact(true);
      setAllowPdfDownload(true);
    }
    // Only prefill when switching CV or after initial load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCvId, onlineCvs.length]);

  const cleanSlug = sanitizeSlugPreview(slugInput);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const liveUrl = cleanSlug ? `${origin}/?cv=${encodeURIComponent(cleanSlug)}` : `${origin}/?cv=mon-cv`;

  const totalViews = useMemo(
    () => onlineCvs.reduce((sum, item) => sum + (item.viewsCount || 0), 0),
    [onlineCvs]
  );
  const activeCount = useMemo(
    () => onlineCvs.filter((item) => item.isPublic).length,
    [onlineCvs]
  );

  const handleSelectCv = (id: string) => {
    setSelectedCvId(id);
    const match = onlineCvs.find((item) => item.cvId === id);
    if (match) {
      setSlugInput(match.slug);
      setIsPublic(match.isPublic);
      setShowContact(match.showContact);
      setAllowPdfDownload(match.allowPdfDownload);
    } else {
      const doc = cvList.find((c) => c.id === id);
      const base = doc?.personal.fullName || doc?.docTitle || 'mon-cv';
      setSlugInput(sanitizeSlugPreview(base));
      setIsPublic(true);
      setShowContact(true);
      setAllowPdfDownload(true);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCv) {
      notify('Créez d’abord un CV dans le Studio avant de le publier.', 'error');
      return;
    }
    if (cleanSlug.length < 3) {
      notify('Le lien personnalisé doit contenir au moins 3 caractères.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveOnlineCv({
        cv: selectedCv,
        slug: cleanSlug,
        isPublic,
        showContact,
        allowPdfDownload,
      });
      setOnlineCvs((prev) => {
        const idx = prev.findIndex((item) => item.cvId === saved.cvId || item.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      setSlugInput(saved.slug);
      notify(
        saved.isPublic
          ? 'Votre CV en ligne est publié et prêt à être partagé.'
          : 'Paramètres mis à jour (CV passé en privé).',
        'success'
      );
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : 'Erreur lors de la publication du CV en ligne.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (slug: string) => {
    const url = `${origin}/?cv=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      notify('Lien du CV en ligne copié.', 'success');
      window.setTimeout(() => setCopiedSlug((cur) => (cur === slug ? null : cur)), 2000);
    } catch {
      notify('Impossible de copier automatiquement le lien.', 'error');
    }
  };

  const handleDelete = async (record: OnlineCVRecord) => {
    setDeletingId(record.id);
    try {
      await deleteOnlineCv(record.id);
      setOnlineCvs((prev) => prev.filter((item) => item.id !== record.id));
      notify('CV en ligne retiré.', 'info');
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : 'Impossible de supprimer ce CV en ligne.',
        'error'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact metrics row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#DCE7F0] p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-[#5B7083]">Liens publiés</div>
            <div className="text-2xl font-bold text-[#0B1F33] font-mono tabular-nums">
              {onlineCvs.length}
            </div>
            <div className="text-[11px] text-[#64748B]">
              {activeCount} actif{activeCount > 1 ? 's' : ''} en accès public
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
            <Globe size={18} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE7F0] p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-[#5B7083]">Vues totales</div>
            <div className="text-2xl font-bold text-[#0057B8] font-mono tabular-nums">
              {totalViews}
            </div>
            <div className="text-[11px] text-[#64748B]">
              Consultations enregistrées sur vos liens
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
            <Eye size={18} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE7F0] p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-[#5B7083]">CV disponibles</div>
            <div className="text-2xl font-bold text-[#0B1F33] font-mono tabular-nums">
              {cvList.length}
            </div>
            <div className="text-[11px] text-[#64748B]">
              Publiez une version figée et partageable
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
            <Link2 size={18} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Publish / Edit Form */}
        <form
          onSubmit={handlePublish}
          className="lg:col-span-5 bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-4"
        >
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[#0B1F33] flex items-center gap-2">
              <Globe size={16} className="text-[#0057B8] shrink-0" />
              <span>
                {existingForSelected ? 'Mettre à jour le CV en ligne' : 'Publier un CV en ligne'}
              </span>
            </h2>
            <p className="text-xs text-[#5B7083] leading-relaxed">
              Créez une adresse unique consultable par les recruteurs sans connexion.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="online-cv-select" className="block text-xs font-semibold text-[#0B1F33]">
              Document CV à publier
            </label>
            <select
              id="online-cv-select"
              value={selectedCv?.id || ''}
              onChange={(e) => handleSelectCv(e.target.value)}
              className={`w-full h-10 px-3 rounded-lg border border-[#DCE7F0] bg-[#F8FAFC] text-sm text-[#0B1F33] ${FOCUS_RING}`}
            >
              {cvList.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.docTitle || doc.personal.fullName || 'CV sans titre'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="online-cv-slug" className="block text-xs font-semibold text-[#0B1F33]">
              Lien personnalisé (slug)
            </label>
            <input
              id="online-cv-slug"
              type="text"
              value={slugInput}
              onChange={(e) => setSlugInput(e.target.value)}
              placeholder="ex: jean-dupont-finance"
              maxLength={60}
              className={`w-full h-10 px-3 rounded-lg border border-[#DCE7F0] bg-white text-sm text-[#0B1F33] font-mono ${FOCUS_RING}`}
            />
            <div className="px-3 py-2 rounded-lg bg-[#F4F8FC] border border-[#DCE7F0] text-[11px] font-mono text-[#0057B8] break-all">
              {liveUrl}
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-3 p-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="mt-0.5 accent-[#0057B8]"
              />
              <div className="text-xs leading-snug">
                <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
                  {isPublic ? <Globe size={13} className="text-emerald-600" /> : <Lock size={13} className="text-[#64748B]" />}
                  <span>CV accessible publiquement</span>
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  Décochez pour masquer temporairement le lien sans le supprimer.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={showContact}
                onChange={(e) => setShowContact(e.target.checked)}
                className="mt-0.5 accent-[#0057B8]"
              />
              <div className="text-xs leading-snug">
                <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
                  <Mail size={13} className="text-[#0057B8]" />
                  <span>Afficher e-mail et téléphone</span>
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  Masque vos coordonnées directes sur la version publique si décoché.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={allowPdfDownload}
                onChange={(e) => setAllowPdfDownload(e.target.checked)}
                className="mt-0.5 accent-[#0057B8]"
              />
              <div className="text-xs leading-snug">
                <div className="font-semibold text-[#0B1F33] flex items-center gap-1.5">
                  <Download size={13} className="text-[#0057B8]" />
                  <span>Autoriser le téléchargement PDF</span>
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  Affiche un bouton d’export PDF pour les recruteurs.
                </div>
              </div>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving || !selectedCv || cleanSlug.length < 3}
            className={`w-full h-10 rounded-lg bg-[#0057B8] hover:bg-[#063B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            {saving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Globe size={14} />
            )}
            <span>
              {existingForSelected
                ? 'Mettre à jour la version en ligne'
                : 'Publier ce CV en ligne'}
            </span>
          </button>
        </form>

        {/* Published CVs List */}
        <section className="lg:col-span-7 bg-white p-5 rounded-xl border border-[#DCE7F0] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-[#0B1F33]">Mes CV publiés</h2>
              <p className="text-xs text-[#5B7083]">
                Chaque mise à jour publie instantanément l’état actuel de votre CV.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchList()}
              disabled={loading}
              className={`h-8 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F8FAFC] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center">
              <Loader2 size={22} className="text-[#0057B8] animate-spin" />
            </div>
          ) : loadError ? (
            <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-2.5">
              <div className="text-sm font-semibold text-amber-900">
                Impossible de charger vos CV en ligne
              </div>
              <p className="text-xs text-amber-800 max-w-md mx-auto leading-relaxed">
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => void fetchList()}
                className={`h-8 px-3 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <RefreshCw size={13} />
                <span>Réessayer</span>
              </button>
            </div>
          ) : onlineCvs.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-2">
              <div className="w-10 h-10 rounded-lg bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center mx-auto">
                <Globe size={18} />
              </div>
              <div className="text-sm font-semibold text-[#0B1F33]">
                Aucun CV publié pour le moment
              </div>
              <p className="text-xs text-[#5B7083] max-w-sm mx-auto">
                Choisissez un CV à gauche, personnalisez votre lien et cliquez sur « Publier ce CV en ligne ».
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
              {onlineCvs.map((item) => {
                const isCopied = copiedSlug === item.slug;
                const isDeleting = deletingId === item.id;
                const itemUrl = `/?cv=${encodeURIComponent(item.slug)}`;
                return (
                  <li key={item.id} className="p-4 bg-white hover:bg-[#F8FAFC] transition-colors space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-[#0B1F33] truncate">
                            {item.title}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                              item.isPublic
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {item.isPublic ? <Eye size={11} /> : <EyeOff size={11} />}
                            {item.isPublic ? 'Public' : 'Privé'}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-[#0057B8] break-all">
                          {origin}{itemUrl}
                        </div>
                        <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#0B1F33] font-semibold">
                            <Eye size={12} className="text-[#0057B8]" />
                            {item.viewsCount} vue{item.viewsCount > 1 ? 's' : ''}
                          </span>
                          <span>
                            {item.showContact ? 'Contact visible' : 'Contact masqué'}
                          </span>
                          <span>
                            {item.allowPdfDownload ? 'PDF autorisé' : 'PDF désactivé'}
                          </span>
                          <span>
                            Mis à jour le {new Date(item.updatedAt).toLocaleDateString('fr-FR')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy(item.slug)}
                        className={`h-8 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#EAF2F8] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        {isCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                        <span>{isCopied ? 'Copié' : 'Copier le lien'}</span>
                      </button>

                      <a
                        href={itemUrl}
                        className={`h-8 px-3 rounded-lg bg-[#EAF2F8] hover:bg-[#DCE7F0] text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${FOCUS_RING}`}
                      >
                        <ExternalLink size={13} />
                        <span>Voir</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleSelectCv(item.cvId)}
                        className={`h-8 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F1F5F9] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        <Pencil size={13} />
                        <span>Modifier</span>
                      </button>

                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleDelete(item)}
                        className={`h-8 px-3 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors sm:ml-auto disabled:opacity-60 ${FOCUS_RING}`}
                      >
                        {isDeleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                        <span>Retirer</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
