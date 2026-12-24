import React, { useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  FolderGit2,
  GraduationCap,
  Heart,
  Languages,
  Layers,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Trash2,
  Trophy,
  UserCircle,
  Users,
} from 'lucide-react';
import {
  CVDocument,
  CVExperience,
  CVSectionKey,
  CVTemplate,
} from '../../types/wemantche';
import { CV_TEMPLATES } from '../../data/cvTemplates';
import { apiUrl, parseApiJson, withUserGroqHeaders } from '../../utils/api';
import { StudioStructureManager } from './StudioStructureManager';
import { useWemantche } from '../../context/WemantcheContext';
import { formatAiActionDelta } from '../../utils/aiCreditPricing';
import {
  formatTemplatePriceCredits,
  getEffectiveTemplatePriceCredits,
  isTemplateUnlockedForUser,
} from '../../utils/templatePricing';
import { UnlockTemplateModal } from '../modals/UnlockTemplateModal';

export type WorkbenchTab =
  | 'profil'
  | 'experiences'
  | 'formation'
  | 'competences'
  | 'plus'
  | 'design';

interface StudioWorkbenchTabsProps {
  tab: WorkbenchTab;
  activeCv: CVDocument;
  setActiveCv: (updater: CVDocument | ((prev: CVDocument) => CVDocument)) => void;
  notify: (text: string, kind?: 'info' | 'success' | 'error') => void;
}

type ExperienceListKey = 'experiences' | 'internships' | 'volunteering';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';

const INPUT_BASE_CLS =
  'px-2.5 py-2 text-[13px] bg-white border border-[#DCE7F0] rounded-lg text-[#0B1F33] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0057B8] focus:ring-2 focus:ring-[#0057B8]/12 transition-colors';

const INPUT_CLS = `w-full ${INPUT_BASE_CLS}`;

const LABEL_CLS = 'block text-[11px] font-medium text-[#5B7083] mb-1';

const ACCENT_PRESETS = [
  { label: 'Cobalt Wemantche', hex: '#0057B8' },
  { label: 'Bleu Nuit', hex: '#162447' },
  { label: 'Bleu Marine', hex: '#1D3557' },
  { label: 'Bleu Direction', hex: '#12395B' },
  { label: 'Cyan IA', hex: '#00A8E8' },
  { label: 'Vert Émeraude', hex: '#15803D' },
  { label: 'Terracotta', hex: '#C84B24' },
  { label: 'Framboise', hex: '#E61E50' },
  { label: 'Or Bronze', hex: '#C9924A' },
  { label: 'Ambre Doré', hex: '#D98218' },
  { label: 'Anthracite', hex: '#333333' },
  { label: 'Expresso', hex: '#3E2A1E' },
];

function TemplateMiniPreview({ tpl }: { tpl: CVTemplate }) {
  const asideW = Math.min(44, Math.max(28, tpl.vars?.asideW || 34));
  const isRightAside =
    tpl.id.includes('right') || tpl.layout === 'sam-monochrome';
  const sideBg = tpl.vars?.side || '#1D3557';
  const pageBg = tpl.vars?.page || '#FFFFFF';
  const accent = tpl.vars?.accent || tpl.color.hex;
  const sideFg = tpl.vars?.sideFg || '#FFFFFF';

  return (
    <div
      className="h-[74px] w-full relative overflow-hidden flex border-b border-[#DCE7F0]/80"
      style={{ backgroundColor: pageBg }}
      aria-hidden="true"
    >
      {/* Left or Right Sidebar silhouette */}
      <div
        className={`h-full flex flex-col gap-1 p-1.5 ${
          isRightAside ? 'order-2' : 'order-1'
        }`}
        style={{ width: `${asideW}%`, backgroundColor: sideBg }}
      >
        {tpl.photo && (
          <div
            className="w-4 h-4 rounded-full mx-auto shrink-0 border"
            style={{
              backgroundColor: sideFg === '#FFFFFF' ? 'rgba(255,255,255,0.28)' : 'rgba(11,31,51,0.14)',
              borderColor: accent,
            }}
          />
        )}
        <div
          className="h-[2.5px] rounded-full w-4/5 mx-auto opacity-80"
          style={{ backgroundColor: accent }}
        />
        <div
          className="h-[2px] rounded-full w-full opacity-40"
          style={{ backgroundColor: sideFg }}
        />
        <div
          className="h-[2px] rounded-full w-3/4 opacity-35"
          style={{ backgroundColor: sideFg }}
        />
        <div
          className="h-[2px] rounded-full w-5/6 opacity-30 mt-auto"
          style={{ backgroundColor: sideFg }}
        />
      </div>

      {/* Main Content silhouette */}
      <div
        className={`flex-1 h-full p-1.5 flex flex-col gap-1 ${
          isRightAside ? 'order-1' : 'order-2'
        }`}
      >
        <div
          className="h-[4px] rounded-sm w-4/5"
          style={{ backgroundColor: accent }}
        />
        <div className="h-[2px] rounded-full w-1/2 bg-[#94A3B8]/55" />
        <div className="mt-1 space-y-[3px]">
          <div className="h-[2px] rounded-full w-full bg-[#CBD5E1]" />
          <div className="h-[2px] rounded-full w-5/6 bg-[#CBD5E1]" />
          <div className="h-[2px] rounded-full w-4/6 bg-[#CBD5E1]" />
        </div>
        <div
          className="h-[2px] rounded-full w-1/3 mt-1 opacity-75"
          style={{ backgroundColor: accent }}
        />
        <div className="space-y-[3px]">
          <div className="h-[2px] rounded-full w-full bg-[#CBD5E1]/90" />
          <div className="h-[2px] rounded-full w-3/4 bg-[#CBD5E1]/90" />
        </div>
      </div>
    </div>
  );
}

