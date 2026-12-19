import React, { useState } from 'react';
import { Download, LogOut, Save, Shield, Trash2, User } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';

export function DashboardSettingsTab() {
  const {
    user,
    updateUserProfile,
    logoutUser,
    cvList,
    coverLetters,
    applications,
    transactions,
    clearAllData,
    notify,
  } = useWemantche();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      notify('Renseignez votre nom et votre e-mail.', 'error');
      return;
    }
    updateUserProfile(fullName, email);
  };

  const handleExportWorkspaceBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      user,
      cvList,
      coverLetters,
      applications,
      transactions,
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Account Profile */}
      <section className="lg:col-span-7 bg-white p-6 rounded-2xl border border-[#DCE7F0] space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF2F8] text-[#0057B8] flex items-center justify-center shrink-0">
            {user?.role === 'administrateur' ? <Shield size={19} /> : <User size={19} />}
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0B1F33]">
              Profil &amp; Session
            </h2>
            <p className="text-xs text-[#5B7083]">
              Gérez les informations de votre compte Wemantche CV Go.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="dash-profile-name"
                className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
              >
                Nom complet
              </label>
              <input
                id="dash-profile-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#DCE7F0] rounded-xl text-[#0B1F33] focus:outline-none focus:border-[#0057B8]"
              />
            </div>
            <div>
              <label
                htmlFor="dash-profile-email"
                className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
              >
                Adresse e-mail
              </label>
              <input
                id="dash-profile-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#DCE7F0] rounded-xl text-[#0B1F33] focus:outline-none focus:border-[#0057B8]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              className="px-4 py-2 bg-gradient-to-r from-[#0057B8] to-[#063B73] hover:from-[#063B73] hover:to-[#0057B8] text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Save size={14} />
              <span>Enregistrer les modifications</span>
            </button>

            <button
              type="button"
              onClick={logoutUser}
              className="px-4 py-2 text-xs font-semibold text-[#5B7083] hover:text-[#0B1F33] border border-[#DCE7F0] rounded-full inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut size={14} />
              <span>Se déconnecter</span>
            </button>
          </div>
        </form>
      </section>

      {/* Workspace Backup & Reset */}
      <section className="lg:col-span-5 bg-white p-6 rounded-2xl border border-[#DCE7F0] space-y-5 flex flex-col justify-between">
        <div className="space-y-3">
          <h2 className="text-base font-bold text-[#0B1F33]">
            Sauvegarde &amp; Export
          </h2>
          <p className="text-xs text-[#5B7083] leading-relaxed">
            Exportez l&apos;ensemble de vos CV ({cvList.length}), vos lettres de motivation ({coverLetters.length}), votre suivi de candidatures ({applications.length}) et votre historique de crédits au format JSON.
          </p>

          <button
            type="button"
            onClick={handleExportWorkspaceBackup}
            className="w-full py-2.5 px-4 bg-[#EAF2F8] hover:bg-[#DCE7F0] border border-[#DCE7F0] text-xs font-semibold text-[#0057B8] rounded-full inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Download size={14} />
            <span>Exporter une sauvegarde JSON complète</span>
          </button>
        </div>

        <div className="pt-4 border-t border-[#DCE7F0] space-y-3">
          <div className="text-xs font-semibold text-[#0B1F33]">
            Réinitialisation locale
          </div>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="px-4 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-xl hover:bg-red-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Effacer le cache local</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearAllData();
                  setConfirmClear(false);
                }}
                className="px-3.5 py-2 bg-red-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Confirmer la suppression
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3.5 py-2 border border-[#DCE7F0] text-xs font-medium rounded-lg cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
