import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Globe, Mail, MapPin, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import { INITIAL_CV_DOCUMENT } from '../../data/defaultData';
import { CV_TEMPLATES, DEFAULT_CV_TEMPLATE } from '../../data/cvTemplates';
import { CVRenderer } from '../renderers/CVRenderer';

const COMPARISON_ROWS = [
  {
    label: 'Pour quoi faire',
    pdf: "Postuler par e-mail ou sur un site d'emploi, imprimer",
    online: 'Partager sur LinkedIn, par QR code ou dans votre signature e-mail',
  },
  {
    label: 'Format',
    pdf: 'Document A4, lisible par les logiciels de recrutement',
    online: 'Page web à votre nom, adaptée au mobile',
  },
  {
    label: 'Contenu',
    pdf: 'Texte et photo',
    online: 'Photos, vidéos, réalisations, formulaire de contact',
  },
  {
    label: 'Mise à jour',
    pdf: 'Un nouveau fichier à télécharger',
    online: 'Toujours à jour, le lien reste le même',
  },
  {
    label: 'Statistiques',
    pdf: 'Non',
    online: 'Nombre de vues et de messages reçus',
  },
  {
    label: 'Prix',
    pdf: 'Gratuit (export PDF A4 inclus)',
    online: 'Gratuit',
  },
];

