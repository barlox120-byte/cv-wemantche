import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CVDocument, PortfolioData, PortfolioSection } from '../../types/wemantche';
import { compressPortfolioImage, makePortfolioId } from '../../utils/portfolioHelpers';
import {
  buildManagedItemsPatch,
  EditableRecord,
  getEffectiveAboutContent,
  getEffectiveMarqueeWords,
  getEffectiveSectionItems,
  moveItemInArray,
  parseMultilineList,
} from '../../utils/portfolioSectionEditors';

interface PortfolioSectionContentEditorsProps {
  section: PortfolioSection;
  cv: CVDocument;
  data: PortfolioData;
  onUpdateSectionData: (patch: Record<string, unknown>) => void;
  onUploadImage?: (dataUrl: string) => Promise<{ url: string; storage: 'inline' | 'upload' }>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0057B8]/40';
const INPUT_CLS =
  `w-full h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] ${FOCUS_RING}`;
const TEXTAREA_CLS =
  `w-full px-3 py-2 rounded-lg border border-[#DCE7F0] bg-white text-xs text-[#0B1F33] leading-relaxed ${FOCUS_RING}`;
const ADD_BTN_CLS =
  `h-8 px-3 rounded-lg border border-dashed border-[#0057B8]/40 bg-white hover:bg-[#F4F8FF] text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${FOCUS_RING}`;

