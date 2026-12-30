import React, { useEffect, useRef, useState } from 'react';
import { Download, Eye, EyeOff, KeyRound, Loader2, LogOut, Save, Shield, Trash2, Upload, User } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import {
  clearUserGroqApiKey,
  getUserGeminiApiKeys,
  getUserGroqApiKey,
  setUserGeminiApiKeys,
  setUserGroqApiKey,
} from '../../utils/api';
import { ChatGptMcpSettingsCard } from './ChatGptMcpSettingsCard';
import { TalentDirectorySettingsCard } from './TalentDirectorySettingsCard';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

export function DashboardSettingsTab() {
  const {
    user,
    updateUserProfile,
    logoutUser,
    cvList,
    coverLetters,
    applications,
    transactions,
    cvDownloadQuotas,
    importWorkspaceBackup,
    clearAllData,
    notify,
  } = useWemantche();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [groqKeyInput, setGroqKeyInput] = useState(() => getUserGroqApiKey());
  const [hasSavedGroqKey, setHasSavedGroqKey] = useState(() => Boolean(getUserGroqApiKey()));
  const [showGroqKey, setShowGroqKey] = useState(false);

  const [geminiKeysInputs, setGeminiKeysInputs] = useState<string[]>(() => {
    const saved = getUserGeminiApiKeys();
    return [saved[0] || '', saved[1] || '', saved[2] || ''];
  });
  const [showGeminiKey, setShowGeminiKey] = useState<boolean[]>([false, false, false]);
  const [hasSavedGeminiKeys, setHasSavedGeminiKeys] = useState(() => getUserGeminiApiKeys().length > 0);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFullName(user?.fullName || '');
    setEmail(user?.email || '');
  }, [user?.fullName, user?.email]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    if (!cleanName || !cleanEmail) {
      notify('Renseignez votre nom et votre adresse e-mail.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      notify('Veuillez saisir une adresse e-mail valide.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfile(cleanName, cleanEmail);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveGroqKey = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = groqKeyInput.trim();
    if (!trimmed) {
      clearUserGroqApiKey();
      setHasSavedGroqKey(false);
      notify('Clé API Groq retirée de ce navigateur.', 'info');
      return;
    }
    if (trimmed.length < 16) {
      notify('Cette clé API Groq semble trop courte. Vérifiez votre copier-coller.', 'error');
      return;
    }
    setUserGroqApiKey(trimmed);
    setHasSavedGroqKey(true);
    notify('Clé API Groq enregistrée localement dans votre navigateur.', 'success');
  };

  const handleClearGroqKey = () => {
    clearUserGroqApiKey();
    setGroqKeyInput('');
    setHasSavedGroqKey(false);
    notify('Clé API Groq supprimée de ce navigateur.', 'info');
  };

  const handleSaveGeminiKeys = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = geminiKeysInputs.map((k) => k.trim()).filter(Boolean);
    setUserGeminiApiKeys(clean);
    setHasSavedGeminiKeys(clean.length > 0);
    if (clean.length > 0) {
      notify(`${clean.length} clé(s) API Gemini enregistrée(s) avec rotation automatique.`, 'success');
    } else {
      notify('Toutes les clés Gemini personnelles ont été supprimées.', 'info');
    }
  };

  const handleClearGeminiKeys = () => {
    setUserGeminiApiKeys([]);
    setGeminiKeysInputs(['', '', '']);
    setHasSavedGeminiKeys(false);
    notify('Clés Gemini personnelles supprimées de ce navigateur.', 'info');
  };

  const handleExportWorkspaceBackup = () => {
    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      accountInfo: user ? { fullName: user.fullName, email: user.email } : null,
      cvList,
      coverLetters,
      applications,
      transactions,
      cvDownloadQuotas,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wemantche-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Sauvegarde complète du tableau de bord téléchargée.', 'success');
  };

  const handleImportBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || importingBackup) return;
    setImportingBackup(true);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const res = await importWorkspaceBackup(parsed);
      if (!res.ok) {
        notify(res.error || 'Impossible de restaurer cette sauvegarde.', 'error');
      }
    } catch {
      notify('Fichier JSON illisible ou corrompu.', 'error');
    } finally {
      setImportingBackup(false);
    }
  };

  const workspaceStats = [
    { label: 'CV A4', value: cvList.length },
    { label: 'Lettres', value: coverLetters.length },
    { label: 'Candidatures', value: applications.length },
    { label: 'Opérations', value: transactions.length },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Account Profile */}
      <section
        aria-labelledby="settings-profile-heading"
        className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-2xl border border-[#E1EAF8] space-y-5"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-[#E1EAF8]">
          <div className="w-10 h-10 rounded-lg bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
            {user?.role === 'administrateur' ? <Shield size={18} /> : <User size={18} />}
          </div>
          <div className="min-w-0">
            <h2
              id="settings-profile-heading"
              className="text-sm font-bold text-[#050A38]"
            >
              Profil &amp; Session
            </h2>
            <p className="text-xs text-[#64748B]">
              Gérez les informations de votre compte Wemantche CV Go.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="dash-profile-name"
                className="block text-xs font-semibold text-[#050A38]"
              >
                Nom complet
              </label>
              <input
                id="dash-profile-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={`w-full h-10 px-3 text-sm bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="dash-profile-email"
                className="block text-xs font-semibold text-[#050A38]"
              >
                Adresse e-mail
              </label>
              <input
                id="dash-profile-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full h-10 px-3 text-sm bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F1F5F9]">
            <button
              type="submit"
              disabled={savingProfile}
              className={`h-9 px-4 bg-[#0B56A4] hover:bg-[#082A73] disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              {savingProfile ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{savingProfile ? 'Enregistrement…' : 'Enregistrer les modifications'}</span>
            </button>

            <button
              type="button"
              onClick={logoutUser}
              className={`h-9 px-3.5 text-xs font-semibold text-[#475569] hover:text-[#050A38] bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <LogOut size={14} />
              <span>Se déconnecter</span>
            </button>
          </div>
        </form>
      </section>

      {/* Workspace Backup & Reset */}
      <section
        aria-labelledby="settings-backup-heading"
        className="lg:col-span-5 bg-white p-5 sm:p-6 rounded-2xl border border-[#E1EAF8] space-y-5"
      >
        <div className="space-y-3">
          <div className="space-y-0.5">
            <h2
              id="settings-backup-heading"
              className="text-sm font-bold text-[#050A38]"
            >
              Sauvegarde &amp; Export
            </h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Téléchargez une copie JSON de vos documents enregistrés sur cet appareil (ne supprime rien sur votre compte en ligne).
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-2.5">
            {workspaceStats.map((stat) => (
              <div
                key={stat.label}
                className="px-3 py-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2"
              >
                <dt className="text-xs text-[#64748B]">{stat.label}</dt>
                <dd className="text-sm font-semibold text-[#050A38] font-mono tabular-nums">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleExportWorkspaceBackup}
              className={`w-full h-10 px-4 bg-[#E7F0FF] hover:bg-[#E1EAF8] border border-[#E1EAF8] text-xs font-semibold text-[#0B56A4] rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Download size={14} />
              <span>Exporter une sauvegarde JSON</span>
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportBackupFile(e)}
              className="hidden"
              aria-label="Importer un fichier de sauvegarde JSON"
            />
            <button
              type="button"
              disabled={importingBackup}
              onClick={() => backupInputRef.current?.click()}
              className={`w-full h-10 px-4 bg-white hover:bg-[#F4F8FF] border border-[#E1EAF8] text-xs font-semibold text-[#050A38] rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
            >
              {importingBackup ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} className="text-[#0B56A4]" />}
              <span>{importingBackup ? 'Restauration…' : 'Restaurer une sauvegarde JSON'}</span>
            </button>
            <p className="text-[11px] text-[#64748B] leading-relaxed">
              L’export contient vos documents (CV, lettres, candidatures), vos compteurs PDF et votre nom/e-mail : gardez ce fichier en lieu sûr.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E1EAF8] space-y-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-[#050A38]">
              Cache du navigateur
            </div>
            <p className="text-[11px] text-[#64748B]">
              Vide le cache local, les compteurs locaux et la clé Groq sans vous déconnecter ni supprimer votre compte serveur.
            </p>
          </div>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className={`h-9 px-3.5 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Trash2 size={14} />
              <span>Effacer le cache local</span>
            </button>
          ) : (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 space-y-2.5"
            >
              <p className="text-xs font-medium text-red-800">
                Vider le cache local (et la clé Groq locale) ? Votre session restera ouverte.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    clearAllData();
                    setConfirmClear(false);
                  }}
                  className={`h-9 px-3.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  Confirmer la suppression
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className={`h-9 px-3.5 bg-white hover:bg-[#F8FAFC] border border-[#E1EAF8] text-[#050A38] text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  Annuler
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Opt-In Recruiter Talent Directory */}
      <TalentDirectorySettingsCard />

      {/* Personal Groq API Key (BYOK) */}
      <section
        aria-labelledby="settings-groq-heading"
        className="lg:col-span-12 bg-white p-5 sm:p-6 rounded-2xl border border-[#E1EAF8] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E1EAF8]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center shrink-0">
              <KeyRound size={18} />
            </div>
            <div className="min-w-0">
              <h2
                id="settings-groq-heading"
                className="text-sm font-bold text-[#050A38]"
              >
                Clé API Groq personnelle (avancé, facultatif)
              </h2>
              <p className="text-xs text-[#64748B]">
                Les outils IA fonctionnent déjà avec un Pass actif sans clé personnelle. Ajoutez une clé uniquement si vous souhaitez utiliser votre propre quota Groq.
              </p>
            </div>
          </div>
          <a
            href="https://console.groq.com/keys"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#0B56A4] hover:underline whitespace-nowrap shrink-0"
          >
            Obtenir une clé sur console.groq.com
          </a>
        </div>

        <form onSubmit={handleSaveGroqKey} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 min-w-0">
              <input
                type={showGroqKey ? 'text' : 'password'}
                value={groqKeyInput}
                onChange={(e) => setGroqKeyInput(e.target.value)}
                placeholder="gsk_…"
                autoComplete="off"
                spellCheck={false}
                aria-label="Votre clé API Groq"
                className={`w-full h-10 pl-3 pr-10 text-sm font-mono bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
              />
              <button
                type="button"
                onClick={() => setShowGroqKey((v) => !v)}
                aria-label={showGroqKey ? 'Masquer la clé' : 'Afficher la clé'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#050A38] cursor-pointer"
              >
                {showGroqKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className={`h-10 px-4 bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Save size={14} />
                <span>Enregistrer</span>
              </button>
              {hasSavedGroqKey && (
                <button
                  type="button"
                  onClick={handleClearGroqKey}
                  className={`h-10 px-3.5 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  <Trash2 size={14} />
                  <span>Effacer</span>
                </button>
              )}
            </div>
          </div>

          <p className="text-[11px] text-[#64748B]">
            {hasSavedGroqKey
              ? 'Clé active dans ce navigateur uniquement (non stockée sur nos serveurs). Évitez les appareils partagés et cliquez sur « Effacer » après usage.'
              : 'Aucune clé personnelle enregistrée : ce n’est pas nécessaire si vous disposez d’un Pass actif. Toute clé saisie reste stockée dans votre navigateur et est supprimée par « Effacer le cache local ».'}
          </p>
        </form>
      </section>

      {/* Personal Gemini API Keys (Up to 3 keys with rotation / Flash Lite) */}
      <section
        aria-labelledby="settings-gemini-heading"
        className="lg:col-span-12 bg-white p-5 sm:p-6 rounded-2xl border border-[#E1EAF8] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E1EAF8]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <KeyRound size={18} />
            </div>
            <div className="min-w-0">
              <h2
                id="settings-gemini-heading"
                className="text-sm font-bold text-[#050A38]"
              >
                Clés API Gemini personnelles (jusqu’à 3 clés gratuites / Flash Lite)
              </h2>
              <p className="text-xs text-[#64748B]">
                Ajoutez jusqu’à 3 clés API Gemini différentes (aistudio.google.com). Le système effectue une rotation et bascule automatiquement sur les modèles gratuits (Gemini Flash Lite / Helium) pour multiplier votre quota.
              </p>
            </div>
          </div>
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#0B56A4] hover:underline whitespace-nowrap shrink-0"
          >
            Obtenir des clés sur Google AI Studio
          </a>
        </div>

        <form onSubmit={handleSaveGeminiKeys} className="space-y-3">
          <div className="space-y-2.5">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex flex-col sm:flex-row gap-2.5 items-center">
                <span className="text-xs font-semibold text-[#5B7083] sm:w-20 shrink-0">
                  Clé Gemini #{idx + 1}
                </span>
                <div className="relative flex-1 w-full min-w-0">
                  <input
                    type={showGeminiKey[idx] ? 'text' : 'password'}
                    value={geminiKeysInputs[idx] || ''}
                    onChange={(e) => {
                      const next = [...geminiKeysInputs];
                      next[idx] = e.target.value;
                      setGeminiKeysInputs(next);
                    }}
                    placeholder={`AIzaSy… (Clé Gemini ${idx + 1}, facultatif)`}
                    autoComplete="off"
                    spellCheck={false}
                    aria-label={`Clé Gemini numéro ${idx + 1}`}
                    className={`w-full h-10 pl-3 pr-10 text-sm font-mono bg-white border border-[#E1EAF8] rounded-lg text-[#050A38] focus:border-[#0B56A4] ${FOCUS_RING}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const nextShow = [...showGeminiKey];
                      nextShow[idx] = !nextShow[idx];
                      setShowGeminiKey(nextShow);
                    }}
                    aria-label={showGeminiKey[idx] ? 'Masquer la clé' : 'Afficher la clé'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#050A38] cursor-pointer"
                  >
                    {showGeminiKey[idx] ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className={`h-10 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Save size={14} />
              <span>Enregistrer les clés Gemini</span>
            </button>
            {hasSavedGeminiKeys && (
              <button
                type="button"
                onClick={handleClearGeminiKeys}
                className={`h-10 px-3.5 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Trash2 size={14} />
                <span>Effacer toutes les clés Gemini</span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#64748B]">
            {hasSavedGeminiKeys
              ? 'Clés Gemini actives pour les requêtes IA avec basculement automatique sur le modèle gratuit Gemini Flash Lite en cas de quota atteint.'
              : 'Aucune clé Gemini personnelle enregistrée : le Studio AI utilise par défaut les modèles Gemini gratuits configurés sur le serveur.'}
          </p>
        </form>
      </section>

      {/* Real-time ChatGPT MCP Integration */}
      <ChatGptMcpSettingsCard />
    </div>
  );
}
