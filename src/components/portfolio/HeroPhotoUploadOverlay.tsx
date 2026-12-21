import React, { useRef } from 'react';
import { Camera, Loader2 } from 'lucide-react';

interface HeroPhotoUploadOverlayProps {
  editMode?: boolean;
  hasPhoto: boolean;
  uploading?: boolean;
  compact?: boolean;
  onUploadHeroFile?: (file: File) => void;
}

export function HeroPhotoUploadOverlay({
  editMode,
  hasPhoto,
  uploading = false,
  compact = false,
  onUploadHeroFile,
}: HeroPhotoUploadOverlayProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  if (!editMode || !onUploadHeroFile) return null;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadHeroFile(file);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
        className={`absolute z-20 inline-flex items-center justify-center gap-1.5 font-semibold shadow-md transition-all cursor-pointer hover:opacity-95 disabled:opacity-70 ${
          compact
            ? 'bottom-2 inset-x-2 h-8 px-2 text-[11px] rounded-md'
            : hasPhoto
              ? 'top-3 right-3 h-9 px-3.5 text-xs rounded-lg'
              : 'bottom-4 left-1/2 -translate-x-1/2 h-9 px-4 text-xs rounded-lg whitespace-nowrap'
        }`}
        style={{
          backgroundColor: 'var(--pf-accent)',
          color: 'var(--pf-accent-fg)',
        }}
        aria-label={hasPhoto ? 'Changer la photo du héro' : 'Importer une photo pour le héro'}
      >
        {uploading ? (
          <Loader2 size={14} className="animate-spin shrink-0" />
        ) : (
          <Camera size={14} className="shrink-0" />
        )}
        <span>
          {uploading
            ? 'Import…'
            : compact
              ? hasPhoto
                ? 'Changer'
                : 'Importer'
              : hasPhoto
                ? 'Changer la photo'
                : 'Importer une photo'}
        </span>
      </button>
    </>
  );
}
