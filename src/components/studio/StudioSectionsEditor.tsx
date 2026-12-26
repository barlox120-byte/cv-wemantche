import React, { useRef, useState } from 'react';
import {
  Camera,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CVDocument, CVExperience, CVSectionKey } from '../../types/wemantche';
import { CV_SECTION_META } from '../../data/defaultData';
import { formatAiActionDelta } from '../../utils/aiCreditPricing';
import { apiUrl, parseApiJson, withUserGroqHeaders } from '../../utils/api';
import { useWemantche } from '../../context/WemantcheContext';

interface StudioSectionsEditorProps {
  activeCv: CVDocument;
  setActiveCv: (updater: CVDocument | ((prev: CVDocument) => CVDocument)) => void;
  activeSection: CVSectionKey | 'all';
  onSelectSection: (section: CVSectionKey | 'all') => void;
  notify: (text: string, kind?: 'info' | 'success' | 'error') => void;
}

type ExperienceListKey = 'experiences' | 'internships' | 'volunteering';

export function StudioSectionsEditor({
  activeCv,
  setActiveCv,
  activeSection,
  onSelectSection,
  notify,
}: StudioSectionsEditorProps) {
  const { ensureCredits, spendCredits, getAiActionCost } = useWemantche();
  const [enhancingKey, setEnhancingKey] = useState<string | null>(null);
  const [newSkill, setNewSkill] = useState('');
  const [newAchievement, setNewAchievement] = useState('');
  const [newPublication, setNewPublication] = useState('');
  const [newInterest, setNewInterest] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const ensureSectionVisible = (prev: CVDocument, key: CVSectionKey): CVDocument => {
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
          notify('Photo optimisée (480 px) et ajoutée au CV.', 'success');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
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
    if (!ensureCredits(bulletCost, 'Reformulation mission IA')) {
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
      const data = await parseApiJson<{ enhancedText?: string }>(res, 'Erreur serveur');
      if (data.enhancedText) {
        spendCredits(bulletCost, 'Studio simple · Reformulation mission IA', 'ai_bullet_enhance');
        setActiveCv((prev) => ({
          ...prev,
          [listKey]: prev[listKey].map((x) =>
            x.id === item.id ? { ...x, description: data.enhancedText } : x
          ),
        }));
        notify(`Mission reformulée avec verbes d’action (${formatAiActionDelta(bulletCost)}).`, 'success');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur IA';
      notify(message, 'error');
    } finally {
      setEnhancingKey(null);
    }
  };

  const show = (key: CVSectionKey) => activeSection === 'all' || activeSection === key;

  const allSectionKeys = Object.keys(CV_SECTION_META) as CVSectionKey[];

  const renderExperienceBlock = (
    listKey: ExperienceListKey,
    title: string,
    defaultRole: string,
    defaultCompany: string
  ) => {
    const items = activeCv[listKey];
    return (
      <section className="py-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0B1F33]">{title}</h2>
            <p className="text-xs text-[#5B7083]">
              <span className="font-mono tabular-nums">{items.length}</span> élément(s) enregistré(s)
            </p>
          </div>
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
                      description: 'Responsabilités clés et résultats mesurables.',
                    },
                  ],
                };
              })
            }
            className="px-3 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Plus size={13} />
            <span>Ajouter</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#F4F8FC] border border-dashed border-[#DCE7F0] text-xs text-[#5B7083] flex items-center justify-between gap-3">
            <span>Aucun élément dans cette rubrique pour le moment.</span>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((exp) => {
              const isLoading = enhancingKey === `${listKey}:${exp.id}`;
              return (
                <div
                  key={exp.id}
                  className="p-4 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={exp.role}
                      placeholder="Intitulé du poste"
                      onChange={(e) =>
                        setActiveCv((prev) => ({
                          ...prev,
                          [listKey]: prev[listKey].map((x) =>
                            x.id === exp.id ? { ...x, role: e.target.value } : x
                          ),
                        }))
                      }
                      className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      placeholder="Organisation"
                      onChange={(e) =>
                        setActiveCv((prev) => ({
                          ...prev,
                          [listKey]: prev[listKey].map((x) =>
                            x.id === exp.id ? { ...x, company: e.target.value } : x
                          ),
                        }))
                      }
                      className="px-2.5 py-1.5 text-xs bg-white border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                    />
                    <input
                      type="text"
                      value={exp.period}
                      placeholder="Période"
                      onChange={(e) =>
                        setActiveCv((prev) => ({
                          ...prev,
                          [listKey]: prev[listKey].map((x) =>
                            x.id === exp.id ? { ...x, period: e.target.value } : x
                          ),
                        }))
                      }
                      className="px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                    />
                  </div>

                  <textarea
                    rows={2}
                    value={exp.description}
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        [listKey]: prev[listKey].map((x) =>
                          x.id === exp.id ? { ...x, description: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveCv((prev) => ({
                          ...prev,
                          [listKey]: prev[listKey].filter((x) => x.id !== exp.id),
                        }))
                      }
                      className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={12} />
                      <span>Supprimer</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEnhanceListItem(listKey, exp)}
                      disabled={isLoading}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0057B8] hover:bg-[#063B73] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {isLoading ? (
                        <RefreshCw size={12} className="animate-spin" />
                      ) : (
                        <Sparkles size={12} />
                      )}
                      <span>Reformuler par IA</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  const renderSimpleStringList = (
    key: 'achievements' | 'publications',
    title: string,
    placeholder: string,
    draftValue: string,
    setDraftValue: (val: string) => void
  ) => {
    const items = activeCv[key];
    const addItem = () => {
      if (!draftValue.trim()) return;
      setActiveCv((prev) => {
        const updated = ensureSectionVisible(prev, key);
        return {
          ...updated,
          [key]: [...updated[key], draftValue.trim()],
        };
      });
      setDraftValue('');
    };

    return (
      <section className="py-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#0B1F33]">{title}</h2>
          <span className="text-xs text-[#5B7083] font-mono tabular-nums">
            {items.length}
          </span>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={draftValue}
            onChange={(e) => setDraftValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addItem();
              }
            }}
            placeholder={placeholder}
            className="flex-1 px-3 py-2 text-xs border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
          />
          <button
            type="button"
            onClick={addItem}
            className="px-3 py-2 text-xs font-semibold text-white bg-[#0057B8] hover:bg-[#063B73] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ajouter
          </button>
        </div>

        {items.length > 0 && (
          <div className="space-y-1.5">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 px-3 py-2 bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg text-xs"
              >
                <span className="text-[#0B1F33]">{item}</span>
                <button
                  type="button"
                  aria-label="Supprimer"
                  onClick={() =>
                    setActiveCv((prev) => ({
                      ...prev,
                      [key]: prev[key].filter((_, i) => i !== idx),
                    }))
                  }
                  className="text-red-600 hover:text-red-700 shrink-0 cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-4">
      {/* Compact Section Filter Strip (scrollable on mobile) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#DCE7F0]">
        <button
          type="button"
          onClick={() => onSelectSection('all')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            activeSection === 'all'
              ? 'bg-[#0057B8] text-white'
              : 'bg-[#F4F8FC] text-[#5B7083] hover:text-[#0B1F33]'
          }`}
        >
          Toutes les rubriques (13)
        </button>
        {allSectionKeys.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onSelectSection(key)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeSection === key
                ? 'bg-[#EAF2F8] text-[#0057B8] font-semibold'
                : 'text-[#5B7083] hover:bg-[#F4F8FC] hover:text-[#0B1F33]'
            }`}
          >
            {CV_SECTION_META[key]?.short || key}
          </button>
        ))}
      </div>

      <div className="divide-y divide-[#DCE7F0]">
        {/* 1. Identité & Profil */}
        {show('profile') && (
          <section className="py-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#0B1F33]">
                  Identité, coordonnées &amp; profil
                </h2>
                <p className="text-xs text-[#5B7083]">
                  Informations d&apos;en-tête et accroche professionnelle
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                {activeCv.personal.photoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, photoDataUrl: undefined },
                      }))
                    }
                    className="text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Retirer photo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="px-2.5 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera size={13} />
                  <span>
                    {activeCv.personal.photoDataUrl ? 'Changer photo' : 'Ajouter photo'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5B7083] mb-1">
                  Nom complet
                </label>
                <input
                  type="text"
                  value={activeCv.personal.fullName}
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, fullName: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B7083] mb-1">
                  Titre du profil
                </label>
                <input
                  type="text"
                  value={activeCv.personal.title}
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, title: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B7083] mb-1">
                  E-mail
                </label>
                <input
                  type="email"
                  value={activeCv.personal.email}
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, email: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B7083] mb-1">
                  Téléphone
                </label>
                <input
                  type="text"
                  value={activeCv.personal.phone}
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, phone: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B7083] mb-1">
                  Ville / Pays
                </label>
                <input
                  type="text"
                  value={activeCv.personal.location}
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, location: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B7083] mb-1">
                  LinkedIn
                </label>
                <input
                  type="text"
                  value={activeCv.personal.linkedin || ''}
                  onChange={(e) =>
                    setActiveCv((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, linkedin: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5B7083] mb-1">
                  Site web / Portfolio
                </label>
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
                  className="w-full px-3 py-2 text-sm border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5B7083] mb-1">
                Résumé professionnel
              </label>
              <textarea
                rows={3}
                value={activeCv.personal.summary}
                onChange={(e) =>
                  setActiveCv((prev) => ({
                    ...prev,
                    personal: { ...prev.personal, summary: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
              />
            </div>
          </section>
        )}

        {/* 2. Expériences */}
        {show('experiences') &&
          renderExperienceBlock(
            'experiences',
            'Expériences professionnelles',
            'Poste occupé',
            'Entreprise / Organisation'
          )}

        {/* 3. Formation */}
        {show('education') && (
          <section className="py-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0B1F33]">Formation</h2>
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
                className="px-3 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus size={13} />
                <span>Ajouter</span>
              </button>
            </div>
            <div className="space-y-2.5">
              {activeCv.education.map((edu) => (
                <div
                  key={edu.id}
                  className="p-3 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] space-y-2"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={edu.degree}
                      placeholder="Diplôme"
                      onChange={(e) =>
                        setActiveCv((prev) => ({
                          ...prev,
                          education: prev.education.map((x) =>
                            x.id === edu.id ? { ...x, degree: e.target.value } : x
                          ),
                        }))
                      }
                      className="sm:col-span-5 px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DCE7F0] rounded-lg"
                    />
                    <input
                      type="text"
                      value={edu.school}
                      placeholder="Établissement"
                      onChange={(e) =>
                        setActiveCv((prev) => ({
                          ...prev,
                          education: prev.education.map((x) =>
                            x.id === edu.id ? { ...x, school: e.target.value } : x
                          ),
                        }))
                      }
                      className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-[#DCE7F0] rounded-lg"
                    />
                    <input
                      type="text"
                      value={edu.year}
                      placeholder="Année"
                      onChange={(e) =>
                        setActiveCv((prev) => ({
                          ...prev,
                          education: prev.education.map((x) =>
                            x.id === edu.id ? { ...x, year: e.target.value } : x
                          ),
                        }))
                      }
                      className="sm:col-span-2 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#DCE7F0] rounded-lg"
                    />
                    <button
                      type="button"
                      aria-label="Supprimer cette formation"
                      onClick={() =>
                        setActiveCv((prev) => ({
                          ...prev,
                          education: prev.education.filter((x) => x.id !== edu.id),
                        }))
                      }
                      className="sm:col-span-1 text-red-600 flex justify-center cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={edu.details || ''}
                    placeholder="Mention, spécialité ou travaux (optionnel)"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        education: prev.education.map((x) =>
                          x.id === edu.id ? { ...x, details: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCE7F0] rounded-lg"
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. Compétences */}
        {show('skills') && (
          <section className="py-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0B1F33]">Compétences</h2>
              <span className="text-xs text-[#5B7083] font-mono tabular-nums">
                {activeCv.skills.length}
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newSkill.trim()) {
                    e.preventDefault();
                    setActiveCv((prev) => {
                      const updated = ensureSectionVisible(prev, 'skills');
                      return {
                        ...updated,
                        skills: [
                          ...updated.skills,
                          { id: `sk_${Date.now()}`, name: newSkill.trim(), level: 4 },
                        ],
                      };
                    });
                    setNewSkill('');
                  }
                }}
                placeholder="Ajouter une compétence (Entrée)…"
                className="flex-1 px-3 py-2 text-xs border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSkill.trim()) return;
                  setActiveCv((prev) => {
                    const updated = ensureSectionVisible(prev, 'skills');
                    return {
                      ...updated,
                      skills: [
                        ...updated.skills,
                        { id: `sk_${Date.now()}`, name: newSkill.trim(), level: 4 },
                      ],
                    };
                  });
                  setNewSkill('');
                }}
                className="px-3 py-2 text-xs font-semibold text-white bg-[#0057B8] hover:bg-[#063B73] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ajouter
              </button>
            </div>

            <div className="space-y-1.5">
              {activeCv.skills.map((sk) => (
                <div
                  key={sk.id}
                  className="flex items-center justify-between gap-3 px-3 py-1.5 bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg text-xs"
                >
                  <span className="font-medium text-[#0B1F33]">{sk.name}</span>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[11px] font-mono tabular-nums text-[#5B7083]">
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
                            s.id === sk.id ? { ...s, level: Number(e.target.value) } : s
                          ),
                        }))
                      }
                      aria-label={`Niveau ${sk.name}`}
                      className="w-20 accent-[#0057B8] cursor-pointer"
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
                      className="text-red-600 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. Langues */}
        {show('languages') && (
          <section className="py-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0B1F33]">Langues</h2>
              <button
                type="button"
                onClick={() =>
                  setActiveCv((prev) => {
                    const updated = ensureSectionVisible(prev, 'languages');
                    return {
                      ...updated,
                      languages: [
                        ...updated.languages,
                        { id: `lang_${Date.now()}`, name: 'Nouvelle langue', level: 'Intermédiaire (B1)' },
                      ],
                    };
                  })
                }
                className="px-3 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus size={13} />
                <span>Ajouter</span>
              </button>
            </div>
            <div className="space-y-2">
              {activeCv.languages.map((lang) => (
                <div
                  key={lang.id}
                  className="p-2.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={lang.name}
                    placeholder="Langue"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        languages: prev.languages.map((l) =>
                          l.id === lang.id ? { ...l, name: e.target.value } : l
                        ),
                      }))
                    }
                    className="sm:col-span-5 px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DCE7F0] rounded-lg"
                  />
                  <input
                    type="text"
                    value={lang.level}
                    placeholder="Niveau (ex. Courant C1)"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        languages: prev.languages.map((l) =>
                          l.id === lang.id ? { ...l, level: e.target.value } : l
                        ),
                      }))
                    }
                    className="sm:col-span-6 px-2.5 py-1.5 text-xs bg-white border border-[#DCE7F0] rounded-lg"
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
                    className="sm:col-span-1 text-red-600 flex justify-center cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 6. Certifications */}
        {show('certifications') && (
          <section className="py-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0B1F33]">Certifications</h2>
              <button
                type="button"
                onClick={() =>
                  setActiveCv((prev) => {
                    const updated = ensureSectionVisible(prev, 'certifications');
                    return {
                      ...updated,
                      certifications: [
                        ...updated.certifications,
                        { id: `cert_${Date.now()}`, title: 'Certification', issuer: 'Organisme', year: '2025' },
                      ],
                    };
                  })
                }
                className="px-3 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus size={13} />
                <span>Ajouter</span>
              </button>
            </div>
            <div className="space-y-2">
              {activeCv.certifications.map((cert) => (
                <div
                  key={cert.id}
                  className="p-2.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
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
                    className="sm:col-span-5 px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DCE7F0] rounded-lg"
                  />
                  <input
                    type="text"
                    value={cert.issuer}
                    placeholder="Organisme"
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        certifications: prev.certifications.map((c) =>
                          c.id === cert.id ? { ...c, issuer: e.target.value } : c
                        ),
                      }))
                    }
                    className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-[#DCE7F0] rounded-lg"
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
                    className="sm:col-span-2 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#DCE7F0] rounded-lg"
                  />
                  <button
                    type="button"
                    aria-label="Supprimer cette certification"
                    onClick={() =>
                      setActiveCv((prev) => ({
                        ...prev,
                        certifications: prev.certifications.filter((c) => c.id !== cert.id),
                      }))
                    }
                    className="sm:col-span-1 text-red-600 flex justify-center cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 7. Projets */}
        {show('projects') && (
          <section className="py-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0B1F33]">Projets notables</h2>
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
                          title: 'Nom du projet',
                          period: '2025',
                          description: 'Contexte, architecture et impact mesuré.',
                        },
                      ],
                    };
                  })
                }
                className="px-3 py-1.5 text-xs font-semibold text-[#0057B8] bg-[#EAF2F8] hover:bg-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus size={13} />
                <span>Ajouter</span>
              </button>
            </div>
            <div className="space-y-2.5">
              {activeCv.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="p-3.5 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] space-y-2"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={proj.title}
                      placeholder="Titre du projet"
                      onChange={(e) =>
                        setActiveCv((prev) => ({
                          ...prev,
                          projects: prev.projects.map((p) =>
                            p.id === proj.id ? { ...p, title: e.target.value } : p
                          ),
                        }))
                      }
                      className="sm:col-span-8 px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#DCE7F0] rounded-lg"
                    />
                    <input
                      type="text"
                      value={proj.period || ''}
                      placeholder="Année"
                      onChange={(e) =>
                        setActiveCv((prev) => ({
                          ...prev,
                          projects: prev.projects.map((p) =>
                            p.id === proj.id ? { ...p, period: e.target.value } : p
                          ),
                        }))
                      }
                      className="sm:col-span-3 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#DCE7F0] rounded-lg"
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
                      className="sm:col-span-1 text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={proj.description}
                    onChange={(e) =>
                      setActiveCv((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) =>
                          p.id === proj.id ? { ...p, description: e.target.value } : p
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCE7F0] rounded-lg"
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 8. Stages */}
        {show('internships') &&
          renderExperienceBlock(
            'internships',
            'Stages académiques & professionnels',
            'Stagiaire',
            'Structure d’accueil'
          )}

        {/* 9. Bénévolat */}
        {show('volunteering') &&
          renderExperienceBlock(
            'volunteering',
            'Engagements & bénévolat',
            'Bénévole / Coordinateur',
            'Association'
          )}

        {/* 10. Réalisations */}
        {show('achievements') &&
          renderSimpleStringList(
            'achievements',
            'Réalisations & distinctions',
            'Ex. Prix d’excellence, lancement produit…',
            newAchievement,
            setNewAchievement
          )}

        {/* 11. Publications */}
        {show('publications') &&
          renderSimpleStringList(
            'publications',
            'Publications & interventions',
            'Ex. Article technique, conférence…',
            newPublication,
            setNewPublication
          )}

        {/* 12. Centres d'intérêt */}
        {show('interests') && (
          <section className="py-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0B1F33]">Centres d&apos;intérêt</h2>
              <span className="text-xs text-[#5B7083] font-mono tabular-nums">
                {activeCv.interests.length}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newInterest}
                onChange={(e) => setNewInterest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newInterest.trim()) {
                    e.preventDefault();
                    setActiveCv((prev) => {
                      const updated = ensureSectionVisible(prev, 'interests');
                      return {
                        ...updated,
                        interests: [...updated.interests, newInterest.trim()],
                      };
                    });
                    setNewInterest('');
                  }
                }}
                placeholder="Ex. Mentorat, Lecture technique…"
                className="flex-1 px-3 py-2 text-xs border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newInterest.trim()) return;
                  setActiveCv((prev) => {
                    const updated = ensureSectionVisible(prev, 'interests');
                    return {
                      ...updated,
                      interests: [...updated.interests, newInterest.trim()],
                    };
                  });
                  setNewInterest('');
                }}
                className="px-3 py-2 text-xs font-semibold text-white bg-[#0057B8] hover:bg-[#063B73] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ajouter
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs text-[#0B1F33]">
              {activeCv.interests.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setActiveCv((prev) => ({
                      ...prev,
                      interests: prev.interests.filter((_, i) => i !== idx),
                    }))
                  }
                  className="px-2.5 py-1 bg-[#F4F8FC] border border-[#DCE7F0] rounded-lg hover:border-red-300 cursor-pointer"
                  title="Cliquer pour retirer"
                >
                  {item} ×
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 13. Références */}
        {show('references') && (
          <section className="py-6 space-y-3">
            <h2 className="text-sm font-bold text-[#0B1F33]">Références</h2>
            <textarea
              rows={2}
              value={activeCv.references}
              onChange={(e) =>
                setActiveCv((prev) => {
                  const updated = ensureSectionVisible(prev, 'references');
                  return { ...updated, references: e.target.value };
                })
              }
              placeholder="Ex. Disponibles sur demande ou nom et coordonnées d'un référent."
              className="w-full px-3 py-2 text-sm border border-[#DCE7F0] rounded-lg focus:outline-none focus:border-[#0057B8]"
            />
          </section>
        )}
      </div>
    </div>
  );
}
