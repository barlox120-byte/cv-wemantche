import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Image as ImageIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  PortfolioGalleryBlockImage,
  PortfolioSectionBlock,
  PortfolioSectionBlockKind,
} from '../../types/wemantche';
import {
  MAX_GALLERY_BLOCK_IMAGES,
  MAX_PORTFOLIO_TEXT_LENGTH,
  MAX_SECTION_BLOCKS,
} from '../../utils/portfolioLimits';
import { compressPortfolioImage, makePortfolioId } from '../../utils/portfolioHelpers';

interface PortfolioFreeBlocksEditorProps {
  blocks: PortfolioSectionBlock[];
  onChange: (nextBlocks: PortfolioSectionBlock[]) => void;
  onUploadImage: (dataUrl: string) => Promise<{ url: string; storage: 'inline' | 'upload' }>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

const INPUT_CLS =
  'w-full px-2 py-1.5 rounded-[2px] border border-[#8c8f94] bg-white text-[11.5px] text-[#1e1e1e] focus:outline-none focus:border-[#3858e9]';

const TEXTAREA_CLS =
  'w-full px-2 py-1.5 rounded-[2px] border border-[#8c8f94] bg-white text-[11.5px] text-[#1e1e1e] leading-relaxed focus:outline-none focus:border-[#3858e9] resize-y';

const BLOCK_CATALOG: Array<{
  kind: PortfolioSectionBlockKind;
  label: string;
  group: 'text' | 'structure' | 'media';
}> = [
  { kind: 'heading', label: 'Titre', group: 'text' },
  { kind: 'text', label: 'Paragraphe / Texte long', group: 'text' },
  { kind: 'quote', label: 'Citation', group: 'text' },
  { kind: 'callout', label: 'Encadré', group: 'text' },
  { kind: 'checklist', label: 'Liste à puces', group: 'structure' },
  { kind: 'badges', label: 'Badges / Mots-clés', group: 'structure' },
  { kind: 'cards', label: 'Cartes', group: 'structure' },
  { kind: 'accordion', label: 'FAQ / Accordéon', group: 'structure' },
  { kind: 'metrics', label: 'Chiffres clés', group: 'structure' },
  { kind: 'steps', label: 'Étapes', group: 'structure' },
  { kind: 'timeline', label: 'Frise / Timeline', group: 'structure' },
  { kind: 'progress', label: 'Barres de progression', group: 'structure' },
  { kind: 'image', label: 'Image', group: 'media' },
  { kind: 'gallery', label: 'Galerie multi-images', group: 'media' },
  { kind: 'video', label: 'Vidéo (YouTube / Vimeo)', group: 'media' },
  { kind: 'buttons', label: 'Boutons & Liens', group: 'media' },
  { kind: 'divider', label: 'Séparateur', group: 'media' },
  { kind: 'spacer', label: 'Espacement', group: 'media' },
];

const KIND_LABELS: Record<PortfolioSectionBlockKind, string> = Object.fromEntries(
  BLOCK_CATALOG.map((b) => [b.kind, b.label])
) as Record<PortfolioSectionBlockKind, string>;

function makeDefaultBlock(kind: PortfolioSectionBlockKind): PortfolioSectionBlock {
  const id = makePortfolioId('blk');
  switch (kind) {
    case 'heading':
      return { id, kind, title: 'Nouveau titre', subtitle: '', align: 'left' };
    case 'text':
      return {
        id,
        kind,
        title: '',
        body: 'Écrivez librement votre texte, présentation ou étude de cas détaillée ici…',
        align: 'left',
      };
    case 'quote':
      return {
        id,
        kind,
        body: 'Votre citation inspirante ou témoignage clé.',
        subtitle: 'Nom de l’auteur',
      };
    case 'callout':
      return { id, kind, title: 'Point important', body: 'Détaillez votre message mis en avant.' };
    case 'checklist':
      return { id, kind, title: '', values: ['Premier point clé', 'Deuxième point clé'] };
    case 'badges':
      return { id, kind, values: ['Stratégie', 'Design', 'Développement'] };
    case 'cards':
      return {
        id,
        kind,
        items: [
          { id: makePortfolioId('c'), title: 'Carte 1', description: 'Description de votre carte.' },
          { id: makePortfolioId('c'), title: 'Carte 2', description: 'Ajoutez autant de cartes que nécessaire.' },
        ],
      };
    case 'accordion':
      return {
        id,
        kind,
        items: [
          {
            id: makePortfolioId('q'),
            question: 'Question fréquente ?',
            answer: 'Réponse détaillée et claire.',
          },
        ],
      };
    case 'metrics':
      return {
        id,
        kind,
        items: [
          { id: makePortfolioId('m'), value: '100+', label: 'Projets livrés' },
          { id: makePortfolioId('m'), value: '98%', label: 'Satisfaction' },
        ],
      };
    case 'steps':
      return {
        id,
        kind,
        items: [
          { id: makePortfolioId('st'), step: '01', title: 'Découverte', description: 'Analyse du besoin.' },
          { id: makePortfolioId('st'), step: '02', title: 'Réalisation', description: 'Design & exécution.' },
        ],
      };
    case 'timeline':
      return {
        id,
        kind,
        items: [
          { id: makePortfolioId('tl'), period: '2026', title: 'Étape clé', description: 'Description détaillée.' },
        ],
      };
    case 'progress':
      return {
        id,
        kind,
        items: [{ id: makePortfolioId('pr'), label: 'Compétence principale', value: 90 }],
      };
    case 'image':
      return { id, kind, imageUrl: '', imageAlt: 'Image illustrative', title: '' };
    case 'gallery':
      return { id, kind, title: '', columns: 3, images: [] };
    case 'video':
      return { id, kind, title: '', videoUrl: '' };
    case 'buttons':
      return {
        id,
        kind,
        buttons: [{ label: 'En savoir plus', url: '#pf-contact', variant: 'primary' }],
      };
    case 'divider':
      return { id, kind };
    case 'spacer':
      return { id, kind, size: 'md' };
    default:
      return { id, kind: 'text', body: '' };
  }
}

/**
 * Constructeur de blocs libres (18 types, jusqu’à 200 blocs par section,
 * textes longs 20 000 caractères, galeries multi-images jusqu’à 120 photos).
 */
export function PortfolioFreeBlocksEditor({
  blocks,
  onChange,
  onUploadImage,
  onNotify,
}: PortfolioFreeBlocksEditorProps) {
  const [showPicker, setShowPicker] = useState(blocks.length === 0);
  const [expandedId, setExpandedId] = useState<string | null>(blocks[0]?.id || null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const addBlock = (kind: PortfolioSectionBlockKind) => {
    if (blocks.length >= MAX_SECTION_BLOCKS) {
      onNotify(`Limite atteinte : ${MAX_SECTION_BLOCKS} blocs dans cette section.`, 'error');
      return;
    }
    const created = makeDefaultBlock(kind);
    onChange([...blocks, created]);
    setExpandedId(created.id || null);
    setShowPicker(false);
    onNotify(`Bloc « ${KIND_LABELS[kind]} » ajouté.`, 'success');
  };

  const updateAt = (index: number, patch: Partial<PortfolioSectionBlock>) => {
    const next = blocks.map((b, i) => (i === index ? { ...b, ...patch } : b));
    onChange(next);
  };

  const moveAt = (index: number, dir: 'up' | 'down') => {
    const target = dir === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  };

  const duplicateAt = (index: number) => {
    if (blocks.length >= MAX_SECTION_BLOCKS) {
      onNotify(`Limite atteinte : ${MAX_SECTION_BLOCKS} blocs.`, 'error');
      return;
    }
    const src = blocks[index];
    const copy: PortfolioSectionBlock = {
      ...JSON.parse(JSON.stringify(src)),
      id: makePortfolioId('blk'),
    };
    const next = [...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)];
    onChange(next);
    setExpandedId(copy.id || null);
  };

  const removeAt = (index: number) => {
    onChange(blocks.filter((_, i) => i !== index));
  };

  const handleUploadSingleImage = async (index: number, file: File) => {
    setUploadingKey(`img-${index}`);
    try {
      const compressed = await compressPortfolioImage(file);
      const res = await onUploadImage(compressed);
      updateAt(index, {
        imageUrl: res.url,
        imageAlt: file.name.replace(/\.[^.]+$/, ''),
      });
      onNotify('Image ajoutée au bloc.', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Erreur import image.', 'error');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleUploadGalleryFiles = async (index: number, files: FileList) => {
    const blk = blocks[index];
    const existing = blk.images || [];
    const remaining = Math.max(0, MAX_GALLERY_BLOCK_IMAGES - existing.length);
    if (remaining === 0) {
      onNotify(`Limite atteinte : ${MAX_GALLERY_BLOCK_IMAGES} images par galerie.`, 'error');
      return;
    }
    setUploadingKey(`gal-${index}`);
    try {
      const added: PortfolioGalleryBlockImage[] = [];
      const batch = Array.from(files).slice(0, remaining);
      for (const file of batch) {
        const compressed = await compressPortfolioImage(file);
        const res = await onUploadImage(compressed);
        added.push({
          id: makePortfolioId('gi'),
          url: res.url,
          alt: file.name.replace(/\.[^.]+$/, ''),
          caption: '',
        });
      }
      updateAt(index, { images: [...existing, ...added] });
      onNotify(`${added.length} image${added.length > 1 ? 's' : ''} ajoutée${added.length > 1 ? 's' : ''}.`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Erreur import galerie.', 'error');
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#1e1e1e]">
          Blocs libres ({blocks.length}/{MAX_SECTION_BLOCKS})
        </span>
        <button
          type="button"
          onClick={() => setShowPicker((p) => !p)}
          className="h-7 px-2.5 rounded-[2px] bg-[#3858e9] hover:bg-[#2145e6] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus size={12} />
          <span>Ajouter un bloc</span>
        </button>
      </div>

      {/* Block type picker */}
      {showPicker && (
        <div className="p-2.5 rounded-[2px] border border-[#3858e9]/40 bg-[#f6f7f7] space-y-2.5">
          {(
            [
              { id: 'text', label: 'Textes & titres' },
              { id: 'structure', label: 'Listes, cartes & FAQ' },
              { id: 'media', label: 'Médias, liens & mise en forme' },
            ] as const
          ).map((grp) => (
            <div key={grp.id} className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#757575]">
                {grp.label}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {BLOCK_CATALOG.filter((b) => b.group === grp.id).map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => addBlock(item.kind)}
                    className="px-2 py-1.5 rounded-[2px] border border-[#dcdcde] bg-white hover:border-[#3858e9] hover:bg-[#f4f6ff] text-[10.5px] font-medium text-[#1e1e1e] text-left cursor-pointer truncate"
                  >
                    + {item.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Existing free blocks */}
      {blocks.length === 0 ? (
        <p className="text-[11px] text-[#50575e] leading-relaxed py-2">
          Ajoutez librement des paragraphes, titres, citations, listes, FAQ, boutons, images ou galeries dans cette section.
        </p>
      ) : (
        <div className="space-y-1.5">
          {blocks.map((blk, idx) => {
            const key = blk.id || String(idx);
            const open = expandedId === key;
            return (
              <div
                key={key}
                className="rounded-[2px] border border-[#dcdcde] bg-white overflow-hidden"
              >
                <div className="px-2 py-1.5 bg-[#f6f7f7] flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : key)}
                    className="flex-1 min-w-0 flex items-center gap-1 text-left text-[11px] font-semibold text-[#1e1e1e] cursor-pointer"
                  >
                    {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                    <span className="truncate">{KIND_LABELS[blk.kind] || blk.kind}</span>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveAt(idx, 'up')}
                      aria-label="Monter"
                      className="w-5 h-5 rounded-[2px] hover:bg-[#e0e0e0] disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp size={10} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === blocks.length - 1}
                      onClick={() => moveAt(idx, 'down')}
                      aria-label="Descendre"
                      className="w-5 h-5 rounded-[2px] hover:bg-[#e0e0e0] disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                    >
                      <ArrowDown size={10} />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateAt(idx)}
                      aria-label="Dupliquer"
                      className="w-5 h-5 rounded-[2px] hover:bg-[#e0e0e0] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Copy size={10} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAt(idx)}
                      aria-label="Supprimer"
                      className="w-5 h-5 rounded-[2px] hover:bg-rose-100 text-rose-600 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="p-2.5 space-y-2 border-t border-[#e0e0e0]">
                    {/* Common Title field */}
                    {['heading', 'text', 'callout', 'checklist', 'image', 'gallery', 'video'].includes(blk.kind) && (
                      <div>
                        <label className="block text-[10px] text-[#50575e] mb-0.5">Titre</label>
                        <input
                          type="text"
                          value={blk.title || ''}
                          onChange={(e) => updateAt(idx, { title: e.target.value })}
                          placeholder="Titre du bloc…"
                          className={INPUT_CLS}
                        />
                      </div>
                    )}

                    {/* Long Body */}
                    {['text', 'quote', 'callout'].includes(blk.kind) && (
                      <div>
                        <div className="flex items-center justify-between text-[10px] text-[#50575e] mb-0.5">
                          <span>Texte ({(blk.body || '').length}/{MAX_PORTFOLIO_TEXT_LENGTH})</span>
                        </div>
                        <textarea
                          rows={blk.kind === 'text' ? 5 : 3}
                          maxLength={MAX_PORTFOLIO_TEXT_LENGTH}
                          value={blk.body || ''}
                          onChange={(e) => updateAt(idx, { body: e.target.value })}
                          placeholder="Écrivez librement (plusieurs paragraphes possibles)…"
                          className={TEXTAREA_CLS}
                        />
                      </div>
                    )}

                    {/* Subtitle / Author */}
                    {['heading', 'quote'].includes(blk.kind) && (
                      <div>
                        <label className="block text-[10px] text-[#50575e] mb-0.5">
                          {blk.kind === 'quote' ? 'Auteur / Source' : 'Sous-titre'}
                        </label>
                        <input
                          type="text"
                          value={blk.subtitle || ''}
                          onChange={(e) => updateAt(idx, { subtitle: e.target.value })}
                          className={INPUT_CLS}
                        />
                      </div>
                    )}

                    {/* Alignment */}
                    {['heading', 'text', 'quote'].includes(blk.kind) && (
                      <div className="grid grid-cols-3 gap-1">
                        {(['left', 'center', 'right'] as const).map((al) => (
                          <button
                            key={al}
                            type="button"
                            onClick={() => updateAt(idx, { align: al })}
                            className={`py-1 rounded-[2px] border text-[10px] cursor-pointer ${
                              (blk.align || 'left') === al
                                ? 'border-[#3858e9] bg-[#f4f6ff] text-[#3858e9] font-semibold'
                                : 'border-[#dcdcde] text-[#50575e]'
                            }`}
                          >
                            {al === 'left' ? 'Gauche' : al === 'center' ? 'Centre' : 'Droite'}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Checklist / Badges (one per line) */}
                    {['checklist', 'badges'].includes(blk.kind) && (
                      <div>
                        <label className="block text-[10px] text-[#50575e] mb-0.5">
                          Un élément par ligne ({(blk.values || []).length})
                        </label>
                        <textarea
                          rows={4}
                          value={(blk.values || []).join('\n')}
                          onChange={(e) =>
                            updateAt(idx, {
                              values: e.target.value.split('\n'),
                            })
                          }
                          className={TEXTAREA_CLS}
                        />
                      </div>
                    )}

                    {/* Single Image */}
                    {blk.kind === 'image' && (
                      <div className="space-y-1.5">
                        <input
                          type="url"
                          value={blk.imageUrl || ''}
                          onChange={(e) => updateAt(idx, { imageUrl: e.target.value })}
                          placeholder="URL de l’image (https://...)"
                          className={INPUT_CLS}
                        />
                        <input
                          type="text"
                          value={blk.imageAlt || ''}
                          onChange={(e) => updateAt(idx, { imageAlt: e.target.value })}
                          placeholder="Texte alternatif (description)"
                          className={INPUT_CLS}
                        />
                        <label className="h-7 px-2.5 rounded-[2px] border border-[#3858e9] text-[#3858e9] hover:bg-[#f4f6ff] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer">
                          {uploadingKey === `img-${idx}` ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <Upload size={11} />
                          )}
                          <span>Importer depuis l’appareil</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (f) void handleUploadSingleImage(idx, f);
                            }}
                          />
                        </label>
                      </div>
                    )}

                    {/* Multi-Image Gallery */}
                    {blk.kind === 'gallery' && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-[#50575e]">
                            Images ({(blk.images || []).length}/{MAX_GALLERY_BLOCK_IMAGES})
                          </span>
                          <select
                            value={blk.columns || 3}
                            onChange={(e) =>
                              updateAt(idx, {
                                columns: Number(e.target.value) as 1 | 2 | 3 | 4,
                              })
                            }
                            className="h-6 px-1.5 rounded-[2px] border border-[#8c8f94] text-[10px]"
                          >
                            <option value={1}>1 col</option>
                            <option value={2}>2 col</option>
                            <option value={3}>3 col</option>
                            <option value={4}>4 col</option>
                          </select>
                        </div>
                        <label className="w-full h-7 px-2.5 rounded-[2px] border border-[#3858e9] text-[#3858e9] hover:bg-[#f4f6ff] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer">
                          {uploadingKey === `gal-${idx}` ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <ImageIcon size={11} />
                          )}
                          <span>Importer plusieurs images</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.length) {
                                void handleUploadGalleryFiles(idx, e.target.files);
                              }
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {(blk.images || []).map((img, ii) => (
                          <div key={img.id || ii} className="flex items-center gap-1">
                            <input
                              type="text"
                              value={img.caption || ''}
                              onChange={(e) => {
                                const nextImgs = (blk.images || []).map((im, j) =>
                                  j === ii ? { ...im, caption: e.target.value } : im
                                );
                                updateAt(idx, { images: nextImgs });
                              }}
                              placeholder={`Légende ${ii + 1}…`}
                              className={INPUT_CLS}
                            />
                            <button
                              type="button"
                              aria-label="Retirer l’image"
                              onClick={() =>
                                updateAt(idx, {
                                  images: (blk.images || []).filter((_, j) => j !== ii),
                                })
                              }
                              className="w-6 h-7 rounded-[2px] text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Trash2 size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Video URL */}
                    {blk.kind === 'video' && (
                      <input
                        type="url"
                        value={blk.videoUrl || ''}
                        onChange={(e) => updateAt(idx, { videoUrl: e.target.value })}
                        placeholder="Lien YouTube ou Vimeo…"
                        className={INPUT_CLS}
                      />
                    )}

                    {/* Buttons */}
                    {blk.kind === 'buttons' && (
                      <div className="space-y-1.5">
                        {(blk.buttons || []).map((btn, bi) => (
                          <div key={bi} className="p-1.5 rounded-[2px] bg-[#fafafa] border border-[#e0e0e0] space-y-1">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={btn.label}
                                onChange={(e) => {
                                  const nextBtns = (blk.buttons || []).map((b, j) =>
                                    j === bi ? { ...b, label: e.target.value } : b
                                  );
                                  updateAt(idx, { buttons: nextBtns });
                                }}
                                placeholder="Libellé du bouton"
                                className={INPUT_CLS}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateAt(idx, {
                                    buttons: (blk.buttons || []).filter((_, j) => j !== bi),
                                  })
                                }
                                className="w-6 h-7 text-rose-600 hover:bg-rose-50 rounded-[2px] inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 size={10} />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={btn.url}
                              onChange={(e) => {
                                const nextBtns = (blk.buttons || []).map((b, j) =>
                                  j === bi ? { ...b, url: e.target.value } : b
                                );
                                updateAt(idx, { buttons: nextBtns });
                              }}
                              placeholder="https://... ou #pf-contact"
                              className={INPUT_CLS}
                            />
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateAt(idx, {
                              buttons: [
                                ...(blk.buttons || []),
                                { label: 'Nouveau bouton', url: '#pf-contact', variant: 'secondary' },
                              ],
                            })
                          }
                          className="text-[10.5px] font-medium text-[#3858e9] hover:underline cursor-pointer"
                        >
                          + Ajouter un bouton
                        </button>
                      </div>
                    )}

                    {/* Spacer size */}
                    {blk.kind === 'spacer' && (
                      <div className="grid grid-cols-3 gap-1">
                        {(['sm', 'md', 'lg'] as const).map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => updateAt(idx, { size: sz })}
                            className={`py-1 rounded-[2px] border text-[10px] cursor-pointer ${
                              (blk.size || 'md') === sz
                                ? 'border-[#3858e9] bg-[#f4f6ff] text-[#3858e9] font-semibold'
                                : 'border-[#dcdcde] text-[#50575e]'
                            }`}
                          >
                            {sz === 'sm' ? 'Petit' : sz === 'lg' ? 'Grand' : 'Moyen'}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Structured items (cards, accordion, metrics, steps, timeline, progress) */}
                    {['cards', 'accordion', 'metrics', 'steps', 'timeline', 'progress'].includes(blk.kind) && (
                      <div className="space-y-2">
                        {(blk.items || []).map((it, ii) => (
                          <div key={String(it.id || ii)} className="p-2 rounded-[2px] bg-[#fafafa] border border-[#e0e0e0] space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-semibold text-[#50575e]">
                                Élément {ii + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateAt(idx, {
                                    items: (blk.items || []).filter((_, j) => j !== ii),
                                  })
                                }
                                className="text-rose-600 hover:bg-rose-50 rounded-[2px] p-0.5 cursor-pointer"
                              >
                                <Trash2 size={10} />
                              </button>
                            </div>
                            {blk.kind === 'accordion' && (
                              <>
                                <input
                                  type="text"
                                  value={String(it.question || '')}
                                  onChange={(e) => {
                                    const nextItems = (blk.items || []).map((x, j) =>
                                      j === ii ? { ...x, question: e.target.value } : x
                                    );
                                    updateAt(idx, { items: nextItems });
                                  }}
                                  placeholder="Question…"
                                  className={INPUT_CLS}
                                />
                                <textarea
                                  rows={3}
                                  value={String(it.answer || '')}
                                  onChange={(e) => {
                                    const nextItems = (blk.items || []).map((x, j) =>
                                      j === ii ? { ...x, answer: e.target.value } : x
                                    );
                                    updateAt(idx, { items: nextItems });
                                  }}
                                  placeholder="Réponse détaillée…"
                                  className={TEXTAREA_CLS}
                                />
                              </>
                            )}
                            {blk.kind === 'metrics' && (
                              <div className="grid grid-cols-2 gap-1">
                                <input
                                  type="text"
                                  value={String(it.value || '')}
                                  onChange={(e) => {
                                    const nextItems = (blk.items || []).map((x, j) =>
                                      j === ii ? { ...x, value: e.target.value } : x
                                    );
                                    updateAt(idx, { items: nextItems });
                                  }}
                                  placeholder="Valeur (ex. 120+)"
                                  className={INPUT_CLS}
                                />
                                <input
                                  type="text"
                                  value={String(it.label || '')}
                                  onChange={(e) => {
                                    const nextItems = (blk.items || []).map((x, j) =>
                                      j === ii ? { ...x, label: e.target.value } : x
                                    );
                                    updateAt(idx, { items: nextItems });
                                  }}
                                  placeholder="Libellé"
                                  className={INPUT_CLS}
                                />
                              </div>
                            )}
                            {blk.kind === 'progress' && (
                              <div className="space-y-1">
                                <input
                                  type="text"
                                  value={String(it.label || '')}
                                  onChange={(e) => {
                                    const nextItems = (blk.items || []).map((x, j) =>
                                      j === ii ? { ...x, label: e.target.value } : x
                                    );
                                    updateAt(idx, { items: nextItems });
                                  }}
                                  placeholder="Libellé"
                                  className={INPUT_CLS}
                                />
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={Number(it.value ?? 80)}
                                  onChange={(e) => {
                                    const nextItems = (blk.items || []).map((x, j) =>
                                      j === ii ? { ...x, value: Number(e.target.value) } : x
                                    );
                                    updateAt(idx, { items: nextItems });
                                  }}
                                  className={INPUT_CLS}
                                />
                              </div>
                            )}
                            {['cards', 'steps', 'timeline'].includes(blk.kind) && (
                              <>
                                {blk.kind === 'timeline' && (
                                  <input
                                    type="text"
                                    value={String(it.period || '')}
                                    onChange={(e) => {
                                      const nextItems = (blk.items || []).map((x, j) =>
                                        j === ii ? { ...x, period: e.target.value } : x
                                      );
                                      updateAt(idx, { items: nextItems });
                                    }}
                                    placeholder="Période / année"
                                    className={INPUT_CLS}
                                  />
                                )}
                                <input
                                  type="text"
                                  value={String(it.title || '')}
                                  onChange={(e) => {
                                    const nextItems = (blk.items || []).map((x, j) =>
                                      j === ii ? { ...x, title: e.target.value } : x
                                    );
                                    updateAt(idx, { items: nextItems });
                                  }}
                                  placeholder="Titre"
                                  className={INPUT_CLS}
                                />
                                <textarea
                                  rows={2}
                                  value={String(it.description || '')}
                                  onChange={(e) => {
                                    const nextItems = (blk.items || []).map((x, j) =>
                                      j === ii ? { ...x, description: e.target.value } : x
                                    );
                                    updateAt(idx, { items: nextItems });
                                  }}
                                  placeholder="Description…"
                                  className={TEXTAREA_CLS}
                                />
                              </>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            const blank =
                              blk.kind === 'accordion'
                                ? { id: makePortfolioId('q'), question: 'Nouvelle question ?', answer: '' }
                                : blk.kind === 'metrics'
                                  ? { id: makePortfolioId('m'), value: '0', label: 'Indicateur' }
                                  : blk.kind === 'progress'
                                    ? { id: makePortfolioId('pr'), label: 'Compétence', value: 75 }
                                    : blk.kind === 'timeline'
                                      ? { id: makePortfolioId('tl'), period: '2026', title: 'Nouvelle étape', description: '' }
                                      : blk.kind === 'steps'
                                        ? { id: makePortfolioId('st'), step: String((blk.items || []).length + 1).padStart(2, '0'), title: 'Étape', description: '' }
                                        : { id: makePortfolioId('c'), title: 'Nouvelle carte', description: '' };
                            updateAt(idx, { items: [...(blk.items || []), blank] });
                          }}
                          className="text-[10.5px] font-medium text-[#3858e9] hover:underline cursor-pointer"
                        >
                          + Ajouter un élément
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
