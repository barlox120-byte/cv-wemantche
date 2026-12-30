import React from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  Globe,
  Mail,
  MessageCircle,
  PenTool,
} from 'lucide-react';
import { useWemantche } from '../context/WemantcheContext';

export function Footer() {
  const { route, setRoute, openStudioTab, openDashboardTab } = useWemantche();

  const scrollToFaq = () => {
    if (route !== 'home') {
      setRoute('home');
      setTimeout(() => {
        document
          .getElementById('faq')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
      return;
    }
    document
      .getElementById('faq')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openLegal = () => {
    setRoute('legal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer
      id="contact"
      className="no-print bg-white px-3 sm:px-5 lg:px-8 pt-6 pb-8"
    >
      <div
        className="relative max-w-[1360px] mx-auto rounded-[28px] sm:rounded-[34px] overflow-hidden text-white shadow-[0_28px_70px_rgba(8,42,115,0.24)]"
        style={{
          backgroundImage: [
            'radial-gradient(58% 65% at 50% 0%, rgba(45, 118, 255, 0.35) 0%, transparent 72%)',
            'radial-gradient(45% 55% at 92% 88%, rgba(28, 86, 214, 0.45) 0%, transparent 70%)',
            'linear-gradient(135deg, #0B56A4 0%, #1D4ED8 50%, #082A73 100%)',
          ].join(', '),
        }}
      >
        {/* TOP HEADER BAR */}
        <div className="px-4 sm:px-10 lg:px-12 py-4 sm:py-5 border-b border-white/15 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <span className="px-2.5 py-0.5 rounded-full bg-[#059669] text-white text-[10px] font-extrabold tracking-wide uppercase">
              3 PÔLES
            </span>
            <span className="text-[12px] sm:text-[13.5px] font-bold text-white whitespace-nowrap">
              Nos pôles
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setRoute('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white shrink-0"
          >
            <span className="w-8 h-8 rounded-xl bg-white p-0.5 flex items-center justify-center shadow-sm shrink-0">
              <img
                src="/images/wemantche-logo.jpg"
                alt="Wemantche"
                width={28}
                height={28}
                loading="lazy"
                decoding="async"
                className="w-full h-full rounded-[9px] object-cover"
                referrerPolicy="no-referrer"
              />
            </span>
            <span className="font-display text-[17px] font-extrabold tracking-tight uppercase text-white hidden sm:inline">
              WEMANTCHE
            </span>
          </button>

          <a
            href="https://wa.me/2290149489871"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Contacter Wemantche sur WhatsApp"
            className="w-10 h-10 rounded-full bg-white text-[#0B56A4] hover:bg-[#E7F0FF] flex items-center justify-center shadow-sm transition-transform hover:scale-105 shrink-0"
          >
            <MessageCircle size={18} strokeWidth={2.2} />
          </a>
        </div>

        {/* MIDDLE 3-COLUMN CONTENT */}
        <div className="px-5 sm:px-10 lg:px-12 pt-8 pb-6 sm:pt-12 sm:pb-10 grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10 lg:gap-12">
          {/* Column 1: Nos 3 pôles */}
          <div className="space-y-4">
            <span className="inline-block px-3.5 py-1 rounded-full bg-white text-[#0B56A4] text-[11px] font-bold">
              Nos 3 pôles
            </span>
            <div className="space-y-1.5 flex flex-col items-start">
              <a
                href="https://wemantche.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[18px] sm:text-[20px] font-extrabold tracking-[-0.02em] text-white hover:text-white/85 transition-colors"
              >
                <span>Wemantche Rédaction</span>
                <ArrowUpRight size={17} strokeWidth={2.4} className="opacity-85" />
              </a>
              <button
                type="button"
                onClick={() => openStudioTab('editor')}
                className="text-[18px] sm:text-[20px] font-extrabold tracking-[-0.02em] text-white hover:text-white/85 transition-colors cursor-pointer text-left"
              >
                Wemantche CV
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoute('talents');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-[18px] sm:text-[20px] font-extrabold tracking-[-0.02em] text-white hover:text-white/85 transition-colors cursor-pointer text-left"
              >
                Annuaire Talents
              </button>
              <a
                href="https://wa.me/2290149489871?text=Bonjour%20Wemantche%2C%20je%20souhaite%20un%20devis."
                target="_blank"
                rel="noopener noreferrer"
                className="text-[18px] sm:text-[20px] font-extrabold tracking-[-0.02em] text-white hover:text-white/85 transition-colors"
              >
                Wemantche Devis
              </a>
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => openDashboardTab('credits')}
                className="text-[13px] font-semibold text-white/90 hover:text-white underline underline-offset-4 decoration-white/60 hover:decoration-white transition-colors cursor-pointer"
              >
                Tarifs fixes &amp; Pass (dès 1 000 FCFA)
              </button>
            </div>
          </div>

          {/* Column 2: Bureau & zones */}
          <div className="space-y-4">
            <span className="inline-block px-3.5 py-1 rounded-full bg-white text-[#0B56A4] text-[11px] font-bold">
              Bureau &amp; zones
            </span>
            <div className="space-y-1 text-[18px] sm:text-[20px] font-extrabold tracking-[-0.02em] leading-snug text-white">
              <p>Cotonou, Bénin</p>
              <p>Afrique de l&apos;Ouest &amp; Monde</p>
            </div>
            <p className="text-[12px] text-white/80 leading-relaxed max-w-xs">
              Bénin (Cotonou, Abomey-Calavi, Porto-Novo) · Côte d&apos;Ivoire ·
              Sénégal · Togo · Burkina Faso · Mali · International
            </p>
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => openStudioTab('editor')}
                className="text-[13px] font-semibold text-white underline underline-offset-4 decoration-white/70 hover:decoration-white transition-colors cursor-pointer"
              >
                Méthode &amp; livraison 24h–48h
              </button>
            </div>
          </div>

          {/* Column 3: Contact direct */}
          <div className="space-y-4">
            <span className="inline-block px-3.5 py-1 rounded-full bg-white text-[#0B56A4] text-[11px] font-bold">
              Contact direct
            </span>
            <div className="space-y-1 flex flex-col items-start">
              <a
                href="mailto:contact@wemantche.com"
                className="text-[18px] sm:text-[20px] font-extrabold tracking-[-0.02em] text-white hover:text-white/85 transition-colors break-all sm:break-normal"
              >
                contact@wemantche.com
              </a>
              <a
                href="https://wa.me/2290149489871"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[18px] sm:text-[20px] font-extrabold tracking-[-0.02em] text-white hover:text-white/85 transition-colors"
              >
                Écrire sur WhatsApp*
              </a>
            </div>
            <p className="text-[12px] text-white/80 font-mono tabular-nums">
              *+229 01 49 48 98 71 · Réponse sous 24h, 7j/7.
            </p>

            {/* Working contact icons + bilingual WhatsApp support */}
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <a
                href="https://wa.me/2290149489871"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="w-9 h-9 rounded-xl bg-white text-[#0B56A4] hover:bg-[#E7F0FF] flex items-center justify-center transition-transform hover:-translate-y-0.5"
              >
                <MessageCircle size={16} strokeWidth={2.2} />
              </a>
              <a
                href="mailto:contact@wemantche.com"
                aria-label="E-mail"
                className="w-9 h-9 rounded-xl bg-white text-[#0B56A4] hover:bg-[#E7F0FF] flex items-center justify-center transition-transform hover:-translate-y-0.5"
              >
                <Mail size={16} strokeWidth={2.2} />
              </a>
              <a
                href="https://wemantche.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Site web Wemantche"
                className="w-9 h-9 rounded-xl bg-white text-[#0B56A4] hover:bg-[#E7F0FF] flex items-center justify-center transition-transform hover:-translate-y-0.5"
              >
                <Globe size={16} strokeWidth={2.2} />
              </a>
              <a
                href="https://wa.me/2290149489871?text=Hello%20Wemantche%2C%20I%20would%20like%20assistance."
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-xl border border-white/40 hover:border-white bg-white/5 hover:bg-white/15 text-white text-[11px] font-bold tracking-wide transition-colors inline-flex items-center whitespace-nowrap"
              >
                Support FR / EN
              </a>
            </div>
          </div>
        </div>

        {/* GIANT "wemantche" WORDMARK + FLOATING BADGES */}
        <div className="relative px-4 sm:px-8 pt-4 sm:pt-10 pb-7 sm:pb-16 flex flex-col items-center justify-end overflow-hidden select-none">
          {/* Top-left floating sky-blue 24-48h circle */}
          <div
            aria-hidden="true"
            className="hidden sm:flex flex-col items-center justify-center w-16 h-16 md:w-18 md:h-18 rounded-full bg-[#38BDF8] text-[#050A38] border-2 border-white shadow-[0_12px_28px_rgba(3,13,43,0.32)] absolute left-[24%] top-[8%] rotate-[-4deg] z-20"
          >
            <Clock size={16} strokeWidth={2.4} />
            <span className="text-[11px] font-extrabold leading-tight font-mono tabular-nums mt-0.5">
              24–48h
            </span>
          </div>

          {/* Top-right floating dark navy Rédaction pill */}
          <div
            aria-hidden="true"
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#050A38] text-white border-2 border-white/80 shadow-[0_12px_28px_rgba(3,13,43,0.36)] absolute right-[18%] top-[10%] rotate-[6deg] z-20 text-[12px] font-bold"
          >
            <PenTool size={13} strokeWidth={2.2} className="text-[#9EC5FF]" />
            <span>Rédaction</span>
          </div>

          {/* Main giant lowercase wordmark */}
          <div className="relative w-full text-center leading-none">
            <span
              className="font-display font-extrabold tracking-[-0.045em] text-white/95 block leading-[0.86]"
              style={{ fontSize: 'clamp(3.15rem, 13.8vw, 11.2rem)' }}
            >
              wemantche
            </span>

            {/* Floating rotated white logo mark on left edge of "w" */}
            <div
              aria-hidden="true"
              className="hidden sm:flex items-center justify-center w-12 h-12 md:w-15 md:h-15 rounded-2xl bg-white p-1.5 border-2 border-[#050A38] shadow-[0_12px_26px_rgba(3,13,43,0.30)] absolute left-[6%] bottom-[16%] -rotate-[10deg] z-20"
            >
              <img
                src="/images/wemantche-logo.jpg"
                alt=""
                className="w-full h-full rounded-lg object-cover"
                referrerPolicy="no-referrer"
              />
            </div>

            {/* Center floating green "CV ATS" pill */}
            <div
              aria-hidden="true"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#059669] text-white border-2 border-white shadow-[0_12px_28px_rgba(3,13,43,0.34)] absolute left-[42%] bottom-[26%] -rotate-[9deg] z-20 text-[12px] md:text-[13px] font-extrabold"
            >
              <Check size={14} strokeWidth={3} />
              <span>CV ATS</span>
            </div>

            {/* Right floating pale-blue "Portfolio web" pill */}
            <div
              aria-hidden="true"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#DBEAFE] text-[#082A73] border-2 border-white shadow-[0_12px_28px_rgba(3,13,43,0.32)] absolute right-[6%] bottom-[14%] -rotate-[6deg] z-20 text-[12px] md:text-[13px] font-extrabold"
            >
              <Globe size={13} strokeWidth={2.4} />
              <span>Portfolio web</span>
            </div>
          </div>
        </div>

        {/* BOTTOM CORNERS BAR */}
        <div className="relative z-20 px-4 sm:px-7 pb-5 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <button
              type="button"
              onClick={scrollToFaq}
              className="px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/24 border border-white/15 text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={openLegal}
              className="px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/24 border border-white/15 text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Mentions légales · CGV · Confidentialité
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2 text-center">
            <a
              href="https://cyprienmevi.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-1.5 rounded-full bg-white/20 hover:bg-white/30 border border-white/30 text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1.5"
            >
              <span>Site créé avec MEVI Cyprien par collaboration avec WEMANTCHE</span>
            </a>
            <div className="px-4 py-1.5 rounded-full bg-[#050A38] text-white text-[11px] font-semibold text-center max-w-full sm:whitespace-nowrap">
              © {new Date().getFullYear()} Agence WEMANTCHE. Tous droits réservés.
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