export function FormatComparisonSection() {
  const { activeCv, openStudioTab, openDashboardTab, notify } = useWemantche();
  const [showOnlineModal, setShowOnlineModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const showcaseTemplate =
    CV_TEMPLATES.find((t) => t.id === 'jonathan-navy') || DEFAULT_CV_TEMPLATE;
  const previewDoc = {
    ...INITIAL_CV_DOCUMENT,
    ...activeCv,
    templateId: showcaseTemplate.id,
    accentOverride: undefined,
  };
  const nexusTemplate = showcaseTemplate;

  const slug = (activeCv.personal.fullName || 'koffi-mensah')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const onlineUrl = `https://wemantche.cv/${slug || 'profil'}`;

  const handleCopyOnlineLink = async () => {
    try {
      await navigator.clipboard.writeText(onlineUrl);
      setCopiedLink(true);
      notify('Lien du CV en ligne copié dans le presse-papiers.', 'success');
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      notify('Copiez le lien affiché : ' + onlineUrl, 'info');
    }
  };

  const initials = (activeCv.personal.fullName || 'KM')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  return (
    <section className="py-16 lg:py-24 bg-white border-b border-[#DCE7F0]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Top 2 Format Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: CV PDF */}
          <article className="bg-white rounded-2xl border border-[#DCE7F0] p-5 sm:p-6 flex flex-col items-center text-center shadow-[0_8px_28px_rgba(11,31,51,0.04)]">
            <div className="w-full h-48 rounded-xl bg-[#EEF2F6] border border-[#DCE7F0]/70 overflow-hidden flex items-start justify-center pt-4 px-6 mb-5">
              <div className="w-[154px] h-[200px] overflow-hidden rounded-t-md shadow-[0_10px_28px_rgba(11,31,51,0.16)] bg-white border border-[#DCE7F0] pointer-events-none select-none">
                <div className="w-[465px] origin-top-left scale-[0.331]">
                  <CVRenderer doc={previewDoc} templateOverride={nexusTemplate} />
                </div>
              </div>
            </div>

            <h3 className="text-xl font-extrabold text-[#0B1F33] tracking-tight">
              CV PDF
            </h3>
            <p className="text-xs sm:text-sm text-[#5B7083] mt-1.5 mb-5">
              Le format attendu pour postuler.
            </p>
            <button
              type="button"
              onClick={() => openStudioTab('editor')}
              className="px-6 py-2.5 rounded-full bg-[#2E5BFF] hover:bg-[#0057B8] text-white text-xs sm:text-sm font-semibold shadow-[0_8px_20px_rgba(46,91,255,0.26)] hover:-translate-y-0.5 transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5BFF]"
            >
              Créer mon CV PDF
            </button>
          </article>

          {/* Card 2: CV en ligne */}
          <article className="bg-white rounded-2xl border border-[#DCE7F0] p-5 sm:p-6 flex flex-col items-center text-center shadow-[0_8px_28px_rgba(11,31,51,0.04)]">
            <div className="w-full h-48 rounded-xl bg-[#EEF2F6] border border-[#DCE7F0]/70 overflow-hidden flex items-start justify-center pt-4 px-6 mb-5">
              {/* Mobile Web CV Preview Frame */}
              <div
                aria-hidden="true"
                className="w-[116px] h-[200px] rounded-t-[20px] border-[4px] border-b-0 border-[#111827] bg-white shadow-[0_12px_28px_rgba(11,31,51,0.18)] overflow-hidden flex flex-col pointer-events-none select-none"
              >
                <div className="bg-[#5A6E36] text-white px-2.5 pt-3 pb-2.5 text-center space-y-1">
                  <div className="mx-auto w-9 h-9 rounded-full bg-white/20 border border-white/60 overflow-hidden flex items-center justify-center text-[10px] font-bold">
                    {activeCv.personal.photoDataUrl ? (
                      <img
                        src={activeCv.personal.photoDataUrl}
                        alt=""
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      initials
                    )}
                  </div>
                  <div className="text-[8.5px] font-bold leading-tight truncate">
                    {activeCv.personal.fullName || 'Koffi Mensah'}
                  </div>
                  <div className="text-[6.5px] text-white/85 leading-tight truncate">
                    {activeCv.personal.title || 'Ingénieur Logiciel'}
                  </div>
                  <div className="flex items-center justify-center gap-1 pt-0.5 opacity-85">
                    <span className="w-2 h-2 rounded-full bg-white/30 inline-block" />
                    <span className="w-2 h-2 rounded-full bg-white/30 inline-block" />
                  </div>
                </div>
                <div className="p-2.5 text-left space-y-1 flex-1 bg-white">
                  <div className="text-[7.5px] font-extrabold text-[#0B1F33]">
                    À propos de moi
                  </div>
                  <div className="space-y-1">
                    <div className="h-1 w-full rounded-full bg-[#DCE7F0]" />
                    <div className="h-1 w-11/12 rounded-full bg-[#DCE7F0]" />
                    <div className="h-1 w-10/12 rounded-full bg-[#DCE7F0]" />
                    <div className="h-1 w-4/5 rounded-full bg-[#DCE7F0]" />
                  </div>
                </div>
              </div>
            </div>

            <h3 className="text-xl font-extrabold text-[#0B1F33] tracking-tight">
              CV en ligne
            </h3>
            <p className="text-xs sm:text-sm text-[#5B7083] mt-1.5 mb-5">
              Le format idéal pour vous faire connaître.
            </p>
            <button
              type="button"
              onClick={() => setShowOnlineModal(true)}
              className="px-6 py-2.5 rounded-full bg-[#2E5BFF] hover:bg-[#0057B8] text-white text-xs sm:text-sm font-semibold shadow-[0_8px_20px_rgba(46,91,255,0.26)] hover:-translate-y-0.5 transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5BFF]"
            >
              Créer mon CV en ligne
            </button>
          </article>
        </div>

        {/* Comparison Table */}
        <div className="rounded-2xl border border-[#DCE7F0] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-[#DCE7F0]">
                  <th className="w-[22%] py-3.5 px-5 text-xs font-semibold text-[#5B7083] bg-white">
                    <span className="sr-only">Critère</span>
                  </th>
                  <th className="w-[39%] py-3.5 px-5 text-xs sm:text-sm font-bold text-[#0B1F33] bg-[#F4F7FB]">
                    CV PDF
                  </th>
                  <th className="w-[39%] py-3.5 px-5 text-xs sm:text-sm font-bold text-[#0B1F33] bg-[#F4F7FB]">
                    CV en ligne
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7F0] text-xs sm:text-[13px] leading-relaxed">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.label} className="hover:bg-[#F9FBFE] transition-colors">
                    <th
                      scope="row"
                      className="py-3.5 px-5 font-bold text-[#0B1F33] align-top whitespace-nowrap"
                    >
                      {row.label}
                    </th>
                    <td className="py-3.5 px-5 text-[#334155] align-top">{row.pdf}</td>
                    <td className="py-3.5 px-5 text-[#334155] align-top">{row.online}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom Guidance Copy */}
        <div className="max-w-4xl mx-auto pt-2 space-y-3 text-left">
          <h3 className="text-lg sm:text-xl font-extrabold text-[#0B1F33] tracking-tight">
            Quel format envoyer à un recruteur ?
          </h3>
          <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
            Pour répondre à une offre d&apos;emploi, envoyez votre{' '}
            <strong className="font-bold text-[#0B1F33]">CV en PDF</strong> : c&apos;est le
            format que demandent la plupart des recruteurs et des sites d&apos;emploi, et sa
            mise en page ne bouge pas d&apos;un écran à l&apos;autre.
          </p>
          <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
            Ajoutez le lien de votre{' '}
            <strong className="font-bold text-[#0B1F33]">CV en ligne</strong> dans votre
            e-mail, votre signature ou votre profil LinkedIn : le recruteur y découvre vos
            réalisations, et vous voyez combien de fois votre CV a été consulté. Les deux
            formats se complètent. Le détail des offres est sur la page{' '}
            <button
              type="button"
              onClick={() => openDashboardTab('credits')}
              className="text-[#2E5BFF] hover:text-[#0057B8] underline underline-offset-2 font-medium cursor-pointer"
            >
              tarifs
            </button>
            .
          </p>
        </div>
      </div>

      {/* Interactive Online CV Preview Modal */}
      <AnimatePresence>
        {showOnlineModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowOnlineModal(false)}
            className="fixed inset-0 z-50 bg-[#0B1F33]/55 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl border border-[#DCE7F0] max-w-md w-full overflow-hidden shadow-2xl"
            >
              <div className="px-5 py-4 border-b border-[#DCE7F0] flex items-center justify-between gap-3 bg-[#F4F8FC]">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe size={16} className="text-[#2E5BFF] shrink-0" />
                  <h4 className="text-sm font-bold text-[#0B1F33] truncate">
                    Aperçu de votre CV en ligne
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOnlineModal(false)}
                  aria-label="Fermer"
                  className="p-1.5 rounded-lg text-[#5B7083] hover:bg-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                {/* Shareable URL Box */}
                <div className="p-2.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[#0B1F33] truncate">
                    {onlineUrl}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyOnlineLink}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE7F0] hover:border-[#0057B8] text-[11px] font-semibold text-[#0057B8] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedLink ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedLink ? 'Copié' : 'Copier'}</span>
                  </button>
                </div>

                {/* Live Mobile Web Profile Card */}
                <div className="rounded-2xl border border-[#DCE7F0] overflow-hidden shadow-xs">
                  <div className="bg-gradient-to-br from-[#0B1F33] to-[#0057B8] text-white p-5 text-center space-y-2">
                    <div className="mx-auto w-14 h-14 rounded-full bg-white/15 border-2 border-white/70 overflow-hidden flex items-center justify-center text-sm font-bold">
                      {activeCv.personal.photoDataUrl ? (
                        <img
                          src={activeCv.personal.photoDataUrl}
                          alt={activeCv.personal.fullName}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        initials
                      )}
                    </div>
                    <div>
                      <div className="text-base font-bold">
                        {activeCv.personal.fullName || 'Koffi Mensah'}
                      </div>
                      <div className="text-xs text-white/85">
                        {activeCv.personal.title}
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-center gap-3 pt-1 text-[11px] text-white/80">
                      {activeCv.personal.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={11} />
                          {activeCv.personal.location}
                        </span>
                      )}
                      {activeCv.personal.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail size={11} />
                          {activeCv.personal.email}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4 space-y-3 bg-white text-left">
                    <div>
                      <div className="text-xs font-bold text-[#0B1F33] mb-1">
                        À propos de moi
                      </div>
                      <p className="text-xs text-[#5B7083] leading-relaxed">
                        {activeCv.personal.summary}
                      </p>
                    </div>
                    {activeCv.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {activeCv.skills.slice(0, 6).map((sk) => (
                          <span
                            key={sk.id}
                            className="px-2 py-0.5 rounded-full bg-[#F4F8FC] border border-[#DCE7F0] text-[11px] font-medium text-[#0B1F33]"
                          >
                            {sk.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowOnlineModal(false);
                      openStudioTab('editor');
                    }}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#2E5BFF] hover:bg-[#0057B8] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles size={13} />
                    <span>Modifier mon contenu dans le Studio</span>
                    <ExternalLink size={12} />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
