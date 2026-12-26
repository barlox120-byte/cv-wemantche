import React, { useEffect, useRef } from 'react';
import { MAX_PORTFOLIO_TEXT_LENGTH } from '../../utils/portfolioLimits';

type EditableTag = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'blockquote' | 'div';

interface InlineEditableTextProps {
  as?: EditableTag;
  value: string;
  placeholder?: string;
  editable?: boolean;
  multiline?: boolean;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
  maxLength?: number;
  onCommit?: (nextValue: string) => void;
}

/**
 * Texte éditable directement sur la page en mode Blocs WP.
 * Insertion texte brut uniquement (anti-XSS) et zéro surcharge DOM en mode public.
 */
export function InlineEditableText({
  as = 'span',
  value,
  placeholder = 'Cliquez pour écrire…',
  editable = false,
  multiline = false,
  className = '',
  style,
  ariaLabel,
  maxLength = MAX_PORTFOLIO_TEXT_LENGTH,
  onCommit,
}: InlineEditableTextProps) {
  const ref = useRef<HTMLElement | null>(null);
  const focusedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || focusedRef.current) return;
    if (el.textContent !== value) {
      el.textContent = value;
    }
  }, [value, editable]);

  const Tag = as as React.ElementType;

  if (!editable || !onCommit) {
    return (
      <Tag className={className} style={style}>
        {value}
      </Tag>
    );
  }

  const commit = () => {
    const el = ref.current;
    if (!el) return;
    const raw = (el.innerText ?? el.textContent ?? '').replace(/\r\n/g, '\n');
    const normalized = multiline ? raw.slice(0, maxLength) : raw.replace(/\n+/g, ' ').slice(0, maxLength);
    if (normalized !== value) {
      onCommit(normalized);
    }
  };

  return (
    <Tag
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={ariaLabel || placeholder}
      aria-multiline={multiline || undefined}
      data-inline-editable="true"
      data-placeholder={placeholder}
      spellCheck
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={() => {
        focusedRef.current = false;
        commit();
      }}
      onClick={(e: React.MouseEvent) => {
        e.stopPropagation();
      }}
      onPaste={(e: React.ClipboardEvent) => {
        e.preventDefault();
        const plain = e.clipboardData.getData('text/plain');
        const cleaned = multiline ? plain : plain.replace(/\r?\n/g, ' ');
        if (typeof document !== 'undefined' && document.execCommand) {
          document.execCommand('insertText', false, cleaned);
        }
      }}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (!multiline && e.key === 'Enter') {
          e.preventDefault();
          (e.currentTarget as HTMLElement).blur();
        } else if (e.key === 'Escape') {
          const el = ref.current;
          if (el) el.textContent = value;
          (e.currentTarget as HTMLElement).blur();
        }
        e.stopPropagation();
      }}
      className={`${className} outline-none rounded-[2px] cursor-text transition-[box-shadow,background-color] hover:ring-1 hover:ring-[#3858e9]/45 focus:ring-2 focus:ring-[#3858e9] focus:bg-[#3858e9]/[0.04] empty:before:content-[attr(data-placeholder)] empty:before:opacity-45`}
      style={style}
    />
  );
}
