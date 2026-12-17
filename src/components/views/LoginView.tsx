import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';

const REMEMBER_EMAIL_KEY = 'wmcv.remember_email';

export function LoginView() {
  const {
    loginUser,
    setRoute,
    openDashboardTab,
    openStudioTab,
    activeCv,
  } = useWemantche();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (savedEmail) {
        setEmail(savedEmail);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Veuillez saisir une adresse e-mail valide.');
      return;
    }
    if (password.trim().length < 6) {
      setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setErrorMsg('Veuillez indiquer votre nom complet pour créer votre espace.');
      return;
    }

    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // ignore storage errors
    }

    const derivedName =
      fullName.trim() ||
      activeCv.personal.fullName ||
      trimmedEmail.split('@')[0].replace(/[._-]+/g, ' ');

    loginUser(derivedName, trimmedEmail, 'utilisateur');
    openDashboardTab('overview');
  };

  const handleQuickProfileLogin = () => {
    const profileName = activeCv.personal.fullName?.trim() || 'Candidat Wemantche';
    const profileEmail = activeCv.personal.email?.trim() || 'candidat@wemantche.org';
    loginUser(profileName, profileEmail, 'utilisateur');
    openDashboardTab('overview');
  };

  return (
    <section className="w-full min-h-screen bg-white">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full min-h-screen grid grid-cols-1 lg:grid-cols-12"
      >
        {/* LEFT PANEL: Full-Height White Auth Page Column */}
        <div className="lg:col-span-5 bg-white px-6 py-8 sm:px-12 lg:px-14 lg:py-10 flex flex-col justify-between gap-8">
          <div className="w-full max-w-[420px] mx-auto space-y-6 my-auto">
            {/* Brand Lockup & Return Link */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setRoute('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2.5 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
              >
                <img
                  src="/images/wemantche-logo.jpg"
                  alt="Wemantche CV Go"
                  className="w-8 h-8 rounded-xl object-cover border border-[#DCE7F0]"
                  referrerPolicy="no-referrer"
                />
                <span className="font-display font-bold text-base tracking-tight text-[#063B73]">
                  WEMANTCHE
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoute('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B7083] hover:text-[#0057B8] transition-colors cursor-pointer"
              >
                <ArrowLeft size={13} />
                <span>Accueil</span>
              </button>
            </div>

            {/* Title & Mode Toggle */}
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-[#0B1F33]">
                {mode === 'login' ? 'Se connecter' : 'Créer un compte'}
              </h1>
              <p className="text-xs sm:text-[13px] text-[#5B7083]">
                {mode === 'login' ? (
                  <>
                    Besoin d&apos;un espace Wemantche ?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        setErrorMsg('');
                      }}
                      className="font-semibold text-[#0B1F33] underline underline-offset-3 hover:text-[#0057B8] cursor-pointer"
                    >
                      Créer un compte
                    </button>
                  </>
                ) : (
                  <>
                    Vous avez déjà un espace ?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setErrorMsg('');
                      }}
                      className="font-semibold text-[#0B1F33] underline underline-offset-3 hover:text-[#0057B8] cursor-pointer"
                    >
                      Se connecter
                    </button>
                  </>
                )}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="login-fullname"
                    className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
                  >
                    Nom complet
                  </label>
                  <input
                    id="login-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Koffi Mensah"
                    className="w-full px-3.5 py-2.5 text-sm text-[#0B1F33] placeholder:text-[#5B7083]/70 bg-white border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8] focus:ring-2 focus:ring-[#0057B8]/15 transition-colors"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
                >
                  Adresse e-mail
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Entrez votre adresse e-mail"
                  className="w-full px-3.5 py-2.5 text-sm text-[#0B1F33] placeholder:text-[#5B7083]/70 bg-white border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8] focus:ring-2 focus:ring-[#0057B8]/15 transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
                >
                  Mot de passe
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Entrez votre mot de passe"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm text-[#0B1F33] placeholder:text-[#5B7083]/70 bg-white border border-[#DCE7F0] rounded-xl focus:outline-none focus:border-[#0057B8] focus:ring-2 focus:ring-[#0057B8]/15 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5B7083] hover:text-[#0B1F33] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex items-center gap-2 text-xs text-[#0B1F33] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[#DCE7F0] accent-[#063B73] cursor-pointer"
                  />
                  <span>Se souvenir de moi</span>
                </label>

                <button
                  type="button"
                  onClick={() => setForgotOpen((v) => !v)}
                  className="text-xs font-medium text-[#5B7083] underline underline-offset-3 hover:text-[#0057B8] cursor-pointer"
                >
                  Mot de passe oublié ?
                </button>
              </div>

              {forgotOpen && (
                <div className="p-3 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-xs text-[#5B7083] leading-relaxed">
                  Votre espace est sauvegardé localement dans ce navigateur. Saisissez simplement un nouveau mot de passe d&apos;au moins 6 caractères ou utilisez l&apos;accès rapide ci-dessous pour retrouver vos CV.
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 px-6 rounded-full bg-[#063B73] hover:bg-[#0057B8] text-white text-sm font-semibold shadow-[0_10px_24px_rgba(6,59,115,0.22)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
              >
                {mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-[#DCE7F0]" />
              <span className="text-[11px] font-medium text-[#5B7083] whitespace-nowrap">
                ou accès rapide
              </span>
              <span className="h-px flex-1 bg-[#DCE7F0]" />
            </div>

            {/* Stacked Pill Quick Actions (mirroring reference structure with real handlers) */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleQuickProfileLogin}
                className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-[#F4F8FC] border border-[#DCE7F0] text-xs sm:text-[13px] font-semibold text-[#0B1F33] flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
              >
                <UserCheck size={15} className="text-[#0057B8]" />
                <span>Continuer avec mon profil CV</span>
              </button>

              <button
                type="button"
                onClick={() => openStudioTab('editor')}
                className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-[#F4F8FC] border border-[#DCE7F0] text-xs sm:text-[13px] font-semibold text-[#0B1F33] flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057B8]"
              >
                <FileText size={15} className="text-[#6C4CE6]" />
                <span>Ouvrir le Studio CV directement</span>
              </button>
            </div>
          </div>

          <p className="w-full max-w-[420px] mx-auto text-[11px] text-[#5B7083] text-center leading-relaxed">
            © {new Date().getFullYear()} Wemantche CV Go. Sauvegarde locale sécurisée dans votre navigateur.
          </p>
        </div>

        {/* RIGHT PANEL: Full-Bleed Full-Height Photo + Scrim + Floating Studio Cards */}
        <div className="lg:col-span-7 relative min-h-[420px] sm:min-h-[480px] lg:min-h-screen overflow-hidden bg-gradient-to-br from-[#062E3D] via-[#0B1F33] to-[#063B73]">
          {!imgFailed && (
            <img
              src="/assets/aistudio/image_48410d23.webp"
              alt="Professionnel souriant préparant son CV sur ordinateur portable"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center select-none"
            />
          )}

          {/* Measured Contrast Scrim */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#051F2B]/85 via-[#051F2B]/35 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#051F2B]/65 to-transparent"
          />

          {/* Top-Left Overlaid Editorial Copy */}
          <div className="relative z-10 p-7 sm:p-9 max-w-[310px] space-y-2.5">
            <h2 className="text-xl sm:text-[1.45rem] font-bold text-white leading-[1.2] tracking-tight text-balance">
              Le studio CV qui vous connecte à votre prochain poste
            </h2>
            <p className="text-xs sm:text-[13px] text-white/85 leading-relaxed">
              Avec Wemantche CV Go, composez vos CV A4 avec 12 modèles gratuits, testez votre score ATS et exportez un PDF net.
            </p>
            <button
              type="button"
              onClick={() => {
                setRoute('templates');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1 pt-1 text-xs sm:text-[13px] font-semibold text-white underline underline-offset-4 hover:text-[#00B8D9] transition-colors cursor-pointer"
            >
              <span>Explorer les 12 modèles</span>
              <ChevronRight size={15} />
            </button>
          </div>

          {/* Floating Square Icon Card (mirroring reference floating icon badge) */}
          <div
            aria-hidden="true"
            className="hidden sm:flex absolute left-[32%] top-[39%] z-10 w-12 h-12 rounded-2xl bg-white shadow-[0_14px_32px_rgba(5,31,43,0.28)] items-center justify-center text-[#0057B8]"
          >
            <FileCheck2 size={21} />
          </div>

          {/* Floating Interactive Studio Snapshot Card (mirroring reference floating widget) */}
          <div className="relative sm:absolute sm:right-6 sm:bottom-14 z-10 mx-6 mb-6 sm:m-0 w-auto sm:w-64 rounded-2xl bg-white/95 backdrop-blur-md p-3.5 shadow-[0_20px_48px_rgba(5,31,43,0.30)] border border-white/70 space-y-3">
            <div className="space-y-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B7083]">
                Studio A4 &amp; Import IA
              </span>
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-xs font-semibold text-[#0B1F33]">
                <span className="truncate">12 modèles A4 gratuits</span>
                <span className="font-mono text-[10px] text-[#0057B8] shrink-0">PDF/Word</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#5B7083]">
                Inclus à l&apos;ouverture
              </span>
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-xs font-semibold text-[#0B1F33]">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Sparkles size={13} className="text-[#0057B8] shrink-0" />
                  <span>ATS &amp; Export PDF</span>
                </span>
                <span className="font-mono tabular-nums text-[#0057B8] shrink-0">
                  +50 crédits
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