function ItemCardHeader({
  label,
  index,
  total,
  onMoveUp,
  onMoveDown,
  onDelete,
  deleteLabel,
}: {
  label: string;
  index: number;
  total: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  deleteLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-bold text-[#0057B8] truncate">{label}</span>
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          disabled={index === 0}
          onClick={onMoveUp}
          className="p-1 rounded hover:bg-[#E2E8F0] text-[#475569] disabled:opacity-30 cursor-pointer"
          aria-label={`Monter ${label}`}
          title="Monter"
        >
          <ArrowUp size={12} />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={onMoveDown}
          className="p-1 rounded hover:bg-[#E2E8F0] text-[#475569] disabled:opacity-30 cursor-pointer"
          aria-label={`Descendre ${label}`}
          title="Descendre"
        >
          <ArrowDown size={12} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="p-1 rounded hover:bg-red-50 text-red-600 cursor-pointer"
          aria-label={deleteLabel}
          title="Supprimer"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}

function ResetFromCvButton({
  onClick,
  label = 'Recharger depuis mon CV',
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[11px] font-medium text-[#5B7083] hover:text-[#0057B8] inline-flex items-center gap-1 cursor-pointer"
    >
      <RotateCcw size={11} />
      <span>{label}</span>
    </button>
  );
}

export function PortfolioSectionContentEditors({
  section,
  cv,
  data,
  onUpdateSectionData,
  onUploadImage,
  onNotify,
}: PortfolioSectionContentEditorsProps) {
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadTargetRef = useRef<{
    kind: 'about' | 'gallery-item' | 'gallery-new';
    itemIndex?: number;
  } | null>(null);

  const items = getEffectiveSectionItems(section, cv, data);
  const commitItems = (nextItems: EditableRecord[]) => {
    onUpdateSectionData(buildManagedItemsPatch(nextItems));
  };
  const updateItem = (idx: number, patch: EditableRecord) => {
    commitItems(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };
  const removeItem = (idx: number) => {
    commitItems(items.filter((_, i) => i !== idx));
  };
  const moveItem = (idx: number, dir: 'up' | 'down') => {
    commitItems(moveItemInArray(items, idx, dir));
  };

  const resetItemsToCvDefault = () => {
    onUpdateSectionData({ items: [], managed: false });
    onNotify('Contenu resynchronisé avec les données par défaut.', 'info');
  };

  const triggerUpload = (target: { kind: 'about' | 'gallery-item' | 'gallery-new'; itemIndex?: number }) => {
    if (!onUploadImage) return;
    pendingUploadTargetRef.current = target;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (file: File | undefined) => {
    const target = pendingUploadTargetRef.current;
    pendingUploadTargetRef.current = null;
    if (!file || !onUploadImage || !target) return;

    const key = target.kind === 'gallery-item' ? `g-${target.itemIndex}` : target.kind;
    setUploadingKey(key);
    try {
      const compressed = await compressPortfolioImage(file);
      const uploaded = await onUploadImage(compressed);
      if (target.kind === 'about') {
        onUpdateSectionData({ imageUrl: uploaded.url, imageId: '' });
      } else if (target.kind === 'gallery-item' && typeof target.itemIndex === 'number') {
        updateItem(target.itemIndex, { imageUrl: uploaded.url, imageId: '' });
      } else if (target.kind === 'gallery-new') {
        const cleanLabel = file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Image';
        commitItems([
          ...items,
          {
            id: makePortfolioId('gal'),
            title: cleanLabel,
            imageUrl: uploaded.url,
            description: '',
          },
        ]);
      }
      onNotify('Image importée avec succès.', 'success');
    } catch (err: unknown) {
      onNotify(
        err instanceof Error ? err.message : 'Impossible d’importer cette image.',
        'error'
      );
    } finally {
      setUploadingKey(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(e) => void handleFileChange(e.target.files?.[0])}
    />
  );

  // ── ABOUT ──────────────────────────────────────────────────────────────────
  if (section.type === 'about') {
    const effective = getEffectiveAboutContent(section, cv, data);
    const isManaged = section.data?.managed === true;
    return (
      <div className="space-y-3 pt-1">
        {hiddenFileInput}
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[#334155]">Texte de présentation</span>
          <textarea
            rows={4}
            value={effective.body}
            onChange={(e) =>
              onUpdateSectionData({
                body: e.target.value,
                bullets: effective.bullets,
                managed: true,
              })
            }
            placeholder="Présentez votre parcours, votre approche et ce qui vous différencie…"
            className={TEXTAREA_CLS}
          />
        </label>
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[#334155]">
            Points forts / Mots-clés (un par ligne)
          </span>
          <textarea
            rows={4}
            value={effective.bullets.join('\n')}
            onChange={(e) =>
              onUpdateSectionData({
                body: effective.body,
                bullets: parseMultilineList(e.target.value),
                managed: true,
              })
            }
            placeholder={'Ex: Pilotage produit\nDesign d’interfaces\nDéveloppement web'}
            className={TEXTAREA_CLS}
          />
        </label>
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold text-[#334155]">Image (optionnel)</span>
          <div className="flex flex-wrap gap-1.5">
            <select
              value={String(section.data?.imageId || '')}
              onChange={(e) => onUpdateSectionData({ imageId: e.target.value, imageUrl: '' })}
              className={`flex-1 min-w-[140px] ${INPUT_CLS}`}
            >
              <option value="">Aucune image</option>
              {data.galleryImages.map((img) => (
                <option key={img.id} value={img.id}>
                  {img.label}
                </option>
              ))}
            </select>
            {onUploadImage && (
              <button
                type="button"
                disabled={uploadingKey === 'about'}
                onClick={() => triggerUpload({ kind: 'about' })}
                className="h-9 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-[#0057B8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {uploadingKey === 'about' ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                <span>Importer</span>
              </button>
            )}
          </div>
          <input
            type="url"
            value={String(section.data?.imageUrl || '')}
            onChange={(e) => onUpdateSectionData({ imageUrl: e.target.value })}
            placeholder="Ou collez l’adresse d’une image (https://...)"
            className={INPUT_CLS}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Bouton (optionnel)</span>
            <input
              type="text"
              value={String(section.data?.ctaLabel || '')}
              onChange={(e) => onUpdateSectionData({ ctaLabel: e.target.value })}
              placeholder="ex: Discuter ensemble"
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Lien du bouton</span>
            <input
              type="text"
              value={String(section.data?.ctaUrl || '')}
              onChange={(e) => onUpdateSectionData({ ctaUrl: e.target.value })}
              placeholder="#pf-contact ou https://..."
              className={INPUT_CLS}
            />
          </label>
        </div>
        {isManaged && (
          <ResetFromCvButton
            onClick={() => {
              onUpdateSectionData({ body: '', bullets: [], managed: false });
              onNotify('Présentation resynchronisée avec votre CV.', 'info');
            }}
          />
        )}
      </div>
    );
  }

  // ── EXPERIENCE ─────────────────────────────────────────────────────────────
  if (section.type === 'experience') {
    const isManaged = section.data?.managed === true;
    return (
      <div className="space-y-2.5 pt-1">
        {isManaged && (
          <div className="flex justify-end">
            <ResetFromCvButton onClick={resetItemsToCvDefault} />
          </div>
        )}
        {items.length === 0 && (
          <p className="text-[11px] text-[#64748B] p-3 rounded-lg bg-white border border-dashed border-[#DCE7F0]">
            Aucune expérience affichée. Ajoutez-en une ci-dessous.
          </p>
        )}
        {items.map((exp, idx) => (
          <div key={String(exp.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(exp.role || `Expérience ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer cette expérience"
            />
            <input
              type="text"
              value={String(exp.role || '')}
              onChange={(e) => updateItem(idx, { role: e.target.value })}
              placeholder="Poste / Fonction"
              className={INPUT_CLS}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={String(exp.company || '')}
                onChange={(e) => updateItem(idx, { company: e.target.value })}
                placeholder="Entreprise / Client"
                className={INPUT_CLS}
              />
              <input
                type="text"
                value={String(exp.period || '')}
                onChange={(e) => updateItem(idx, { period: e.target.value })}
                placeholder="Période (ex: 2022 - 2025)"
                className={INPUT_CLS}
              />
            </div>
            <input
              type="text"
              value={String(exp.location || '')}
              onChange={(e) => updateItem(idx, { location: e.target.value })}
              placeholder="Lieu (optionnel)"
              className={INPUT_CLS}
            />
            <textarea
              rows={3}
              value={String(exp.description || '')}
              onChange={(e) => updateItem(idx, { description: e.target.value })}
              placeholder="Missions et résultats clés"
              className={TEXTAREA_CLS}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              {
                id: makePortfolioId('exp'),
                role: '',
                company: '',
                location: '',
                period: '',
                description: '',
              },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter une expérience</span>
        </button>
      </div>
    );
  }

  // ── SKILLS ─────────────────────────────────────────────────────────────────
  if (section.type === 'skills') {
    const isManaged = section.data?.managed === true;
    return (
      <div className="space-y-2.5 pt-1">
        {isManaged && (
          <div className="flex justify-end">
            <ResetFromCvButton onClick={resetItemsToCvDefault} />
          </div>
        )}
        {items.length === 0 && (
          <p className="text-[11px] text-[#64748B] p-3 rounded-lg bg-white border border-dashed border-[#DCE7F0]">
            Aucune compétence affichée. Ajoutez-en une ci-dessous.
          </p>
        )}
        {items.map((sk, idx) => {
          const level = Math.min(5, Math.max(1, Number(sk.level) || 3));
          return (
            <div key={String(sk.id || idx)} className="p-2.5 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
              <ItemCardHeader
                label={String(sk.name || `Compétence ${idx + 1}`)}
                index={idx}
                total={items.length}
                onMoveUp={() => moveItem(idx, 'up')}
                onMoveDown={() => moveItem(idx, 'down')}
                onDelete={() => removeItem(idx)}
                deleteLabel="Supprimer cette compétence"
              />
              <input
                type="text"
                value={String(sk.name || '')}
                onChange={(e) => updateItem(idx, { name: e.target.value })}
                placeholder="Nom de la compétence"
                className={INPUT_CLS}
              />
              <div className="flex items-center gap-2.5">
                <span className="text-[11px] text-[#5B7083] shrink-0">Niveau</span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={level}
                  onChange={(e) => updateItem(idx, { level: Number(e.target.value) })}
                  className="flex-1 accent-[#0057B8]"
                  aria-label={`Niveau pour ${String(sk.name || 'compétence')}`}
                />
                <span className="text-[11px] font-mono font-bold text-[#0B1F33] w-8 text-right tabular-nums">
                  {level}/5
                </span>
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              { id: makePortfolioId('sk'), name: '', level: 4 },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter une compétence</span>
        </button>
      </div>
    );
  }

  // ── STATS ──────────────────────────────────────────────────────────────────
  if (section.type === 'stats') {
    return (
      <div className="space-y-2.5 pt-1">
        {items.map((st, idx) => (
          <div key={String(st.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(st.label || `Chiffre ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer ce chiffre"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={String(st.value || '')}
                onChange={(e) => updateItem(idx, { value: e.target.value })}
                placeholder="ex: +40, 98%, 6 ans"
                className={INPUT_CLS}
              />
              <input
                type="text"
                value={String(st.label || '')}
                onChange={(e) => updateItem(idx, { label: e.target.value })}
                placeholder="Libellé (ex: Projets livrés)"
                className={INPUT_CLS}
              />
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              { id: makePortfolioId('st'), value: '', label: '' },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter un chiffre clé</span>
        </button>
      </div>
    );
  }

  // ── TEAM / EXPERTS ─────────────────────────────────────────────────────────
  if (section.type === 'team') {
    return (
      <div className="space-y-2.5 pt-1">
        {items.map((ex, idx) => (
          <div key={String(ex.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(ex.name || `Membre ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer ce profil"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={String(ex.name || '')}
                onChange={(e) => updateItem(idx, { name: e.target.value })}
                placeholder="Nom / Entreprise"
                className={INPUT_CLS}
              />
              <input
                type="text"
                value={String(ex.role || '')}
                onChange={(e) => updateItem(idx, { role: e.target.value })}
                placeholder="Rôle / Spécialité"
                className={INPUT_CLS}
              />
            </div>
            <textarea
              rows={2}
              value={String(ex.bio || '')}
              onChange={(e) => updateItem(idx, { bio: e.target.value })}
              placeholder="Présentation courte"
              className={TEXTAREA_CLS}
            />
            {data.galleryImages.length > 0 && (
              <select
                value={String(ex.imageId || '')}
                onChange={(e) => updateItem(idx, { imageId: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="">Aucune photo</option>
                {data.galleryImages.map((img) => (
                  <option key={img.id} value={img.id}>
                    {img.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              { id: makePortfolioId('exp-card'), name: '', role: '', bio: '', imageId: '' },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter un profil</span>
        </button>
      </div>
    );
  }

  // ── TESTIMONIALS ───────────────────────────────────────────────────────────
  if (section.type === 'testimonials') {
    return (
      <div className="space-y-2.5 pt-1">
        {items.map((tm, idx) => (
          <div key={String(tm.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(tm.author || `Témoignage ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer ce témoignage"
            />
            <textarea
              rows={3}
              value={String(tm.quote || '')}
              onChange={(e) => updateItem(idx, { quote: e.target.value })}
              placeholder="Citation ou retour d’expérience"
              className={TEXTAREA_CLS}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={String(tm.author || '')}
                onChange={(e) => updateItem(idx, { author: e.target.value })}
                placeholder="Auteur"
                className={INPUT_CLS}
              />
              <input
                type="text"
                value={String(tm.role || '')}
                onChange={(e) => updateItem(idx, { role: e.target.value })}
                placeholder="Poste"
                className={INPUT_CLS}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={String(tm.company || '')}
                onChange={(e) => updateItem(idx, { company: e.target.value })}
                placeholder="Entreprise"
                className={INPUT_CLS}
              />
              <select
                value={String(Math.min(5, Math.max(1, Number(tm.rating) || 5)))}
                onChange={(e) => updateItem(idx, { rating: Number(e.target.value) })}
                className={INPUT_CLS}
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    Note : {n}/5
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              {
                id: makePortfolioId('tm'),
                author: '',
                role: '',
                company: '',
                quote: '',
                rating: 5,
              },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter un témoignage</span>
        </button>
      </div>
    );
  }

  // ── TIMELINE ───────────────────────────────────────────────────────────────
  if (section.type === 'timeline') {
    return (
      <div className="space-y-2.5 pt-1">
        {items.map((tl, idx) => (
          <div key={String(tl.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(tl.title || `Étape ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer cette étape"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={String(tl.period || '')}
                onChange={(e) => updateItem(idx, { period: e.target.value })}
                placeholder="Période (ex: 2024 — Aujourd’hui)"
                className={INPUT_CLS}
              />
              <input
                type="text"
                value={String(tl.subtitle || '')}
                onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
                placeholder="Sous-titre / Organisation"
                className={INPUT_CLS}
              />
            </div>
            <input
              type="text"
              value={String(tl.title || '')}
              onChange={(e) => updateItem(idx, { title: e.target.value })}
              placeholder="Titre de l’étape"
              className={INPUT_CLS}
            />
            <textarea
              rows={2}
              value={String(tl.description || '')}
              onChange={(e) => updateItem(idx, { description: e.target.value })}
              placeholder="Description"
              className={TEXTAREA_CLS}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              { id: makePortfolioId('tl'), period: '', title: '', subtitle: '', description: '' },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter une étape</span>
        </button>
      </div>
    );
  }

  // ── PROCESS ────────────────────────────────────────────────────────────────
  if (section.type === 'process') {
    return (
      <div className="space-y-2.5 pt-1">
        {items.map((pr, idx) => (
          <div key={String(pr.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(pr.title || `Étape ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer cette étape"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={String(pr.step || String(idx + 1).padStart(2, '0'))}
                onChange={(e) => updateItem(idx, { step: e.target.value })}
                placeholder="01"
                className={INPUT_CLS}
              />
              <input
                type="text"
                value={String(pr.title || '')}
                onChange={(e) => updateItem(idx, { title: e.target.value })}
                placeholder="Nom de l’étape"
                className={`sm:col-span-2 ${INPUT_CLS}`}
              />
            </div>
            <textarea
              rows={2}
              value={String(pr.description || '')}
              onChange={(e) => updateItem(idx, { description: e.target.value })}
              placeholder="Ce que vous faites à cette étape"
              className={TEXTAREA_CLS}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              {
                id: makePortfolioId('pr'),
                step: String(items.length + 1).padStart(2, '0'),
                title: '',
                description: '',
              },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter une étape</span>
        </button>
      </div>
    );
  }

  // ── CTA BANNER ─────────────────────────────────────────────────────────────
  if (section.type === 'cta') {
    return (
      <div className="space-y-3 pt-1">
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[#334155]">Message principal</span>
          <textarea
            rows={3}
            value={String(section.data?.body || '')}
            onChange={(e) => onUpdateSectionData({ body: e.target.value })}
            placeholder="Invitez les recruteurs ou clients à vous contacter…"
            className={TEXTAREA_CLS}
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Bouton principal</span>
            <input
              type="text"
              value={String(section.data?.ctaLabel || '')}
              onChange={(e) => onUpdateSectionData({ ctaLabel: e.target.value })}
              placeholder="Me contacter"
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Lien principal</span>
            <input
              type="text"
              value={String(section.data?.ctaUrl || '')}
              onChange={(e) => onUpdateSectionData({ ctaUrl: e.target.value })}
              placeholder="#pf-contact ou https://..."
              className={INPUT_CLS}
            />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Bouton secondaire</span>
            <input
              type="text"
              value={String(section.data?.secondaryCtaLabel || '')}
              onChange={(e) => onUpdateSectionData({ secondaryCtaLabel: e.target.value })}
              placeholder="Optionnel"
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Lien secondaire</span>
            <input
              type="text"
              value={String(section.data?.secondaryCtaUrl || '')}
              onChange={(e) => onUpdateSectionData({ secondaryCtaUrl: e.target.value })}
              placeholder="https://..."
              className={INPUT_CLS}
            />
          </label>
        </div>
      </div>
    );
  }

  // ── QUOTE ──────────────────────────────────────────────────────────────────
  if (section.type === 'quote') {
    return (
      <div className="space-y-3 pt-1">
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[#334155]">Texte de la citation</span>
          <textarea
            rows={4}
            value={String(section.data?.body || '')}
            onChange={(e) => onUpdateSectionData({ body: e.target.value })}
            placeholder="Votre phrase forte ou votre manifeste…"
            className={TEXTAREA_CLS}
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Auteur</span>
            <input
              type="text"
              value={String(section.data?.quoteAuthor || '')}
              onChange={(e) => onUpdateSectionData({ quoteAuthor: e.target.value })}
              placeholder="ex: Jean Dupont"
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Rôle / Contexte</span>
            <input
              type="text"
              value={String(section.data?.quoteRole || '')}
              onChange={(e) => onUpdateSectionData({ quoteRole: e.target.value })}
              placeholder="ex: Designer produit"
              className={INPUT_CLS}
            />
          </label>
        </div>
      </div>
    );
  }

  // ── GALLERY ────────────────────────────────────────────────────────────────
  if (section.type === 'gallery') {
    return (
      <div className="space-y-2.5 pt-1">
        {hiddenFileInput}
        {items.map((img, idx) => (
          <div key={String(img.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(img.title || `Image ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer cette image"
            />
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={String(img.imageUrl || '')}
                onChange={(e) => updateItem(idx, { imageUrl: e.target.value, imageId: '' })}
                placeholder="Adresse de l’image (https://...)"
                className={`flex-1 ${INPUT_CLS}`}
              />
              {onUploadImage && (
                <button
                  type="button"
                  disabled={uploadingKey === `g-${idx}`}
                  onClick={() => triggerUpload({ kind: 'gallery-item', itemIndex: idx })}
                  className="h-9 px-2.5 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-[#0057B8] text-xs font-semibold inline-flex items-center cursor-pointer shrink-0"
                  title="Importer depuis l’appareil"
                  aria-label="Importer une image"
                >
                  {uploadingKey === `g-${idx}` ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                </button>
              )}
            </div>
            {data.galleryImages.length > 0 && (
              <select
                value={String(img.imageId || '')}
                onChange={(e) => {
                  const picked = data.galleryImages.find((g) => g.id === e.target.value);
                  updateItem(idx, {
                    imageId: e.target.value,
                    imageUrl: picked?.url || String(img.imageUrl || ''),
                  });
                }}
                className={INPUT_CLS}
              >
                <option value="">Ou choisir dans ma galerie</option>
                {data.galleryImages.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={String(img.title || '')}
              onChange={(e) => updateItem(idx, { title: e.target.value })}
              placeholder="Légende / Titre"
              className={INPUT_CLS}
            />
            <textarea
              rows={2}
              value={String(img.description || '')}
              onChange={(e) => updateItem(idx, { description: e.target.value })}
              placeholder="Description courte (optionnel)"
              className={TEXTAREA_CLS}
            />
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              commitItems([
                ...items,
                { id: makePortfolioId('gal'), title: '', imageUrl: '', description: '' },
              ])
            }
            className={ADD_BTN_CLS}
          >
            <Plus size={13} />
            <span>Ajouter une image</span>
          </button>
          {onUploadImage && (
            <button
              type="button"
              disabled={uploadingKey === 'gallery-new'}
              onClick={() => triggerUpload({ kind: 'gallery-new' })}
              className="h-8 px-3 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-[#0B1F33] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {uploadingKey === 'gallery-new' ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              <span>Importer un fichier</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── MARQUEE ────────────────────────────────────────────────────────────────
  if (section.type === 'marquee') {
    const words = getEffectiveMarqueeWords(section, data);
    return (
      <div className="space-y-2.5 pt-1">
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[#334155]">
            Mots affichés dans le bandeau défilant (un par ligne)
          </span>
          <textarea
            rows={5}
            value={words.join('\n')}
            onChange={(e) =>
              onUpdateSectionData({
                badges: parseMultilineList(e.target.value),
                managed: true,
              })
            }
            placeholder={'Stratégie\nDesign\nProduit\nPerformance'}
            className={TEXTAREA_CLS}
          />
        </label>
        <p className="text-[10.5px] text-[#64748B]">
          Chaque ligne apparaît comme un élément séparé dans le ruban animé.
        </p>
      </div>
    );
  }

  // ── COMPARISON ─────────────────────────────────────────────────────────────
  if (section.type === 'comparison') {
    return (
      <div className="space-y-2.5 pt-1">
        {items.map((col, idx) => (
          <div key={String(col.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(col.title || `Colonne ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer cette colonne"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(col.highlighted)}
                  onChange={(e) => updateItem(idx, { highlighted: e.target.checked })}
                  className="accent-[#0057B8]"
                />
                <span>Mettre en avant</span>
              </label>
            </div>
            <input
              type="text"
              value={String(col.title || '')}
              onChange={(e) => updateItem(idx, { title: e.target.value })}
              placeholder="Titre (ex: Avant / Après)"
              className={INPUT_CLS}
            />
            <input
              type="text"
              value={String(col.subtitle || '')}
              onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
              placeholder="Sous-titre (optionnel)"
              className={INPUT_CLS}
            />
            <textarea
              rows={3}
              value={Array.isArray(col.bullets) ? (col.bullets as string[]).join('\n') : ''}
              onChange={(e) => updateItem(idx, { bullets: parseMultilineList(e.target.value) })}
              placeholder="Un point par ligne"
              className={TEXTAREA_CLS}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              {
                id: makePortfolioId('cmp'),
                title: '',
                subtitle: '',
                bullets: [],
                highlighted: false,
              },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter une colonne</span>
        </button>
      </div>
    );
  }

  // ── METRICS ────────────────────────────────────────────────────────────────
  if (section.type === 'metrics') {
    return (
      <div className="space-y-2.5 pt-1">
        {items.map((mt, idx) => (
          <div key={String(mt.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(mt.label || `Indicateur ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer cet indicateur"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={String(mt.value || '')}
                onChange={(e) => updateItem(idx, { value: e.target.value })}
                placeholder="ex: +120%"
                className={INPUT_CLS}
              />
              <input
                type="text"
                value={String(mt.label || '')}
                onChange={(e) => updateItem(idx, { label: e.target.value })}
                placeholder="ex: Croissance"
                className={INPUT_CLS}
              />
            </div>
            <input
              type="text"
              value={String(mt.subtitle || '')}
              onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
              placeholder="Précision (ex: sur 12 mois)"
              className={INPUT_CLS}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              { id: makePortfolioId('mt'), value: '', label: '', subtitle: '' },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter un indicateur</span>
        </button>
      </div>
    );
  }

  // ── HIGHLIGHTS ─────────────────────────────────────────────────────────────
  if (section.type === 'highlights') {
    return (
      <div className="space-y-2.5 pt-1">
        {items.map((hl, idx) => (
          <div key={String(hl.id || idx)} className="p-3 rounded-lg border border-[#DCE7F0] bg-white space-y-2">
            <ItemCardHeader
              label={String(hl.title || `Point fort ${idx + 1}`)}
              index={idx}
              total={items.length}
              onMoveUp={() => moveItem(idx, 'up')}
              onMoveDown={() => moveItem(idx, 'down')}
              onDelete={() => removeItem(idx)}
              deleteLabel="Supprimer ce point fort"
            />
            <input
              type="text"
              value={String(hl.subtitle || '')}
              onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
              placeholder="Étiquette courte (optionnel)"
              className={INPUT_CLS}
            />
            <input
              type="text"
              value={String(hl.title || '')}
              onChange={(e) => updateItem(idx, { title: e.target.value })}
              placeholder="Titre"
              className={INPUT_CLS}
            />
            <textarea
              rows={2}
              value={String(hl.description || '')}
              onChange={(e) => updateItem(idx, { description: e.target.value })}
              placeholder="Description"
              className={TEXTAREA_CLS}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            commitItems([
              ...items,
              { id: makePortfolioId('hl'), subtitle: '', title: '', description: '' },
            ])
          }
          className={ADD_BTN_CLS}
        >
          <Plus size={13} />
          <span>Ajouter un point fort</span>
        </button>
      </div>
    );
  }

  // ── VIDEO ──────────────────────────────────────────────────────────────────
  if (section.type === 'video') {
    return (
      <div className="space-y-3 pt-1">
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[#334155]">
            Lien de la vidéo (YouTube, Vimeo ou Loom)
          </span>
          <input
            type="url"
            value={String(section.data?.videoUrl || '')}
            onChange={(e) => onUpdateSectionData({ videoUrl: e.target.value })}
            placeholder="https://www.youtube.com/watch?v=..."
            className={INPUT_CLS}
          />
        </label>
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[#334155]">Description (optionnel)</span>
          <textarea
            rows={3}
            value={String(section.data?.body || '')}
            onChange={(e) => onUpdateSectionData({ body: e.target.value })}
            placeholder="Présentez brièvement ce que montre la vidéo…"
            className={TEXTAREA_CLS}
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Bouton (optionnel)</span>
            <input
              type="text"
              value={String(section.data?.ctaLabel || '')}
              onChange={(e) => onUpdateSectionData({ ctaLabel: e.target.value })}
              placeholder="ex: Voir l’étude de cas"
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#334155]">Lien du bouton</span>
            <input
              type="text"
              value={String(section.data?.ctaUrl || '')}
              onChange={(e) => onUpdateSectionData({ ctaUrl: e.target.value })}
              placeholder="https://..."
              className={INPUT_CLS}
            />
          </label>
        </div>
      </div>
    );
  }

  return null;
}
