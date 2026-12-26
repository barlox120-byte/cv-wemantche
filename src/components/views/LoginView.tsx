import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';

const REMEMBER_EMAIL_KEY = 'wmcv.remember_email';

const ONBOARDING_STEPS = [
  {
    num: 1,
    loginTitle: 'Accédez à votre espace',
    signupTitle: 'Vérifiez votre e-mail',
    hint: 'Connectez-vous ou confirmez votre adresse e-mail via un code à 6 chiffres sécurisé.',
  },
  {
    num: 2,
    loginTitle: 'Éditez votre profil CV',
    signupTitle: 'Configurez votre profil',
    hint: 'Personnalisez 13 rubriques guidées et 20 modèles A4 fidèles.',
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
    requestSignupOtp,
    requestPasswordResetOtp,
    confirmPasswordReset,
    authenticateWithServer,
    setRoute,
    openDashboardTab,
  } = useWemantche();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [signupStep, setSignupStep] = useState<'form' | 'otp'>('form');
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [activeStep, setActiveStep] = useState<number>(1);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetCooldown, setResetCooldown] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (savedEmail) {
        setEmail(savedEmail);
        setResetEmail(savedEmail);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResetCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resetCooldown]);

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
    setSignupStep('form');
    setOtpCode('');
    setErrorMsg('');
    setInfoMsg('');
    setForgotOpen(false);
  };

  const handleOpenForgot = () => {
    setForgotOpen(true);
    setResetStep('request');
    setResetEmail((prev) => prev || email.trim());
    setResetOtp('');
    setResetNewPassword('');
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleCloseForgot = () => {
    setForgotOpen(false);
    setErrorMsg('');
    setInfoMsg('');
  };

  const persistRememberedEmail = (trimmedEmail: string) => {
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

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

    persistRememberedEmail(trimmedEmail);

    if (mode === 'signup' && signupStep === 'form') {
      setSubmitting(true);
      try {
        const res = await requestSignupOtp({
          email: trimmedEmail,
          fullName: fullName.trim(),
          username: username.trim() || undefined,
        });
        setSignupStep('otp');
        setOtpCode('');
        setResendCooldown(45);
        setInfoMsg(res.message);
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Impossible d’envoyer le code de confirmation.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signup' && signupStep === 'otp') {
      if (!/^\d{6}$/.test(otpCode.trim())) {
        setErrorMsg('Saisissez le code de confirmation à 6 chiffres reçu par e-mail.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const authenticatedUser = await authenticateWithServer({
        mode,
        email: trimmedEmail,
        password,
        fullName: fullName.trim() || undefined,
        username: username.trim() || undefined,
        otpCode: mode === 'signup' ? otpCode.trim() : undefined,
      });
      openDashboardTab(authenticatedUser.role === 'administrateur' ? 'admin' : 'overview');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de l’authentification.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendSignupOtp = async () => {
    if (resendCooldown > 0 || submitting) return;
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const res = await requestSignupOtp({
        email: email.trim(),
        fullName: fullName.trim(),
        username: username.trim() || undefined,
      });
      setResendCooldown(45);
      setInfoMsg(res.message);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de renvoyer le code.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const trimmedEmail = resetEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Veuillez saisir une adresse e-mail valide.');
      return;
    }

    if (resetStep === 'request') {
      setSubmitting(true);
      try {
        const res = await requestPasswordResetOtp(trimmedEmail);
        setResetStep('verify');
        setResetCooldown(45);
        setInfoMsg(res.message);
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Impossible d’envoyer le code de réinitialisation.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!/^\d{6}$/.test(resetOtp.trim())) {
      setErrorMsg('Le code reçu par e-mail doit contenir 6 chiffres.');
      return;
    }
    if (resetNewPassword.trim().length < 6) {
      setErrorMsg('Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await confirmPasswordReset({
        email: trimmedEmail,
        otpCode: resetOtp.trim(),
        newPassword: resetNewPassword,
      });
      setEmail(trimmedEmail);
      setPassword('');
      setForgotOpen(false);
      setResetStep('request');
      setInfoMsg(res.message);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de réinitialiser le mot de passe.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendResetOtp = async () => {
    if (resetCooldown > 0 || submitting) return;
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const res = await requestPasswordResetOtp(resetEmail.trim());
      setResetCooldown(45);
      setInfoMsg(res.message);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de renvoyer le code.'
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
        {/* LEFT PANEL: Luminous Blue Gradient Onboarding Card (desktop/tablet lg+ only) */}
        <div
          className="hidden lg:flex lg:col-span-6 relative overflow-hidden rounded-[20px] sm:rounded-[24px] lg:min-h-[calc(100vh-2rem)] px-6 py-7 sm:px-9 sm:py-9 lg:px-11 lg:py-11 flex-col justify-between gap-10 text-white"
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
        <div className="lg:col-span-6 min-h-[calc(100vh-1.25rem)] lg:min-h-0 px-4 py-6 sm:px-10 sm:py-8 lg:px-12 lg:py-10 flex flex-col justify-start lg:justify-center">
          {/* Compact Mobile Header (shown when left blue panel is hidden) */}
          <div className="flex lg:hidden items-center justify-between gap-3 w-full max-w-[400px] mx-auto mb-7">
            <button
              type="button"
              onClick={() => {
                setRoute('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2.5 cursor-pointer rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1447E6]"
            >
              <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#0B56A4] via-[#1D4ED8] to-[#082A73] p-0.5 flex items-center justify-center shrink-0">
                <img
                  src="/images/wemantche-logo.jpg"
                  alt="Wemantche CV Go"
                  width={28}
                  height={28}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full rounded-[6px] object-cover"
                  referrerPolicy="no-referrer"
                />
              </span>
              <span className="font-display font-bold text-[17px] tracking-tight text-[#0B1F33]">
                Wemantche
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRoute('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#5B7083] hover:text-[#0B1F33] hover:bg-[#F4F6F9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft size={14} />
              <span>Accueil</span>
            </button>
          </div>

          <div className="w-full max-w-[400px] mx-auto my-auto lg:my-0 space-y-5">
            {forgotOpen ? (
              <form onSubmit={handleResetSubmit} className="space-y-4" noValidate>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleCloseForgot}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B7083] hover:text-[#0B1F33] cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>Retour à la connexion</span>
                  </button>
                  <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1F33]">
                    Réinitialiser le mot de passe
                  </h1>
                  <p className="text-xs text-[#5B7083] leading-relaxed">
                    {resetStep === 'request'
                      ? 'Entrez l’adresse e-mail de votre compte pour recevoir un code de vérification à 6 chiffres.'
                      : `Saisissez le code envoyé à ${resetEmail} puis choisissez un nouveau mot de passe.`}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
                  >
                    Adresse e-mail
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    disabled={resetStep === 'verify'}
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="nom@exemple.com"
                    className="w-full h-11 px-3.5 text-sm text-[#0B1F33] placeholder:text-[#8A98A8] bg-[#F4F6F9] disabled:opacity-70 border border-transparent rounded-xl focus:bg-white focus:outline-none focus:border-[#1447E6] focus:ring-2 focus:ring-[#1447E6]/15 transition-all"
                  />
                </div>

                {resetStep === 'verify' && (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="reset-otp"
                          className="block text-xs font-semibold text-[#0B1F33]"
                        >
                          Code à 6 chiffres
                        </label>
                        <button
                          type="button"
                          onClick={handleResendResetOtp}
                          disabled={resetCooldown > 0 || submitting}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1447E6] disabled:text-[#8A98A8] cursor-pointer disabled:cursor-not-allowed"
                        >
                          <RefreshCw size={11} />
                          {resetCooldown > 0
                            ? `Renvoyer (${resetCooldown}s)`
                            : 'Renvoyer le code'}
                        </button>
                      </div>
                      <input
                        id="reset-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={resetOtp}
                        onChange={(e) =>
                          setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="000000"
                        className="w-full h-12 px-4 text-center font-mono text-xl font-bold tracking-[0.35em] text-[#0B1F33] placeholder:text-[#8A98A8] bg-[#F4F6F9] border border-transparent rounded-xl focus:bg-white focus:outline-none focus:border-[#1447E6] focus:ring-2 focus:ring-[#1447E6]/15 transition-all"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reset-new-password"
                        className="block text-xs font-semibold text-[#0B1F33] mb-1.5"
                      >
                        Nouveau mot de passe
                      </label>
                      <div className="relative">
                        <input
                          id="reset-new-password"
                          type={showResetPassword ? 'text' : 'password'}
                          required
                          value={resetNewPassword}
                          onChange={(e) => setResetNewPassword(e.target.value)}
                          placeholder="Au moins 6 caractères"
                          className="w-full h-11 pl-3.5 pr-11 text-sm text-[#0B1F33] placeholder:text-[#8A98A8] bg-[#F4F6F9] border border-transparent rounded-xl focus:bg-white focus:outline-none focus:border-[#1447E6] focus:ring-2 focus:ring-[#1447E6]/15 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetPassword((v) => !v)}
                          aria-label={
                            showResetPassword
                              ? 'Masquer le mot de passe'
                              : 'Afficher le mot de passe'
                          }
                          className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0B1F33] cursor-pointer"
                        >
                          {showResetPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {infoMsg && (
                  <div className="p-3 rounded-xl bg-[#EAF2F8] border border-[#DCE7F0] text-xs font-medium text-[#063B73]">
                    {infoMsg}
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
                  className="w-full h-11 px-6 rounded-xl bg-[#1447E6] hover:bg-[#0057B8] disabled:opacity-60 text-white text-sm font-semibold shadow-[0_10px_24px_rgba(20,71,230,0.24)] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-2"
                >
                  <KeyRound size={15} />
                  <span>
                    {submitting
                      ? 'Traitement...'
                      : resetStep === 'request'
                        ? 'Envoyer le code par e-mail'
                        : 'Valider le nouveau mot de passe'}
                  </span>
                </button>
              </form>
            ) : (
              <>
                {/* Centered Title + Segmented Mode Switch */}
                <div className="space-y-4">
                  <h1 className="text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-[#0B1F33] text-center">
                    {mode === 'login'
                      ? 'Se connecter'
                      : signupStep === 'otp'
                        ? 'Confirmez votre e-mail'
                        : 'Rejoindre Wemantche'}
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
                  {mode === 'signup' && signupStep === 'otp' ? (
                    <div className="space-y-4">
                      <div className="p-3.5 rounded-xl bg-[#EAF2F8] border border-[#DCE7F0] flex items-start gap-3">
                        <MailCheck
                          size={18}
                          className="text-[#0057B8] shrink-0 mt-0.5"
                        />
                        <div className="text-xs text-[#0B1F33] leading-relaxed">
                          Un code de confirmation à 6 chiffres a été envoyé à{' '}
                          <strong className="font-semibold">{email.trim()}</strong>.
                          Saisissez-le ci-dessous pour activer votre compte et recevoir vos{' '}
                          <strong>50 crédits offerts</strong>.
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label
                            htmlFor="signup-otp"
                            className="block text-xs font-semibold text-[#0B1F33]"
                          >
                            Code de confirmation (6 chiffres)
                          </label>
                          <button
                            type="button"
                            onClick={handleResendSignupOtp}
                            disabled={resendCooldown > 0 || submitting}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1447E6] disabled:text-[#8A98A8] cursor-pointer disabled:cursor-not-allowed"
                          >
                            <RefreshCw size={11} />
                            {resendCooldown > 0
                              ? `Renvoyer (${resendCooldown}s)`
                              : 'Renvoyer le code'}
                          </button>
                        </div>
                        <input
                          id="signup-otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) =>
                            setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          placeholder="000000"
                          className="w-full h-12 px-4 text-center font-mono text-2xl font-bold tracking-[0.35em] text-[#0B1F33] placeholder:text-[#8A98A8] bg-[#F4F6F9] border border-transparent rounded-xl focus:bg-white focus:outline-none focus:border-[#1447E6] focus:ring-2 focus:ring-[#1447E6]/15 transition-all"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSignupStep('form');
                          setErrorMsg('');
                          setInfoMsg('');
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B7083] hover:text-[#0B1F33] cursor-pointer"
                      >
                        <ArrowLeft size={13} />
                        <span>Modifier mon adresse e-mail ou mes informations</span>
                      </button>
                    </div>
                  ) : (
                    <>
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
                              showPassword
                                ? 'Masquer le mot de passe'
                                : 'Afficher le mot de passe'
                            }
                            className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0B1F33] cursor-pointer"
                          >
                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>

                        {mode === 'signup' && (
                          <p className="mt-1.5 text-[11px] text-[#5B7083] leading-snug">
                            Au moins 6 caractères · Un code de vérification sera envoyé à votre e-mail.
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
                            onClick={handleOpenForgot}
                            className="text-xs font-medium text-[#1447E6] hover:text-[#0057B8] hover:underline underline-offset-3 cursor-pointer whitespace-nowrap"
                          >
                            Mot de passe oublié ?
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {infoMsg && (
                    <div className="p-3 rounded-xl bg-[#EAF2F8] border border-[#DCE7F0] text-xs font-medium text-[#063B73]">
                      {infoMsg}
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
                        : signupStep === 'form'
                          ? 'Envoi du code...'
                          : 'Validation du compte...'
                      : mode === 'login'
                        ? 'Se connecter'
                        : signupStep === 'form'
                          ? 'Recevoir le code par e-mail'
                          : 'Confirmer et créer mon compte'}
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
              </>
            )}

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

