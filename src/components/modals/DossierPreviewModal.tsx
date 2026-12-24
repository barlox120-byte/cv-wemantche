import React from 'react';
import { Printer, X } from 'lucide-react';
import type { CVDocument, CoverLetterDocument } from '../../types/wemantche';
import { CVRenderer } from '../renderers/CVRenderer';
import { CoverLetterRenderer } from '../renderers/CoverLetterRenderer';

interface DossierPreviewModalProps {
  cv: CVDocument;
  letter: CoverLetterDocument;
  canExport: boolean;
  onRequireUpgrade: () => void;
  onClose: () => void;
}

export function DossierPreviewModal({
  cv,
  letter,
  canExport,
  onRequireUpgrade,
  onClose,
}: DossierPreviewModalProps) {
  const handlePrintDossier = () => {
    if (!canExport) {
      onRequireUpgrade();
      return;
    }
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050A38]/65 backdrop-blur-xs flex flex-col dossier-print-root"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col w-full h-full max-w-[920px] mx-auto bg-[#F4F8FF] shadow-2xl overflow-hidden"
      >
        <div className="no-print shrink-0 px-5 py-3.5 bg-white border-b border-[#DCE7F0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#050A38] truncate">
              Dossier de candidature complet (CV + Lettre assortie)
            </h2>
            <p className="text-[11px] text-[#64748B] truncate">
              {cv.docTitle || 'CV'} · {letter.docTitle || 'Lettre de motivation'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintDossier}
              className="h-9 px-3.5 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Printer size={14} />
              <span>{canExport ? 'Exporter dossier PDF' : 'Débloquer l’export PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’aperçu du dossier"
              className="w-9 h-9 rounded-lg border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-[#64748B] flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-8 flex flex-col items-center gap-6">
          <div className="w-full flex flex-col items-center gap-2">
            <span className="no-print text-[11px] font-semibold text-[#475569]">
              1. Curriculum Vitae (A4)
            </span>
            <div className="print-cv-stage flex justify-center w-full overflow-x-auto">
              <div className="w-[794px] max-w-none shrink-0 shadow-[0_14px_40px_rgba(11,31,51,0.14)] rounded-[2px] overflow-hidden origin-top scale-[0.44] sm:scale-[0.72] md:scale-[0.86] -mb-[520px] sm:-mb-[280px] md:-mb-[120px] print:scale-100 print:mb-0 print:shadow-none">
                <CVRenderer doc={cv} />
              </div>
            </div>
          </div>

          <div className="w-full flex flex-col items-center gap-2 pt-2 print:pt-0">
            <span className="no-print text-[11px] font-semibold text-[#475569]">
              2. Lettre de motivation assortie (A4)
            </span>
            <div className="print-cv-stage flex justify-center w-full overflow-x-auto">
              <div className="w-[794px] max-w-none shrink-0 shadow-[0_14px_40px_rgba(11,31,51,0.14)] rounded-[2px] overflow-hidden origin-top scale-[0.44] sm:scale-[0.72] md:scale-[0.86] -mb-[520px] sm:-mb-[280px] md:-mb-[120px] print:scale-100 print:mb-0 print:shadow-none">
                <CoverLetterRenderer letter={letter} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
