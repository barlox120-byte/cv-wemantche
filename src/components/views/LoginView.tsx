import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';

const REMEMBER_EMAIL_KEY = 'wmcv.remember_email';

const ONBOARDING_STEPS = [
  {
    num: 1,
    loginTitle: 'Accédez à votre espace',
    signupTitle: 'Créez votre compte',
    hint: 'Connectez-vous pour retrouver vos CV, candidatures et crédits.',
  },
  {
    num: 2,
    loginTitle: 'Éditez votre profil CV',
    signupTitle: 'Configurez votre profil',
    hint: 'Personnalisez 13 rubriques guidées et 12 modèles A4 fidèles.',
  },
  {
    num: 3,
    loginTitle: 'Optimisez et exportez',
    signupTitle: 'Analysez et exportez',
    hint: 'Vérifiez votre score ATS et téléchargez un PDF vectoriel net.',
  },
] as const;

export function LoginView() {
  const {
    authenticateWithServer,
    setRoute,
    openDashboardTab,
  } = useWemantche();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [activeStep, setActiveStep] = useState<number>(1);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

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

  const handleFullNameChange = (value: string) => {
    setFullName(value);
    if (!usernameEdited) {
      const slug = value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '')
        .slice(0, 18);
      setUsername(slug);
    }
  };

  const handleModeSwitch = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setErrorMsg('');
    setForgotOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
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

    setSubmitting(true);
    try {
      await authenticateWithServer({
        mode,
        email: trimmedEmail,
        password,
        fullName: fullName.trim() || undefined,
        username: username.trim() || undefined,
      });
      openDashboardTab('overview');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de l’authentification.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isUsernameValid = username.trim().length >= 3;
  const activeStepData =
    ONBOARDING_STEPS.find((s) => s.num === activeStep) ?? ONBOARDING_STEPS[0];

  return (
    <section className="w-full min-h-screen bg-white">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full min-h-screen bg-white p-2.5 sm:p-3.5 lg:p-4 grid grid-cols-1 lg:grid-cols-12"
      >
        {/* LEFT PANEL: Luminous Blue Gradient Onboarding Card */}
        <div
          className="lg:col-span-6 relative overflow-hidden rounded-[20px] sm:rounded-[24px] min-h-[420px] lg:min-h-[calc(100vh-2rem)] px-6 py-7 sm:px-9 sm:py-9 lg:px-11 lg:py-11 flex flex-col justify-between gap-10 text-white"
          style={{
            backgroundColor: '#1447E6',
            backgroundImage: [
              'radial-gradient(circle at 82% 24%, rgba(92, 209, 250, 0.85) 0%, rgba(53, 150, 247, 0.25) 45%, transparent 72%)',
              'radial-gradient(circle at 18% 88%, rgba(45, 168, 255, 0.65) 0%, transparent 52%)',
              'linear-gradient(155deg, #1638B5 0%, #1F5CE2 48%, #102B8E 100%)',
            ].join(', '),
          }}
        >
          {/* Top Bar: Brand + Home link */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setRoute('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2.5 cursor-pointer rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <img
                src="/images/wemantche-logo.jpg"
                alt="Wemantche CV Go"
                width={28}
                height={28}
                loading="eager"
                decoding="async"
                className="w-7 h-7 rounded-lg object-cover ring-1 ring-white/35"
                referrerPolicy="no-referrer"
              />
              <span className="font-display font-bold text-lg tracking-tight text-white">
                Wemantche
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRoute('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white/90 hover:text-white hover:bg-white/12 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ArrowLeft size={14} />
              <span>Accueil</span>
            </button>
          </div>

          {/* Center Editorial Heading */}
          <div className="relative z-10 space-y-3 max-w-md pt-4 lg:pt-8">
            <p className="text-xs font-medium text-white/85 tracking-wide">
              Wemantche CV Go · Studio Carrière
            </p>
            <h2 className="text-[1.85rem] sm:text-[2.35rem] lg:text-[2.6rem] font-extrabold tracking-[-0.025em] leading-[1.12] text-white text-balance">
              {mode === 'signup'
                ? 'Démarrez votre parcours'
                : 'Retrouvez votre espace'}
            </h2>
            <p className="text-sm text-white/90 leading-relaxed">
              {activeStepData.hint}
            </p>
          </div>

          {/* Bottom 3 Interactive Step Cards */}
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {ONBOARDING_STEPS.map((step) => {
              const isSelected = activeStep === step.num;
              const title = mode === 'signup' ? step.signupTitle : step.loginTitle;

              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setActiveStep(step.num)}
                  className={`min-h-[112px] sm:min-h-[132px] p-4 rounded-2xl flex flex-col justify-between text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    isSelected
                      ? 'bg-white text-[#0B1F33] shadow-[0_14px_30px_rgba(11,31,51,0.18)]'
                      : 'bg-[#0B2472]/28 hover:bg-[#0B2472]/40 border border-white/25 text-white backdrop-blur-md'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold font-mono tabular-nums flex items-center justify-center ${
                      isSelected
                        ? 'bg-[#1447E6] text-white'
                        : 'border border-white/50 text-white'
                    }`}
                  >
                    {step.num}
                  </span>
                  <span
                    className={`text-[13px] font-semibold leading-snug ${
                      isSelected ? 'text-[#0B1F33]' : 'text-white'
                    }`}
                  >
                    {title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANEL: Clean Pure White Auth Form */}
        <div className="lg:col-span-6 px-4 py-8 sm:px-10 lg:px-12 lg:py-10 flex flex-col justify-center">
          <div className="w-full max-w-[400px] mx-auto space-y-5">
            {/* Centered Title + Segmented Mode Switch */}
            <div className="space-y-4">
              <h1 className="text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-[#0B1F33] text-center">
                {mode === 'login' ? 'Se connecter' : 'Rejoindre Wemantche'}
              </h1>

              <div
                role="tablist"
                aria-label="Mode d'authentification"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F2F5F9] border border-[#E5EAF0]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => handleModeSwitch('login')}
                  className={`h-9 rounded-lg text-xs sm:text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white text-[#0B1F33] font-semibold shadow-xs'
                      : 'text-[#5B7083] hover:text-[#0B1F33] font-medium'
                  }`}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => handleModeSwitch('signup')}
                  className={`h-9 rounded-lg text-xs sm:text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                    mode === 'signup'
                      ? 'bg-white text-[#0B1F33] font-semibold shadow-xs'
                      : 'text-[#5B7083] hover:text-[#0B1F33] font-medium'
                  }`}
                >
                  Inscription
                </button>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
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
                  placeholder="nom@exemple.com"
                  className="w-full h-11 px-3.5 text-sm text-[#0B1F33] placeholder:text-[#8A98A8] bg-[#F4F6F9] border border-transparent rounded-xl focus:bg-white focus:outline-none focus:border-[#1447E6] focus:ring-2 focus:ring-[#1447E6]/15 transition-all"
                />
              </div>

              {mode === 'signup' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                      onChange={(e) => handleFullNameChange(e.target.value)}
                      placeholder="Koffi Mensah"
                      className="w-full h-11 px-3.5 text-sm text-[#0B1F33] placeholder:text-[#8A98A8] bg-[#F4F6F9] border border-transparent rounded-xl focus:bg-white focus:outline-none focus:border-[#1447E6] focus:ring-2 focus:ring-[#1447E6]/15 transition-all"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
                    >
                      Identifiant
                    </label>
                    <div className="relative">
                      <input
                        id="login-username"
                        type="text"
                        value={username}
                        onChange={(e) => {
                          setUsernameEdited(true);
                          setUsername(e.target.value);
                        }}
                        placeholder="koffimensah"
                        className="w-full h-11 pl-3.5 pr-9 text-sm text-[#0B1F33] placeholder:text-[#8A98A8] bg-[#F4F6F9] border border-transparent rounded-xl focus:bg-white focus:outline-none focus:border-[#1447E6] focus:ring-2 focus:ring-[#1447E6]/15 transition-all"
                      />
                      {isUsernameValid && (
                        <Check
                          size={15}
                          aria-hidden="true"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#16A34A]"
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}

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
                    className="w-full h-11 pl-3.5 pr-11 text-sm text-[#0B1F33] placeholder:text-[#8A98A8] bg-[#F4F6F9] border border-transparent rounded-xl focus:bg-white focus:outline-none focus:border-[#1447E6] focus:ring-2 focus:ring-[#1447E6]/15 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0B1F33] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {mode === 'signup' && (
                  <p className="mt-1.5 text-[11px] text-[#5B7083] leading-snug">
                    Au moins 6 caractères · Majuscules, minuscules et chiffres recommandés.
                  </p>
                )}
              </div>

              {mode === 'login' && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-2 text-xs text-[#0B1F33] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-[#CBD5E1] accent-[#1447E6] cursor-pointer"
                    />
                    <span>Se souvenir de moi</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => setForgotOpen((v) => !v)}
                    className="text-xs font-medium text-[#1447E6] hover:text-[#0057B8] hover:underline underline-offset-3 cursor-pointer whitespace-nowrap"
                  >
                    Mot de passe oublié ?
                  </button>
                </div>
              )}

              {forgotOpen && (
                <div className="p-3 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-xs text-[#5B7083] leading-relaxed">
                  Vérifiez l&apos;adresse e-mail utilisée lors de votre inscription ou créez un nouveau compte pour accéder à votre espace.
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#DC2626]"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 px-6 rounded-xl bg-[#1447E6] hover:bg-[#0057B8] disabled:opacity-60 text-white text-sm font-semibold shadow-[0_10px_24px_rgba(20,71,230,0.24)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1447E6]"
              >
                {submitting
                  ? mode === 'login'
                    ? 'Connexion en cours...'
                    : 'Création du compte...'
                  : mode === 'login'
                    ? 'Se connecter'
                    : 'Continuer'}
              </button>

              <p className="text-center text-xs text-[#5B7083] pt-0.5">
                {mode === 'signup' ? (
                  <>
                    Vous avez déjà un compte ?{' '}
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('login')}
                      className="font-semibold text-[#1447E6] hover:underline underline-offset-3 cursor-pointer"
                    >
                      Se connecter
                    </button>
                  </>
                ) : (
                  <>
                    Pas encore de compte ?{' '}
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('signup')}
                      className="font-semibold text-[#1447E6] hover:underline underline-offset-3 cursor-pointer"
                    >
                      Créer un compte
                    </button>
                  </>
                )}
              </p>
            </form>

            {/* Footer Privacy Note */}
            <p className="text-[11px] text-[#5B7083] text-center leading-relaxed pt-2">
              Accès réservé aux membres connectés ·{' '}
              <span className="text-[#1447E6] font-medium">Wemantche CV Go</span>
            </p>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
