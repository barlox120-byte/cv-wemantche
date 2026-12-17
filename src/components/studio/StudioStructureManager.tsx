import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { CVDocument, CVSectionKey } from '../../types/wemantche';
import { CV_SECTION_META, INITIAL_CV_DOCUMENT } from '../../data/defaultData';

interface StudioStructureManagerProps {
  activeCv: CVDocument;
  setActiveCv: (updater: CVDocument | ((prev: CVDocument) => CVDocument)) => void;
  notify: (text: string, kind?: 'info' | 'success' | 'error') => void;
}

export function StudioStructureManager({
  activeCv,
  setActiveCv,
  notify,
}: StudioStructureManagerProps) {
  const allKeys = Object.keys(CV_SECTION_META) as CVSectionKey[];
  const inactiveKeys = allKeys.filter((k) => !activeCv.sectionOrder.includes(k));

  const moveSection = (key: CVSectionKey, dir: -1 | 1) => {
    setActiveCv((prev) => {
      const order = [...prev.sectionOrder];
      const idx = order.indexOf(key);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= order.length) return prev;
      [order[idx], order[nextIdx]] = [order[nextIdx], order[idx]];
      return { ...prev, sectionOrder: order };
    });
  };

  const toggleVisibility = (key: CVSectionKey) => {
    setActiveCv((prev) => {
      const hidden = prev.hiddenSections.includes(key)
        ? prev.hiddenSections.filter((x) => x !== key)
        : [...prev.hiddenSections, key];
      return { ...prev, hiddenSections: hidden };
    });
  };

  const activateSection = (key: CVSectionKey) => {
    setActiveCv((prev) => ({
      ...prev,
      sectionOrder: prev.sectionOrder.includes(key)
        ? prev.sectionOrder
        : [...prev.sectionOrder, key],
      hiddenSections: prev.hiddenSections.filter((x) => x !== key),
    }));
    notify(`Rubrique « ${CV_SECTION_META[key]?.label} » ajoutée au CV.`, 'info');
  };

  const resetOrder = () => {
    setActiveCv((prev) => ({
      ...prev,
      sectionOrder: [...INITIAL_CV_DOCUMENT.sectionOrder],
      hiddenSections: [],
    }));
    notify('Ordre standard des rubriques rétabli.', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#0B1F33]">
            Ordre &amp; visibilité des rubriques
          </h2>
          <p className="text-xs text-[#5B7083] mt-0.5">
            Réorganisez la hiérarchie de votre CV A4 ou masquez temporairement certaines sections.
          </p>
        </div>

        <button
          type="button"
          onClick={resetOrder}
          className="px-3 py-1.5 text-xs font-semibold text-[#5B7083] hover:text-[#0B1F33] border border-[#DCE7F0] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw size={13} />
          <span>Ordre standard</span>
        </button>
      </div>

      {/* Ordered Sections */}
      <div className="space-y-1.5">
        {activeCv.sectionOrder.map((key, idx) => {
          const hidden = activeCv.hiddenSections.includes(key);
          return (
            <div
              key={key}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[#DCE7F0] bg-[#F4F8FC] text-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono tabular-nums text-[11px] text-[#5B7083] w-5">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span
                  className={
                    hidden
                      ? 'line-through text-[#5B7083] truncate'
                      : 'font-semibold text-[#0B1F33] truncate'
                  }
                >
                  {CV_SECTION_META[key]?.label || key}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSection(key, -1)}
                  aria-label="Monter la rubrique"
                  className="p-1.5 text-[#5B7083] hover:text-[#0B1F33] disabled:opacity-30 cursor-pointer rounded-md hover:bg-white"
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  disabled={idx === activeCv.sectionOrder.length - 1}
                  onClick={() => moveSection(key, 1)}
                  aria-label="Descendre la rubrique"
                  className="p-1.5 text-[#5B7083] hover:text-[#0B1F33] disabled:opacity-30 cursor-pointer rounded-md hover:bg-white"
                >
                  <ArrowDown size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => toggleVisibility(key)}
                  aria-label={hidden ? 'Afficher la rubrique' : 'Masquer la rubrique'}
                  className="p-1.5 text-[#0057B8] cursor-pointer rounded-md hover:bg-white"
                >
                  {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Inactive / Optional Sections */}
      {inactiveKeys.length > 0 && (
        <div className="pt-5 border-t border-[#DCE7F0] space-y-3">
          <div>
            <h3 className="text-xs font-bold text-[#0B1F33]">
              Rubriques complémentaires disponibles ({inactiveKeys.length})
            </h3>
            <p className="text-xs text-[#5B7083] mt-0.5">
              Ajoutez ces sections optionnelles à votre CV selon votre parcours.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {inactiveKeys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => activateSection(key)}
                className="px-3 py-2 rounded-xl bg-white hover:bg-[#F4F8FC] border border-[#DCE7F0] text-xs font-semibold text-[#0B1F33] flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <span>{CV_SECTION_META[key]?.label || key}</span>
                <Plus size={14} className="text-[#0057B8] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
