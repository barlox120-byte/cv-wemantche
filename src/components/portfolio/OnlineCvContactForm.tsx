import React, { useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { apiUrl, parseApiJson } from '../../utils/api';
import type { OnlineCvEventType, PortfolioFooterConfig } from '../../types/wemantche';

interface OnlineCvContactFormProps {
  slug?: string;
  source?: string;
  previewMode?: boolean;
  roundedPill?: boolean;
  surface?: 'portfolio' | 'classic';
  footerConfig?: PortfolioFooterConfig;
  onSubmitted?: () => void;
  onTrackEvent?: (type: OnlineCvEventType, label?: string) => void;
}

export function OnlineCvContactForm({
  slug,
  source = 'direct',
  previewMode = false,
  roundedPill = false,
  surface = 'portfolio',
  footerConfig,
  onSubmitted,
  onTrackEvent,
}: OnlineCvContactFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const startedAtRef = useRef<number>(Date.now());

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isClassic = surface === 'classic';
  const inputStyle: React.CSSProperties | undefined = isClassic
    ? undefined
    : {
        backgroundColor: 'var(--pf-bg)',
        border: '1px solid var(--pf-border)',
        borderRadius: roundedPill ? '14px' : 'var(--pf-radius-sm)',
        color: 'var(--pf-text)',
      };
  const inputClass = isClassic
    ? 'w-full h-10 px-3.5 rounded-lg border border-[#DCE7F0] bg-[#FAFCFF] text-xs text-[#0B1F33] outline-none focus:border-[#0057B8]'
    : 'w-full h-10 px-3.5 text-sm outline-none transition-opacity focus:opacity-100';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (previewMode || !slug) {
      setSubmitted(true);
      onSubmitted?.();
      return;
    }

    if (name.trim().length < 2) {
      setError('Veuillez indiquer votre nom.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Veuillez indiquer une adresse e-mail valide.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Votre message doit contenir au moins 10 caractères.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(apiUrl(`/api/public/cv/${encodeURIComponent(slug)}/contact`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          company: company.trim(),
          subject: subject.trim(),
          message: message.trim(),
          website_hp: honeypot,
          formStartedAt: startedAtRef.current,
          source,
        }),
      });
      await parseApiJson<{ ok: boolean }>(res, 'Impossible d’envoyer votre message.');
      setSubmitted(true);
      setName('');
      setEmail('');
      setCompany('');
      setSubject('');
      setMessage('');
      onTrackEvent?.('contact_submit', company.trim() || 'Formulaire de contact');
      onSubmitted?.();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible d’envoyer votre message pour le moment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div
        className={
          isClassic
            ? 'p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2'
            : 'p-5 space-y-2'
        }
        style={
          isClassic
            ? undefined
            : {
                backgroundColor: 'var(--pf-bg)',
                border: '1px solid var(--pf-accent)',
                borderRadius: 'var(--pf-radius)',
                color: 'var(--pf-text)',
              }
        }
      >
        <div className="flex items-center gap-2 text-sm font-bold">
          <CheckCircle2
            size={18}
            style={isClassic ? undefined : { color: 'var(--pf-accent)' }}
            className={isClassic ? 'text-emerald-600' : undefined}
          />
          <span>{previewMode ? 'Aperçu du message envoyé' : 'Message envoyé avec succès !'}</span>
        </div>
        <p
          className={isClassic ? 'text-xs text-emerald-800' : 'text-xs leading-relaxed'}
          style={isClassic ? undefined : { color: 'var(--pf-muted)' }}
        >
          {previewMode
            ? 'Une fois publié, les messages des recruteurs arriveront directement dans votre tableau de bord (et par e-mail si SMTP est configuré).'
            : 'Merci pour votre message. Il a bien été transmis et vous recevrez une réponse rapidement.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            startedAtRef.current = Date.now();
          }}
          className="text-xs font-semibold underline cursor-pointer pt-1"
          style={isClassic ? { color: '#047857' } : { color: 'var(--pf-accent)' }}
        >
          Envoyer un autre message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 max-w-xl" noValidate>
      {/* Hidden anti-spam honeypot */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="pf-contact-hp">Ne pas remplir</label>
        <input
          id="pf-contact-hp"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          required
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={footerConfig?.formNamePlaceholder || 'Votre nom *'}
          className={inputClass}
          style={inputStyle}
        />
        <input
          type="email"
          required
          maxLength={180}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={footerConfig?.formEmailPlaceholder || 'Votre adresse e-mail *'}
          className={inputClass}
          style={inputStyle}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          maxLength={120}
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder={footerConfig?.formCompanyPlaceholder || 'Entreprise (optionnel)'}
          className={inputClass}
          style={inputStyle}
        />
        <input
          type="text"
          maxLength={160}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={footerConfig?.formSubjectPlaceholder || 'Poste / Objet (optionnel)'}
          className={inputClass}
          style={inputStyle}
        />
      </div>

      <textarea
        required
        rows={4}
        maxLength={3000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={footerConfig?.formMessagePlaceholder || 'Votre message (opportunité, mission, entretien…)*'}
        className={
          isClassic
            ? 'w-full p-3.5 rounded-lg border border-[#DCE7F0] bg-[#FAFCFF] text-xs text-[#0B1F33] outline-none focus:border-[#0057B8] resize-y min-h-[96px]'
            : 'w-full p-3.5 text-sm outline-none resize-y min-h-[96px]'
        }
        style={inputStyle}
      />

      {error && (
        <div
          className={
            isClassic
              ? 'px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700'
              : 'px-3 py-2 text-xs text-red-500 border border-red-500/30 bg-red-500/10 rounded-lg'
          }
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="submit"
          disabled={submitting}
          className={
            isClassic
              ? 'h-10 px-5 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60'
              : 'h-10 px-5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap'
          }
          style={
            isClassic
              ? undefined
              : {
                  backgroundColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent-fg)',
                  borderRadius: roundedPill ? '9999px' : 'var(--pf-radius-sm)',
                }
          }
        >
          {submitting ? <Loader2 size={14} className="animate-spin" /> : <ArrowRight size={14} />}
          <span>{submitting ? 'Envoi…' : (footerConfig?.formSubmitLabel || 'Envoyer le message')}</span>
        </button>

        <span
          className={
            isClassic
              ? 'text-[10.5px] text-[#64748B] inline-flex items-center gap-1'
              : 'text-[10.5px] inline-flex items-center gap-1 opacity-75'
          }
          style={isClassic ? undefined : { color: 'var(--pf-muted)' }}
        >
          <ShieldCheck size={12} />
          <span>{footerConfig?.formSecurityNote || 'Protégé contre le spam'}</span>
        </span>
      </div>
    </form>
  );
}
