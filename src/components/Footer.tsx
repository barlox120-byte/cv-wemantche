import React from 'react';
import {
  ArrowUpRight,
  Globe,
  Mail,
  MessageCircle,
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
      className="no-print bg-[#050A38] text-white border-t border-white/10"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-14 pb-10 space-y-12">
        {/* Top Row: Brand & Direct Channels */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-8 border-b border-white/12">
          <button
            type="button"
            onClick={() => {
              setRoute('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-3 cursor-pointer rounded-lg w-fit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <img
              src="/images/wemantche-logo.jpg"
              alt="Wemantche"
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="w-8 h-8 rounded-lg object-cover border border-white/20"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-white">
              Wemantche
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://wa.me/2290149489871"
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3.5 rounded-lg bg-white text-[#050A38] hover:bg-[#E7F0FF] text-[12.5px] font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <MessageCircle size={15} strokeWidth={1.75} />
              <span>WhatsApp</span>
            </a>
            <a
              href="mailto:contact@wemantche.com"
              className="h-9 px-3.5 rounded-lg border border-white/25 hover:border-white text-white text-[12.5px] font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Mail size={15} strokeWidth={1.75} />
              <span>contact@wemantche.com</span>
            </a>
          </div>
        </div>

        {/* Clean 3-Column Index */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {/* Column 1 */}
          <div className="space-y-4">
            <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-white/60 pb-2 border-b border-white/12">
              Services
            </h3>
            <ul className="space-y-2.5 text-[15px] font-semibold">
              <li>
                <a
                  href="https://wemantche.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-white hover:text-[#9EC5FF] transition-colors"
                >
                  <span>Wemantche Rédaction</span>
                  <ArrowUpRight size={15} strokeWidth={1.75} className="opacity-75" />
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openStudioTab('editor')}
                  className="text-white hover:text-[#9EC5FF] transition-colors cursor-pointer text-left"
                >
                  Studio CV A4
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setRoute('talents');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-white hover:text-[#9EC5FF] transition-colors cursor-pointer text-left"
                >
                  Annuaire Talents
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openDashboardTab('credits')}
                  className="text-white/80 hover:text-white text-[13.5px] font-medium transition-colors cursor-pointer text-left"
                >
                  Tarifs fixes et Pass (dès 1 000 FCFA)
                </button>
              </li>
            </ul>
          </div>

          {/* Column 2 */}
          <div className="space-y-4">
            <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-white/60 pb-2 border-b border-white/12">
              Présence
            </h3>
            <div className="space-y-2">
              <p className="text-[15px] font-semibold text-white">
                Cotonou, Bénin
              </p>
              <p className="text-[13.5px] text-white/75 leading-relaxed">
                Accompagnement en Afrique de l’Ouest et à l’international :
                Bénin, Côte d’Ivoire, Sénégal, Togo, Burkina Faso, Mali et
                diaspora francophone.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openStudioTab('editor')}
              className="text-[13px] font-medium text-[#9EC5FF] hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
            >
              Commencer un CV
            </button>
          </div>

          {/* Column 3 */}
          <div className="space-y-4">
            <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-white/60 pb-2 border-b border-white/12">
              Contact direct
            </h3>
            <div className="space-y-2 text-[13.5px] text-white/80">
              <p className="font-mono tabular-nums text-white font-medium">
                +229 01 49 48 98 71
              </p>
              <p>Réponse par e-mail ou WhatsApp en français et en anglais.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href="https://wemantche.com"
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded-lg border border-white/20 hover:border-white text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <Globe size={14} strokeWidth={1.75} />
                <span>wemantche.com</span>
              </a>
              <a
                href="https://wa.me/2290149489871?text=Hello%20Wemantche%2C%20I%20would%20like%20assistance."
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded-lg border border-white/20 hover:border-white text-white text-[12px] font-medium inline-flex items-center transition-colors"
              >
                Support FR / EN
              </a>
            </div>
          </div>
        </div>

        {/* Clean Typographic Wordmark (zero floating stickers) */}
        <div className="pt-4 border-t border-white/12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <span
              className="font-display font-extrabold tracking-[-0.04em] text-white/95 block leading-none select-none"
              style={{ fontSize: 'clamp(2.4rem, 7vw, 4.5rem)' }}
            >
              wemantche
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-white/75">
            <button
              type="button"
              onClick={scrollToFaq}
              className="hover:text-white transition-colors cursor-pointer"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={openLegal}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Mentions légales, CGV et confidentialité
            </button>
            <span className="text-white/55">
              © {new Date().getFullYear()} Agence Wemantche
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