export function StudioWorkbenchTabs({
  tab,
  activeCv,
  setActiveCv,
  notify,
}: StudioWorkbenchTabsProps) {
  const [enhancingKey, setEnhancingKey] = useState<string | null>(null);
  const [newSkill, setNewSkill] = useState('');
  const [newInterest, setNewInterest] = useState('');
  const [newAchievement, setNewAchievement] = useState('');
  const [newPublication, setNewPublication] = useState('');
  const [openPlusSection, setOpenPlusSection] = useState<
    | 'references'
    | 'projects'
    | 'certifications'
    | 'internships'
    | 'volunteering'
    | 'achievements'
    | 'publications'
  >('references');
  const {
    ensureCredits,
    spendCredits,
    getAiActionCost,
    user,
    templatePrices,
    unlockedTemplateIds,
    hasActivePass,
    subscriptionEntitlements,
  } = useWemantche();
  const isAdmin = user?.role === 'administrateur';
  const [showStructure, setShowStructure] = useState(false);
  const [unlockTarget, setUnlockTarget] = useState<CVTemplate | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const currentTemplate =
    CV_TEMPLATES.find((t) => t.id === activeCv.templateId) || CV_TEMPLATES[0];

  const ensureSectionVisible = (
    prev: CVDocument,
    key: CVSectionKey
  ): CVDocument => {
    const order = prev.sectionOrder.includes(key)
      ? prev.sectionOrder
      : [...prev.sectionOrder, key];
    const hidden = prev.hiddenSections.filter((s) => s !== key);
    return { ...prev, sectionOrder: order, hiddenSections: hidden };
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 480;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setActiveCv((prev) => ({
            ...prev,
            personal: { ...prev.personal, photoDataUrl: dataUrl },
          }));
          notify('Photo optimisée et ajoutée au CV.', 'success');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleEnhanceSummary = async () => {
    const text = activeCv.personal.summary?.trim();
    if (!text) {
      notify('Écrivez quelques lignes de présentation avant de lancer l’IA.', 'error');
      return;
    }
    const bulletCost = getAiActionCost('ai_bullet_enhance');
    if (!ensureCredits(bulletCost, 'Reformulation résumé IA')) {
      return;
    }
    setEnhancingKey('summary');
    try {
      const res = await fetch(apiUrl('/api/ai/enhance-bullet'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          text,
          role: activeCv.personal.title || 'Profil professionnel',
        }),
      });
      const data = await parseApiJson<{ enhancedText?: string }>(
        res,
        'Erreur serveur'
      );
      if (data.enhancedText) {
        spendCredits(bulletCost, 'Studio simple · Reformulation résumé IA', 'ai_bullet_enhance');
        setActiveCv((prev) => ({
          ...prev,
          personal: { ...prev.personal, summary: data.enhancedText || text },
        }));
        notify(`Résumé professionnel reformulé par IA (${formatAiActionDelta(bulletCost)}).`, 'success');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Erreur IA', 'error');
    } finally {
      setEnhancingKey(null);
    }
  };

  const handleEnhanceListItem = async (
    listKey: ExperienceListKey,
    item: CVExperience
  ) => {
    if (!item.description.trim()) {
      notify('Saisissez une description avant de lancer l’amélioration.', 'error');
      return;
    }
    const bulletCost = getAiActionCost('ai_bullet_enhance');
    if (!ensureCredits(bulletCost, 'Reformulation expérience IA')) {
      return;
    }
    const token = `${listKey}:${item.id}`;
    setEnhancingKey(token);
    try {
      const res = await fetch(apiUrl('/api/ai/enhance-bullet'), {
        method: 'POST',
        headers: withUserGroqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ text: item.description, role: item.role }),
      });
      const data = await parseApiJson<{ enhancedText?: string }>(
        res,
        'Erreur serveur'
      );
      if (data.enhancedText) {
        spendCredits(bulletCost, 'Studio simple · Reformulation expérience IA', 'ai_bullet_enhance');
        setActiveCv((prev) => ({
          ...prev,
          [listKey]: prev[listKey].map((x) =>
            x.id === item.id ? { ...x, description: data.enhancedText } : x
          ),
        }));
        notify(`Description reformulée avec verbes d’action (${formatAiActionDelta(bulletCost)}).`, 'success');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Erreur IA', 'error');
    } finally {
      setEnhancingKey(null);
    }
  };

  const addSkill = () => {
    const val = newSkill.trim();
    if (!val) return;
    setActiveCv((prev) => {
      const updated = ensureSectionVisible(prev, 'skills');
      return {
        ...updated,
        skills: [...updated.skills, { id: `sk_${Date.now()}`, name: val, level: 4 }],
      };
    });
    setNewSkill('');
  };

  const addInterest = () => {
    const val = newInterest.trim();
    if (!val) return;
    setActiveCv((prev) => {
      const updated = ensureSectionVisible(prev, 'interests');
      return {
        ...updated,
        interests: [...updated.interests, val],
      };
    });
    setNewInterest('');
  };

  const renderExperienceItems = (
    listKey: ExperienceListKey,
    defaultRole: string,
    defaultCompany: string,
    addLabel: string
  ) => {
    const items = activeCv[listKey];
    return (
      <div className="space-y-2.5">
        {items.length === 0 && (
          <p className="text-xs text-[#5B7083] py-1">
            Aucun élément renseigné pour le moment.
          </p>
        )}

        {items.map((exp, idx) => {
          const isLoading = enhancingKey === `${listKey}:${exp.id}`;
          return (
            <div
              key={exp.id}
              className="p-3 rounded-lg bg-white border border-[#DCE7F0] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#0057B8] truncate">
                  {exp.role || `${defaultRole} ${idx + 1}`}
                </span>
                <button
                  type="button"
                  aria-label="Supprimer cet élément"
                  onClick={() =>
                    setActiveCv((prev) => ({
                      ...prev,
                      [listKey]: prev[listKey].filter((x) => x.id !== exp.id),
                    }))
                  }
                  className="w-6 h-6 rounded-md bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <Trash2 size={12} />
                </button>
              </div>

              <div>
                <label className={LABEL_CLS}>Poste / Rôle</label>
                <input
                  type="text"
                  value={exp.role}
                  placeholder={defaultRole}
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      [listKey]: prev[listKey].map((x) =>
                        x.id === exp.id ? { ...x, role: e.target.value } : x
                      ),
                    }))
                  }
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={LABEL_CLS}>Organisation</label>
                  <input
                    type="text"
                    value={exp.company}
                    placeholder={defaultCompany}
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        [listKey]: prev[listKey].map((x) =>
                          x.id === exp.id ? { ...x, company: e.target.value } : x
                        ),
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Période</label>
                  <input
                    type="text"
                    value={exp.period}
                    placeholder="2023 – Présent"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        [listKey]: prev[listKey].map((x) =>
                          x.id === exp.id ? { ...x, period: e.target.value } : x
                        ),
                      }))
                    }
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-medium text-[#5B7083]">
                    Missions &amp; résultats
                  </label>
                  <button
                    type="button"
                    onClick={() => handleEnhanceListItem(listKey, exp)}
                    disabled={isLoading}
                    className={`px-2 py-0.5 text-[11px] font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-md inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
                  >
                    {isLoading ? (
                      <RefreshCw size={10} className="animate-spin" />
                    ) : (
                      <SlidersHorizontal size={10} />
                    )}
                    <span>Améliorer IA</span>
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={exp.description}
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      [listKey]: prev[listKey].map((x) =>
                        x.id === exp.id
                          ? { ...x, description: e.target.value }
                          : x
                      ),
                    }))
                  }
                  className={`${INPUT_CLS} resize-y`}
                />
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() =>
            setActiveCv((prev) => {
              const updated = ensureSectionVisible(prev, listKey);
              return {
                ...updated,
                [listKey]: [
                  ...updated[listKey],
                  {
                    id: `${listKey}_${Date.now()}`,
                    role: defaultRole,
                    company: defaultCompany,
                    period: '2024 – Présent',
                    description:
                      'Responsabilités clés et résultats mesurables.',
                  },
                ],
              };
            })
          }
          className={`w-full py-2 rounded-lg border border-dashed border-[#0057B8]/40 bg-[#F4F8FC] hover:bg-[#EAF2F8] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <Plus size={13} />
          <span>{addLabel}</span>
        </button>
      </div>
    );
  };

  /* ── TAB 1 : PROFIL (Photo + Infos + Résumé + Langues) ── */
  if (tab === 'profil') {
    return (
      <div className="space-y-3">
        {/* Photo Upload Card (Signature circular dashed drop zone) */}
        <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#0B1F33]">
            <span className="inline-flex items-center gap-1.5">
              <Camera size={13} className="text-[#0057B8]" />
              <span>Photo de profil</span>
            </span>
            <span className="text-[11px] font-normal text-[#5B7083]">
              Optionnel
            </span>
          </div>
          <div className="flex items-center gap-3.5">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              aria-label="Ajouter ou changer la photo de profil"
              className={`relative w-[72px] h-[72px] rounded-full border-2 border-dashed border-[#0057B8]/40 bg-white hover:border-[#0057B8] flex flex-col items-center justify-center gap-0.5 overflow-hidden shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              {activeCv.personal.photoDataUrl ? (
                <img
                  src={activeCv.personal.photoDataUrl}
                  alt="Aperçu photo"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <>
                  <Camera size={16} className="text-[#0057B8]" />
                  <span className="text-[9.5px] font-semibold text-[#0057B8] leading-tight text-center">
                    Ajouter
                    <br />
                    photo
                  </span>
                </>
              )}
            </button>
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] text-[#5B7083] leading-relaxed">
                JPG ou PNG optimisé automatiquement pour les modèles avec portrait.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
                >
                  {activeCv.personal.photoDataUrl ? 'Remplacer' : 'Choisir un fichier'}
                </button>
                {activeCv.personal.photoDataUrl && (
                  <>
                    <span className="text-[#CBD5E1]" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveCv((prev) => ({
                          ...prev,
                          personal: {
                            ...prev.personal,
                            photoDataUrl: undefined,
                          },
                        }))
                      }
                      className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      Supprimer
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Infos personnelles */}
        <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
            <UserCircle size={13} className="text-[#0057B8]" />
            <span>Informations personnelles</span>
          </div>

          <div>
            <label className={LABEL_CLS}>Nom complet</label>
            <input
              type="text"
              value={activeCv.personal.fullName}
              placeholder="Ex. Jean Dupont"
              onChange={(e) =>
                setActiveCv((prev) => ({
                  ...prev,
                  personal: { ...prev.personal, fullName: e.target.value },
                }))
              }
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Titre / Poste visé</label>
            <input
              type="text"
              value={activeCv.personal.title}
              placeholder="Ex. Ingénieur Logiciel Full-Stack"
              onChange={(e) =>
                setActiveCv((prev) => ({
                  ...prev,
                  personal: { ...prev.personal, title: e.target.value },
                }))
              }
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={LABEL_CLS}>Email</label>
              <input
                type="email"
                value={activeCv.personal.email}
                placeholder="email@exemple.com"
                onChange={(e) =>
                  setActiveCv((prev) => ({
                    ...prev,
                    personal: { ...prev.personal, email: e.target.value },
                  }))
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Téléphone</label>
              <input
                type="text"
                value={activeCv.personal.phone}
                placeholder="+229 01…"
                onChange={(e) =>
                  setActiveCv((prev) => ({
                    ...prev,
                    personal: { ...prev.personal, phone: e.target.value },
                  }))
                }
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={LABEL_CLS}>Ville / Pays</label>
              <input
                type="text"
                value={activeCv.personal.location}
                placeholder="Cotonou, Bénin"
                onChange={(e) =>
                  setActiveCv((prev) => ({
                    ...prev,
                    personal: { ...prev.personal, location: e.target.value },
                  }))
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>LinkedIn</label>
              <input
                type="text"
                value={activeCv.personal.linkedin || ''}
                placeholder="linkedin.com/in/…"
                onChange={(e) =>
                  setActiveCv((prev) => ({
                    ...prev,
                    personal: { ...prev.personal, linkedin: e.target.value },
                  }))
                }
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Site web / Portfolio</label>
            <input
              type="text"
              value={activeCv.personal.website || ''}
              placeholder="https://monportfolio.org"
              onChange={(e) =>
                setActiveCv((prev) => ({
                  ...prev,
                  personal: { ...prev.personal, website: e.target.value },
                }))
              }
              className={INPUT_CLS}
            />
          </div>
        </div>

        {/* Profil / Résumé */}
        <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B1F33]">
              Profil / Résumé
            </span>
            <button
              type="button"
              onClick={handleEnhanceSummary}
              disabled={enhancingKey === 'summary'}
              className={`px-2 py-1 text-[11px] font-semibold text-[#0057B8] bg-white hover:bg-[#EAF2F8] border border-[#DCE7F0] rounded-md inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
            >
              {enhancingKey === 'summary' ? (
                <RefreshCw size={10} className="animate-spin" />
              ) : (
                <SlidersHorizontal size={10} />
              )}
              <span>Rédiger avec l&apos;IA</span>
            </button>
          </div>
          <textarea
            rows={4}
            value={activeCv.personal.summary}
            placeholder="Présentez-vous en quelques lignes percutantes…"
            onChange={(e) =>
              setActiveCv((prev) => ({
                ...prev,
                personal: { ...prev.personal, summary: e.target.value },
              }))
            }
            className={`${INPUT_CLS} resize-y`}
          />
        </div>

        {/* Langues */}
        <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
              <Languages size={13} className="text-[#0057B8]" />
              <span>Langues</span>
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
              {activeCv.languages.length}
            </span>
          </div>

          <div className="space-y-2">
            {activeCv.languages.map((lang) => (
              <div
                key={lang.id}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] items-center gap-1.5"
              >
                <input
                  type="text"
                  value={lang.name}
                  placeholder="Langue"
                  aria-label="Langue"
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      languages: prev.languages.map((l) =>
                        l.id === lang.id ? { ...l, name: e.target.value } : l
                      ),
                    }))
                  }
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  value={lang.level}
                  placeholder="Niveau"
                  aria-label="Niveau de langue"
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      languages: prev.languages.map((l) =>
                        l.id === lang.id ? { ...l, level: e.target.value } : l
                      ),
                    }))
                  }
                  className={INPUT_CLS}
                />
                <button
                  type="button"
                  aria-label="Supprimer cette langue"
                  onClick={() =>
                    setActiveCv((prev) => ({
                      ...prev,
                      languages: prev.languages.filter((l) => l.id !== lang.id),
                    }))
                  }
                  className="w-7 h-7 rounded-md bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setActiveCv((prev) => {
                const updated = ensureSectionVisible(prev, 'languages');
                return {
                  ...updated,
                  languages: [
                    ...updated.languages,
                    {
                      id: `lang_${Date.now()}`,
                      name: 'Anglais',
                      level: 'Courant (C1)',
                    },
                  ],
                };
              })
            }
            className={`w-full py-2 rounded-lg border border-dashed border-[#0057B8]/40 bg-white hover:bg-[#EAF2F8] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Plus size={13} />
            <span>Ajouter une langue</span>
          </button>
        </div>
      </div>
    );
  }

  /* ── TAB 2 : EXPÉRIENCES ── */
  if (tab === 'experiences') {
    return (
      <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
            <Briefcase size={13} className="text-[#0057B8]" />
            <span>Expériences professionnelles</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
            {activeCv.experiences.length}
          </span>
        </div>
        {renderExperienceItems(
          'experiences',
          'Poste occupé',
          'Entreprise',
          'Ajouter une expérience'
        )}
      </div>
    );
  }

  /* ── TAB 3 : FORMATION ── */
  if (tab === 'formation') {
    return (
      <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
            <GraduationCap size={13} className="text-[#0057B8]" />
            <span>Formation &amp; diplômes</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
            {activeCv.education.length}
          </span>
        </div>

        <div className="space-y-2.5">
          {activeCv.education.map((edu, idx) => (
            <div
              key={edu.id}
              className="p-3 rounded-lg bg-white border border-[#DCE7F0] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#0057B8] truncate">
                  {edu.degree || `Formation ${idx + 1}`}
                </span>
                <button
                  type="button"
                  aria-label="Supprimer cette formation"
                  onClick={() =>
                    setActiveCv((prev) => ({
                      ...prev,
                      education: prev.education.filter((x) => x.id !== edu.id),
                    }))
                  }
                  className="w-6 h-6 rounded-md bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <Trash2 size={12} />
                </button>
              </div>
              <div>
                <label className={LABEL_CLS}>Diplôme</label>
                <input
                  type="text"
                  value={edu.degree}
                  placeholder="Ex. Master Informatique"
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      education: prev.education.map((x) =>
                        x.id === edu.id ? { ...x, degree: e.target.value } : x
                      ),
                    }))
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className={LABEL_CLS}>Établissement</label>
                  <input
                    type="text"
                    value={edu.school}
                    placeholder="Université / École"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        education: prev.education.map((x) =>
                          x.id === edu.id ? { ...x, school: e.target.value } : x
                        ),
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Année</label>
                  <input
                    type="text"
                    value={edu.year}
                    placeholder="2024"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        education: prev.education.map((x) =>
                          x.id === edu.id ? { ...x, year: e.target.value } : x
                        ),
                      }))
                    }
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLS}>Mention / Détails (optionnel)</label>
                <input
                  type="text"
                  value={edu.details || ''}
                  placeholder="Ex. Mention Très Bien, spécialité IA"
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      education: prev.education.map((x) =>
                        x.id === edu.id ? { ...x, details: e.target.value } : x
                      ),
                    }))
                  }
                  className={INPUT_CLS}
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            setActiveCv((prev) => {
              const updated = ensureSectionVisible(prev, 'education');
              return {
                ...updated,
                education: [
                  ...updated.education,
                  {
                    id: `edu_${Date.now()}`,
                    degree: 'Diplôme / Formation',
                    school: 'Établissement',
                    year: '2024',
                  },
                ],
              };
            })
          }
          className={`w-full py-2 rounded-lg border border-dashed border-[#0057B8]/40 bg-white hover:bg-[#EAF2F8] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <Plus size={13} />
          <span>Ajouter une formation</span>
        </button>
      </div>
    );
  }

  /* ── TAB 4 : COMPÉTENCES & LOISIRS ── */
  if (tab === 'competences') {
    return (
      <div className="space-y-3">
        <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
              <Star size={13} className="text-[#0057B8]" />
              <span>Compétences clés</span>
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
              {activeCv.skills.length}
            </span>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder="Ex. Gestion de projet, Python…"
              className={`${INPUT_CLS} flex-1`}
            />
            <button
              type="button"
              onClick={addSkill}
              className={`px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              Ajouter
            </button>
          </div>

          <div className="space-y-1.5">
            {activeCv.skills.map((sk) => (
              <div
                key={sk.id}
                className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white border border-[#DCE7F0] rounded-lg"
              >
                <input
                  type="text"
                  value={sk.name}
                  aria-label="Nom de compétence"
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      skills: prev.skills.map((s) =>
                        s.id === sk.id ? { ...s, name: e.target.value } : s
                      ),
                    }))
                  }
                  className="flex-1 min-w-0 text-xs font-medium text-[#0B1F33] bg-transparent focus:outline-none"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-mono tabular-nums text-[#5B7083] w-5 text-right">
                    {sk.level}/5
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={sk.level}
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        skills: prev.skills.map((s) =>
                          s.id === sk.id
                            ? { ...s, level: Number(e.target.value) }
                            : s
                        ),
                      }))
                    }
                    aria-label={`Niveau ${sk.name}`}
                    className="w-16 accent-[#0057B8] cursor-pointer"
                  />
                  <button
                    type="button"
                    aria-label={`Supprimer ${sk.name}`}
                    onClick={() =>
                      setActiveCv((prev) => ({
                        ...prev,
                        skills: prev.skills.filter((s) => s.id !== sk.id),
                      }))
                    }
                    className="w-6 h-6 rounded-md bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Centres d'intérêt */}
        <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
              <Heart size={13} className="text-[#0057B8]" />
              <span>Centres d&apos;intérêt</span>
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
              {activeCv.interests.length}
            </span>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={newInterest}
              onChange={(e) => setNewInterest(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addInterest();
                }
              }}
              placeholder="Ex. Photographie, Lecture…"
              className={`${INPUT_CLS} flex-1`}
            />
            <button
              type="button"
              onClick={addInterest}
              className={`px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              Ajouter
            </button>
          </div>

          {activeCv.interests.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {activeCv.interests.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  title="Cliquer pour retirer"
                  onClick={() =>
                    setActiveCv((prev) => ({
                      ...prev,
                      interests: prev.interests.filter((_, i) => i !== idx),
                    }))
                  }
                  className="px-2.5 py-1 rounded-md bg-white hover:bg-red-50 border border-[#DCE7F0] hover:border-red-200 text-xs text-[#0B1F33] hover:text-red-700 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>{item}</span>
                  <span aria-hidden="true" className="text-[#94A3B8]">
                    ×
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ── TAB 5 : PLUS (Références + 6 rubriques complémentaires) ── */
  if (tab === 'plus') {
    const sections: {
      id: typeof openPlusSection;
      label: string;
      count: number | string;
      icon: React.ComponentType<{ size?: number; className?: string }>;
      content: React.ReactNode;
    }[] = [
      {
        id: 'references',
        label: 'Références / Personnes ressources',
        count: activeCv.references?.trim() ? 'Actif' : '0',
        icon: Users,
        content: (
          <div className="space-y-2">
            <p className="text-[11px] text-[#5B7083] leading-relaxed">
              Une personne par ligne : Nom — Poste, Entreprise, Contact.
            </p>
            <textarea
              rows={4}
              value={activeCv.references || ''}
              placeholder={
                'Ex. Kossi Mensah — Directeur Technique, Société X, +229 01…\nDisponible sur demande'
              }
              onChange={(e) =>
                setActiveCv((prev) => {
                  const updated = ensureSectionVisible(prev, 'references');
                  return { ...updated, references: e.target.value };
                })
              }
              className={`${INPUT_CLS} resize-y`}
            />
          </div>
        ),
      },
      {
        id: 'projects',
        label: 'Projets notables',
        count: activeCv.projects.length,
        icon: FolderGit2,
        content: (
          <div className="space-y-2.5">
            {activeCv.projects.map((proj) => (
              <div
                key={proj.id}
                className="p-2.5 rounded-lg bg-white border border-[#DCE7F0] space-y-2"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={proj.title}
                    placeholder="Nom du projet"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) =>
                          p.id === proj.id ? { ...p, title: e.target.value } : p
                        ),
                      }))
                    }
                    className={`${INPUT_BASE_CLS} flex-1 min-w-0`}
                  />
                  <input
                    type="text"
                    value={proj.period || ''}
                    placeholder="Année"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) =>
                          p.id === proj.id
                            ? { ...p, period: e.target.value }
                            : p
                        ),
                      }))
                    }
                    className={`${INPUT_BASE_CLS} w-24 shrink-0 font-mono tabular-nums`}
                  />
                  <button
                    type="button"
                    aria-label="Supprimer ce projet"
                    onClick={() =>
                      setActiveCv((prev) => ({
                        ...prev,
                        projects: prev.projects.filter((p) => p.id !== proj.id),
                      }))
                    }
                    className="w-7 h-7 rounded-md bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={proj.description}
                  placeholder="Contexte, rôle et impact…"
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      projects: prev.projects.map((p) =>
                        p.id === proj.id
                          ? { ...p, description: e.target.value }
                          : p
                      ),
                    }))
                  }
                  className={INPUT_CLS}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setActiveCv((prev) => {
                  const updated = ensureSectionVisible(prev, 'projects');
                  return {
                    ...updated,
                    projects: [
                      ...updated.projects,
                      {
                        id: `proj_${Date.now()}`,
                        title: 'Nouveau projet',
                        period: '2025',
                        description: 'Objectif et résultat mesuré.',
                      },
                    ],
                  };
                })
              }
              className={`w-full py-2 rounded-lg border border-dashed border-[#0057B8]/40 bg-white hover:bg-[#EAF2F8] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={13} />
              <span>Ajouter un projet</span>
            </button>
          </div>
        ),
      },
      {
        id: 'certifications',
        label: 'Certifications',
        count: activeCv.certifications.length,
        icon: Award,
        content: (
          <div className="space-y-2">
            {activeCv.certifications.map((cert) => (
              <div
                key={cert.id}
                className="p-2.5 rounded-lg bg-white border border-[#DCE7F0] space-y-1.5"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={cert.title}
                    placeholder="Intitulé"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        certifications: prev.certifications.map((c) =>
                          c.id === cert.id ? { ...c, title: e.target.value } : c
                        ),
                      }))
                    }
                    className={`${INPUT_CLS} flex-1`}
                  />
                  <button
                    type="button"
                    aria-label="Supprimer cette certification"
                    onClick={() =>
                      setActiveCv((prev) => ({
                        ...prev,
                        certifications: prev.certifications.filter(
                          (c) => c.id !== cert.id
                        ),
                      }))
                    }
                    className="w-7 h-7 rounded-md bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    value={cert.issuer}
                    placeholder="Organisme"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        certifications: prev.certifications.map((c) =>
                          c.id === cert.id
                            ? { ...c, issuer: e.target.value }
                            : c
                        ),
                      }))
                    }
                    className={`${INPUT_CLS} col-span-2`}
                  />
                  <input
                    type="text"
                    value={cert.year}
                    placeholder="Année"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        certifications: prev.certifications.map((c) =>
                          c.id === cert.id ? { ...c, year: e.target.value } : c
                        ),
                      }))
                    }
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setActiveCv((prev) => {
                  const updated = ensureSectionVisible(prev, 'certifications');
                  return {
                    ...updated,
                    certifications: [
                      ...updated.certifications,
                      {
                        id: `cert_${Date.now()}`,
                        title: 'Certification',
                        issuer: 'Organisme',
                        year: '2025',
                      },
                    ],
                  };
                })
              }
              className={`w-full py-2 rounded-lg border border-dashed border-[#0057B8]/40 bg-white hover:bg-[#EAF2F8] text-[#0057B8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus size={13} />
              <span>Ajouter une certification</span>
            </button>
          </div>
        ),
      },
      {
        id: 'internships',
        label: 'Stages',
        count: activeCv.internships.length,
        icon: Briefcase,
        content: renderExperienceItems(
          'internships',
          'Stagiaire',
          'Structure d’accueil',
          'Ajouter un stage'
        ),
      },
      {
        id: 'volunteering',
        label: 'Bénévolat & engagements',
        count: activeCv.volunteering.length,
        icon: Heart,
        content: renderExperienceItems(
          'volunteering',
          'Bénévole',
          'Association',
          'Ajouter un engagement'
        ),
      },
      {
        id: 'achievements',
        label: 'Réalisations & distinctions',
        count: activeCv.achievements.length,
        icon: Trophy,
        content: (
          <div className="space-y-2">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newAchievement}
                onChange={(e) => setNewAchievement(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newAchievement.trim()) {
                    e.preventDefault();
                    setActiveCv((prev) => {
                      const updated = ensureSectionVisible(prev, 'achievements');
                      return {
                        ...updated,
                        achievements: [
                          ...updated.achievements,
                          newAchievement.trim(),
                        ],
                      };
                    });
                    setNewAchievement('');
                  }
                }}
                placeholder="Ex. Lauréat concours innovation…"
                className={`${INPUT_CLS} flex-1`}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newAchievement.trim()) return;
                  setActiveCv((prev) => {
                    const updated = ensureSectionVisible(prev, 'achievements');
                    return {
                      ...updated,
                      achievements: [
                        ...updated.achievements,
                        newAchievement.trim(),
                      ],
                    };
                  });
                  setNewAchievement('');
                }}
                className="px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Ajouter
              </button>
            </div>
            {activeCv.achievements.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white border border-[#DCE7F0] rounded-lg text-xs"
              >
                <span className="text-[#0B1F33]">{item}</span>
                <button
                  type="button"
                  aria-label="Supprimer"
                  onClick={() =>
                    setActiveCv((prev) => ({
                      ...prev,
                      achievements: prev.achievements.filter(
                        (_, i) => i !== idx
                      ),
                    }))
                  }
                  className="text-red-600 cursor-pointer shrink-0"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        ),
      },
      {
        id: 'publications',
        label: 'Publications & interventions',
        count: activeCv.publications.length,
        icon: BookOpen,
        content: (
          <div className="space-y-2">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newPublication}
                onChange={(e) => setNewPublication(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newPublication.trim()) {
                    e.preventDefault();
                    setActiveCv((prev) => {
                      const updated = ensureSectionVisible(prev, 'publications');
                      return {
                        ...updated,
                        publications: [
                          ...updated.publications,
                          newPublication.trim(),
                        ],
                      };
                    });
                    setNewPublication('');
                  }
                }}
                placeholder="Ex. Article, conférence…"
                className={`${INPUT_CLS} flex-1`}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newPublication.trim()) return;
                  setActiveCv((prev) => {
                    const updated = ensureSectionVisible(prev, 'publications');
                    return {
                      ...updated,
                      publications: [
                        ...updated.publications,
                        newPublication.trim(),
                      ],
                    };
                  });
                  setNewPublication('');
                }}
                className="px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Ajouter
              </button>
            </div>
            {activeCv.publications.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white border border-[#DCE7F0] rounded-lg text-xs"
              >
                <span className="text-[#0B1F33]">{item}</span>
                <button
                  type="button"
                  aria-label="Supprimer"
                  onClick={() =>
                    setActiveCv((prev) => ({
                      ...prev,
                      publications: prev.publications.filter(
                        (_, i) => i !== idx
                      ),
                    }))
                  }
                  className="text-red-600 cursor-pointer shrink-0"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        ),
      },
    ];

    return (
      <div className="space-y-2">
        {sections.map((sec) => {
          const Icon = sec.icon;
          const isOpen = openPlusSection === sec.id;
          return (
            <div
              key={sec.id}
              className="rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setOpenPlusSection(isOpen ? ('' as typeof openPlusSection) : sec.id)
                }
                className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#EAF2F8]/70 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <span className="inline-flex items-center gap-2 min-w-0 text-xs font-bold text-[#0B1F33]">
                  <Icon size={13} className="text-[#0057B8] shrink-0" />
                  <span className="truncate">{sec.label}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
                    {sec.count}
                  </span>
                  {isOpen ? (
                    <ChevronUp size={14} className="text-[#5B7083]" />
                  ) : (
                    <ChevronDown size={14} className="text-[#5B7083]" />
                  )}
                </span>
              </button>
              {isOpen && (
                <div className="px-3 pb-3 pt-1 border-t border-[#DCE7F0]/70">
                  {sec.content}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  /* ── TAB 6 : DESIGN (Grille 3 colonnes + Pastilles couleur + Structure) ── */
  return (
    <div className="space-y-3">
      {/* 3-Column Visual Template Grid */}
      <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F33]">
            <Palette size={13} className="text-[#0057B8]" />
            <span>Modèle de CV ({CV_TEMPLATES.length})</span>
          </span>
          <span className="text-[11px] text-[#5B7083] truncate">
            {currentTemplate.name}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {CV_TEMPLATES.map((tpl) => {
            const isSelected = activeCv.templateId === tpl.id;
            const priceCredits = getEffectiveTemplatePriceCredits(tpl.id, templatePrices);
            const isUnlocked = isTemplateUnlockedForUser({
              templateId: tpl.id,
              priceCredits,
              unlockedIds: unlockedTemplateIds,
              isAdmin,
              hasActivePass,
              passIncludedTemplateIds: subscriptionEntitlements.passIncludedTemplateIds,
            });
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  if (isUnlocked) {
                    setActiveCv((prev) => ({ ...prev, templateId: tpl.id }));
                    notify(`Modèle « ${tpl.name} » appliqué.`, 'success');
                  } else {
                    setUnlockTarget(tpl);
                  }
                }}
                className={`group relative rounded-lg overflow-hidden border-2 text-left cursor-pointer transition-all bg-white ${FOCUS_RING} ${
                  isSelected
                    ? 'border-[#0057B8] shadow-[0_0_0_2px_rgba(0,87,184,0.18)]'
                    : !isUnlocked
                      ? 'border-[#DCE7F0] hover:border-[#0B1F33]/50'
                      : 'border-[#DCE7F0] hover:border-[#0057B8]/45'
                }`}
              >
                <div className="relative">
                  <TemplateMiniPreview tpl={tpl} />
                  {!isUnlocked && (
                    <span
                      title={`Modèle payant : ${formatTemplatePriceCredits(priceCredits)}`}
                      className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded bg-[#0B1F33]/90 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-white tabular-nums whitespace-nowrap"
                    >
                      <Lock size={8} className="shrink-0" />
                      <span>{formatTemplatePriceCredits(priceCredits)}</span>
                    </span>
                  )}
                </div>
                <div
                  className={`px-1 py-1.5 text-[10px] font-semibold text-center truncate ${
                    isSelected
                      ? 'bg-[#EAF2F8] text-[#0057B8]'
                      : 'bg-white text-[#0B1F33]'
                  }`}
                >
                  {tpl.name}
                </div>
              </button>
            );
          })}
        </div>

        <UnlockTemplateModal
          template={unlockTarget}
          onClose={() => setUnlockTarget(null)}
          onUnlocked={(templateId) => {
            setActiveCv((prev) => ({ ...prev, templateId }));
          }}
          onPreviewOnly={(tpl) => {
            const credits = getEffectiveTemplatePriceCredits(tpl.id, templatePrices);
            setActiveCv((prev) => ({ ...prev, templateId: tpl.id }));
            notify(
              `Aperçu « ${tpl.name} » activé. Export PDF débloqué dès achat (${formatTemplatePriceCredits(credits)}) ou avec un Pass actif.`,
              'info'
            );
          }}
        />

        <p className="text-[10.5px] text-[#5B7083] text-center">
          Tarifs fixés par l&apos;administration · Compatible PDF A4 multi-pages.
        </p>
      </div>

      {/* Circular Color Swatches */}
      <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#0B1F33]">
            Couleur principale
          </span>
          {activeCv.accentOverride && (
            <button
              type="button"
              onClick={() =>
                setActiveCv((prev) => ({ ...prev, accentOverride: undefined }))
              }
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0057B8] hover:underline cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Origine</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setActiveCv((prev) => ({ ...prev, accentOverride: undefined }))
            }
            title="Couleur d'origine du modèle"
            className={`px-2.5 h-7 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
              !activeCv.accentOverride
                ? 'bg-[#0B1F33] text-white border-[#0B1F33]'
                : 'bg-white text-[#5B7083] border-[#DCE7F0] hover:text-[#0B1F33]'
            }`}
          >
            Origine
          </button>

          {ACCENT_PRESETS.map((sw) => {
            const active =
              activeCv.accentOverride?.toLowerCase() === sw.hex.toLowerCase();
            return (
              <button
                key={sw.hex}
                type="button"
                title={sw.label}
                aria-label={`Appliquer la couleur ${sw.label}`}
                onClick={() => {
                  setActiveCv((prev) => ({ ...prev, accentOverride: sw.hex }));
                  notify(`Couleur ${sw.label} appliquée.`, 'info');
                }}
                className={`w-7 h-7 rounded-full flex items-center justify-center border-2 cursor-pointer transition-transform hover:scale-110 ${
                  active
                    ? 'border-[#0B1F33] scale-110 shadow-sm'
                    : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: sw.hex }}
              >
                {active && <Check size={12} className="text-white" />}
              </button>
            );
          })}

          <label
            title="Couleur personnalisée"
            className="w-7 h-7 rounded-full border-2 border-[#DCE7F0] bg-white flex items-center justify-center cursor-pointer relative overflow-hidden"
          >
            <input
              type="color"
              aria-label="Choisir une couleur personnalisée"
              value={activeCv.accentOverride || currentTemplate.color.hex}
              onChange={(e) =>
                setActiveCv((prev) => ({
                  ...prev,
                  accentOverride: e.target.value,
                }))
              }
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <span
              className="w-4 h-4 rounded-full border border-black/15"
              style={{
                backgroundColor:
                  activeCv.accentOverride || currentTemplate.color.hex,
              }}
            />
          </label>
        </div>
      </div>

      {/* Collapsible Structure & Section Order */}
      <div className="bg-[#F4F8FC] border border-[#DCE7F0] rounded-xl overflow-hidden">
        <button
          type="button"
          aria-expanded={showStructure}
          onClick={() => setShowStructure((v) => !v)}
          className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-[#0B1F33] hover:bg-[#EAF2F8]/70 cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Layers size={13} className="text-[#0057B8]" />
            <span>Ordre &amp; visibilité des rubriques</span>
          </span>
          {showStructure ? (
            <ChevronUp size={14} className="text-[#5B7083]" />
          ) : (
            <ChevronDown size={14} className="text-[#5B7083]" />
          )}
        </button>
        {showStructure && (
          <div className="p-3 border-t border-[#DCE7F0] bg-white">
            <StudioStructureManager
              activeCv={activeCv}
              setActiveCv={setActiveCv}
              notify={notify}
            />
          </div>
        )}
      </div>
    </div>
  );
}
