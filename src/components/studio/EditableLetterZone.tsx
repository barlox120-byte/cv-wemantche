import React, { useEffect, useRef } from 'react';
import {
  getZoneLabel,
  plainTextToRichHtml,
  sanitizeLetterRichHtml,
  stripHtmlToPlainText,
} from '../../utils/coverLetterFormatting';

interface EditableLetterZoneProps {
  zoneKey: string;
  plainText: string;
  richHtml?: string;
  interactive?: boolean;
  isActive?: boolean;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  tag?: 'div' | 'p' | 'span';
  /** When true, clicking selects the zone for Word ribbon styling without turning inner layout into free HTML. */
  selectOnly?: boolean;
  singleLine?: boolean;
  children?: React.ReactNode;
  onSelect?: (zoneKey: string) => void;
  onChange?: (zoneKey: string, nextPlain: string, nextRichHtml: string) => void;
  labelPosition?: 'top-left' | 'top-right';
}

/**
 * WordCraft-inspired editable zone on the A4 cover letter.
 * - Non-interactive mode (PDF capture, Dossier preview): pure clean print markup, zero chrome.
 * - Interactive mode: subtle hover outline, active frame with tiny unprinted zone label,
 *   cursor-safe contentEditable syncing for rich inline formatting.
 */
export function EditableLetterZone({
  zoneKey,
  plainText,
  richHtml,
  interactive = false,
  isActive = false,
  placeholder = 'Cliquez pour écrire…',
  className = '',
  style,
  tag = 'div',
  selectOnly = false,
  singleLine = false,
  children,
  onSelect,
  onChange,
  labelPosition = 'top-left',
}: EditableLetterZoneProps) {
  const editorRef = useRef<HTMLElement | null>(null);
  const lastEmittedRef = useRef<string>('');
  const isFocusedRef = useRef(false);

  const displayHtml = sanitizeLetterRichHtml(
    richHtml && richHtml.trim() ? richHtml : plainTextToRichHtml(plainText)
  );

  // Sync external updates (e.g. sidebar edits, presets, undo/redo) without clobbering active typing cursor
  useEffect(() => {
    const el = editorRef.current;
    if (!el || selectOnly || !interactive) return;
    if (isFocusedRef.current && lastEmittedRef.current === displayHtml) return;
    if (el.innerHTML !== displayHtml) {
      el.innerHTML = displayHtml;
      lastEmittedRef.current = displayHtml;
    }
  }, [displayHtml, interactive, selectOnly]);

  const handleEmit = () => {
    const el = editorRef.current;
    if (!el || !onChange) return;
    const raw = el.innerHTML;
    const safeHtml = sanitizeLetterRichHtml(raw);
    const nextPlain = stripHtmlToPlainText(safeHtml);
    lastEmittedRef.current = safeHtml;
    onChange(zoneKey, nextPlain, safeHtml);
  };

  const handleFocus = () => {
    isFocusedRef.current = true;
    onSelect?.(zoneKey);
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    handleEmit();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (singleLine && e.key === 'Enter') {
      e.preventDefault();
      (e.currentTarget as HTMLElement).blur();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
    handleEmit();
  };

  // Pure static render for PDF / print / read-only preview
  if (!interactive) {
    if (children !== undefined) {
      return (
        <div className={className} style={style}>
          {children}
        </div>
      );
    }
    const Tag = tag;
    return (
      <Tag
        className={className}
        style={style}
        dangerouslySetInnerHTML={{ __html: displayHtml }}
      />
    );
  }

  const interactiveFrameCls = isActive
    ? 'outline outline-1 outline-[#0B56A4]/75 bg-[#0B56A4]/[0.025] rounded-[2px]'
    : 'hover:outline hover:outline-1 hover:outline-dashed hover:outline-[#0B56A4]/40 rounded-[2px]';

  const floatingLabelCls =
    labelPosition === 'top-right' ? 'right-0 -top-[10px]' : 'left-0 -top-[10px]';

  if (selectOnly) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={`Zone ${getZoneLabel(zoneKey)}`}
        data-letter-zone={zoneKey}
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.(zoneKey);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect?.(zoneKey);
          }
        }}
        className={`relative cursor-pointer transition-[outline-color,background-color] ${interactiveFrameCls} ${className}`}
        style={style}
      >
        {isActive && (
          <span
            data-html2canvas-ignore="true"
            className={`no-print pointer-events-none absolute ${floatingLabelCls} z-30 px-1 py-[1px] rounded-t-[2px] bg-[#0B56A4] text-white text-[5px] font-sans font-semibold leading-none tracking-wide whitespace-nowrap`}
          >
            {getZoneLabel(zoneKey)}
          </span>
        )}
        {children}
      </div>
    );
  }

  const Tag = tag;

  return (
    <div
      className={`relative transition-[outline-color,background-color] ${interactiveFrameCls}`}
      data-letter-zone-wrap={zoneKey}
      onMouseDown={(e) => {
        e.stopPropagation();
        onSelect?.(zoneKey);
      }}
    >
      {isActive && (
        <span
          data-html2canvas-ignore="true"
          className={`no-print pointer-events-none absolute ${floatingLabelCls} z-30 px-1 py-[1px] rounded-t-[2px] bg-[#0B56A4] text-white text-[5px] font-sans font-semibold leading-none tracking-wide whitespace-nowrap`}
        >
          {getZoneLabel(zoneKey)}
        </span>
      )}
      <Tag
        ref={(node: HTMLElement | null) => {
          editorRef.current = node;
          if (node && !isFocusedRef.current && node.innerHTML !== displayHtml) {
            node.innerHTML = displayHtml;
            lastEmittedRef.current = displayHtml;
          }
        }}
        contentEditable
        suppressContentEditableWarning
        spellCheck
        lang="fr"
        aria-label={`Modifier ${getZoneLabel(zoneKey)}`}
        data-letter-zone={zoneKey}
        data-placeholder={placeholder}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onInput={handleEmit}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        className={`outline-none focus:outline-none min-h-[1em] cursor-text ${className}`}
        style={style}
      />
    </div>
  );
}
