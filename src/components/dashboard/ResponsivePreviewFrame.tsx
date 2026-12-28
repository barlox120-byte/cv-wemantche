import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface ResponsivePreviewFrameProps {
  width: number;
  title: string;
  children: React.ReactNode;
}

/**
 * Renders live React preview content inside a same-origin iframe so CSS
 * media queries evaluate against the simulated device width (390px / 768px)
 * instead of the outer desktop viewport.
 */
export function ResponsivePreviewFrame({
  width,
  title,
  children,
}: ResponsivePreviewFrameProps) {
  const [iframeEl, setIframeEl] = useState<HTMLIFrameElement | null>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [frameHeight, setFrameHeight] = useState(760);

  useEffect(() => {
    if (!iframeEl) return;
    const doc = iframeEl.contentDocument;
    if (!doc) return;

    doc.open();
    doc.write('<!doctype html><html lang="fr"><head><meta charset="utf-8" /></head><body style="margin:0;background:#fff;overflow-x:hidden;"></body></html>');
    doc.close();

    // Clone stylesheet links & inline style tags from parent head
    const syncStyles = () => {
      const head = doc.head;
      if (!head) return;
      head.querySelectorAll('[data-preview-style="1"]').forEach((el) => el.remove());
      document.head.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
        const clone = node.cloneNode(true) as HTMLElement;
        clone.setAttribute('data-preview-style', '1');
        head.appendChild(clone);
      });
    };

    syncStyles();

    const root = doc.createElement('div');
    root.id = 'preview-root';
    doc.body.appendChild(root);
    setMountNode(root);

    const observer = new ResizeObserver(() => {
      const nextH = Math.max(680, Math.ceil(root.scrollHeight));
      setFrameHeight((prev) => (Math.abs(prev - nextH) > 4 ? nextH : prev));
    });
    observer.observe(root);

    return () => {
      observer.disconnect();
      setMountNode(null);
    };
  }, [iframeEl]);

  return (
    <>
      <iframe
        ref={setIframeEl}
        title={title}
        className="block bg-white border-0 transition-all"
        style={{
          width: `${width}px`,
          maxWidth: '100%',
          height: `${frameHeight}px`,
        }}
      />
      {mountNode ? createPortal(children, mountNode) : null}
    </>
  );
}
