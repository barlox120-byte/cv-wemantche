import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  EyeOff,
  Layers,
  Layout,
  Lightbulb,
  Lock,
  Mail,
  MapPin,
  Menu,
  Palette,
  Pencil,
  Phone,
  Plus,
  Smartphone,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import {
  CVDocument,
  OnlineCvEventType,
  PortfolioData,
  PortfolioFooterConfig,
  PortfolioNavbarConfig,
  PortfolioSection,
  PortfolioSectionBlock,
  PortfolioServiceItem,
} from '../../types/wemantche';
import { ResolvedPortfolioThemeTokens } from '../../utils/portfolioSchema';
import {
  getCoreSectionData,
  getOrderedRenderableSections,
  getUnifiedContactInfo,
  getUnifiedHeroContent,
  getUnifiedProjects,
  isCoreSectionType,
  UnifiedContactInfo,
  UnifiedHeroContent,
} from '../../utils/portfolioUnified';
import { normalizePortfolioData } from '../../utils/portfolioHelpers';
import {
  normalizeNavbarConfig,
  resolveNavbarCustomLinks,
  resolveNavbarLinks,
  sanitizeNavbarHref,
} from '../../utils/portfolioNavbar';
import {
  AnimatedPortfolioSection,
  CustomBlocksRenderer,
  entranceClass,
  getRevealStyle,
  PortfolioAmbientLayer,
  resolveSectionFrame,
  useScrollReveal,
} from './DynamicSectionsBlock';
import { InlineEditableText } from './InlineEditableText';
import { LightboxProjectItem, PortfolioLightbox } from './PortfolioLightbox';
import { OnlineCvContactForm } from './OnlineCvContactForm';
import {
  CountUpMetric,
  ProjectCoverFallback,
  SplitBlurText,
  SpotlightCard,
} from './reactBits';

export interface PortfolioBlockEditorBridge {
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string) => void;
  onMoveSection?: (sectionId: string, direction: 'up' | 'down') => void;
  onToggleSection?: (sectionId: string) => void;
  onDuplicateSection?: (sectionId: string) => void;
  onDeleteSection?: (sectionId: string) => void;
  onAddTextBlockToSection?: (sectionId: string) => void;
  onUpdateFreeBlock?: (sectionId: string, blockIndex: number, patch: Partial<PortfolioSectionBlock>) => void;
  onRemoveFreeBlock?: (sectionId: string, blockIndex: number) => void;
  onOpenInserter?: () => void;
  onCopySectionHtml?: (sectionId: string) => void;
  onUpdateHeroField?: (
    field:
      | 'headline'
      | 'subheadline'
      | 'quoteText'
      | 'ctaPrimaryLabel'
      | 'ctaSecondaryLabel'
      | 'badgeLabel'
      | 'availabilityText'
      | 'signatureName',
    value: string
  ) => void;
  onUpdatePersonalField?: (
    field: 'fullName' | 'title' | 'email' | 'phone' | 'location' | 'summary',
    value: string
  ) => void;
  onUpdateFooterField?: (patch: Partial<PortfolioFooterConfig>) => void;
  onUpdateSectionField?: (
    sectionId: string,
    field: 'title' | 'subtitle' | 'body',
    value: string
  ) => void;
  onUpdateSectionDataField?: (
    sectionId: string,
    patch: Record<string, unknown>
  ) => void;
  onUpdateSectionItemField?: (
    sectionId: string,
    itemIndex: number,
    patch: Record<string, unknown>
  ) => void;
}

export interface PortfolioRuntimeContextValue {
  navbar?: PortfolioNavbarConfig;
  footer?: PortfolioFooterConfig;
  publicSlug?: string;
  trafficSource?: string;
  editMode?: boolean;
  showContact?: boolean;
  onTrackEvent?: (type: OnlineCvEventType, label?: string) => void;
  blockEditor?: PortfolioBlockEditorBridge;
}

export const PortfolioRuntimeContext = createContext<PortfolioRuntimeContextValue>({});

function GutenbergBlockFrame({
  blockId,
  label,
  canMove = false,
  canToggle = false,
  bridge,
  children,
}: {
  blockId: string;
  label: string;
  canMove?: boolean;
  canToggle?: boolean;
  bridge?: PortfolioBlockEditorBridge;
  children: React.ReactNode;
}) {
  if (!bridge) return <>{children}</>;
  const isSelected = bridge.selectedBlockId === blockId;
  return (
    <div
      data-wp-block-id={blockId}
      onClickCapture={(e) => {
        // Sélectionne le bloc Gutenberg au clic sans bloquer les boutons internes d'édition
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-wp-toolbar="true"]')) return;
        bridge.onSelectBlock(blockId);
      }}
      className={`relative group/wpblock transition-shadow ${
        isSelected
          ? 'ring-2 ring-inset ring-[#3858e9] z-20'
          : 'hover:ring-1 hover:ring-inset hover:ring-[#3858e9]/55'
      }`}
    >
      {isSelected && (
        <div
          data-wp-toolbar="true"
          role="toolbar"
          aria-label={`Outils du bloc ${label}`}
          className="sticky top-2 left-2 z-30 w-fit max-w-[calc(100%-1rem)] overflow-x-auto ml-2 mt-2 mb-[-34px] inline-flex items-center bg-white border border-[#1e1e1e] rounded-[2px] shadow-md text-[#1e1e1e] text-[11px] font-medium h-8 divide-x divide-[#e0e0e0]"
        >
          <span className="px-2 sm:px-2.5 h-full inline-flex items-center gap-1.5 font-semibold whitespace-nowrap max-w-[115px] sm:max-w-[180px] truncate">
            <span>{label}</span>
          </span>
          {canMove && bridge.onMoveSection && (
            <div className="inline-flex h-full">
              <button
                type="button"
                title="Monter la section"
                aria-label="Monter la section"
                onClick={(e) => {
                  e.stopPropagation();
                  bridge.onMoveSection?.(blockId, 'up');
                }}
                className="w-7 h-full inline-flex items-center justify-center hover:bg-[#f0f0f0] cursor-pointer"
              >
                <ArrowUp size={12} />
              </button>
              <button
                type="button"
                title="Descendre la section"
                aria-label="Descendre la section"
                onClick={(e) => {
                  e.stopPropagation();
                  bridge.onMoveSection?.(blockId, 'down');
                }}
                className="w-7 h-full inline-flex items-center justify-center hover:bg-[#f0f0f0] cursor-pointer"
              >
                <ArrowDown size={12} />
              </button>
            </div>
          )}
          {canToggle && bridge.onAddTextBlockToSection && (
            <button
              type="button"
              title="Ajouter un paragraphe de texte dans cette section"
              aria-label="Ajouter un texte"
              onClick={(e) => {
                e.stopPropagation();
                bridge.onAddTextBlockToSection?.(blockId);
              }}
              className="px-2 h-full inline-flex items-center gap-1 hover:bg-[#eef2ff] hover:text-[#3858e9] cursor-pointer whitespace-nowrap"
            >
              <Type size={11} />
              <span className="hidden sm:inline">+ Texte</span>
            </button>
          )}
          {canToggle && bridge.onDuplicateSection && (
            <button
              type="button"
              title="Dupliquer la section"
              aria-label="Dupliquer la section"
              onClick={(e) => {
                e.stopPropagation();
                bridge.onDuplicateSection?.(blockId);
              }}
              className="px-2 h-full inline-flex items-center gap-1 hover:bg-[#f0f0f0] cursor-pointer whitespace-nowrap"
            >
              <Copy size={11} />
            </button>
          )}
          {canToggle && bridge.onToggleSection && (
            <button
              type="button"
              title="Masquer la section"
              aria-label="Masquer la section"
              onClick={(e) => {
                e.stopPropagation();
                bridge.onToggleSection?.(blockId);
              }}
              className="px-2 h-full inline-flex items-center gap-1 hover:bg-[#f0f0f0] cursor-pointer whitespace-nowrap"
            >
              <EyeOff size={12} />
            </button>
          )}
          {canToggle && bridge.onDeleteSection && (
            <button
              type="button"
              title="Supprimer la section"
              aria-label="Supprimer la section"
              onClick={(e) => {
                e.stopPropagation();
                bridge.onDeleteSection?.(blockId);
              }}
              className="px-2 h-full inline-flex items-center gap-1 text-rose-600 hover:bg-rose-50 cursor-pointer whitespace-nowrap"
            >
              <Trash2 size={12} />
            </button>
          )}
          {bridge.onOpenInserter && (
            <button
              type="button"
              title="Ajouter une nouvelle section"
              aria-label="Ajouter une section"
              onClick={(e) => {
                e.stopPropagation();
                bridge.onOpenInserter?.();
              }}
              className="px-2 h-full inline-flex items-center gap-1 text-[#3858e9] hover:bg-[#eef2ff] cursor-pointer whitespace-nowrap"
            >
              <Plus size={12} />
              <span className="hidden md:inline">Section</span>
            </button>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

export type PortfolioDesignVariant =
  | 'agency-yellow'
  | 'designer-amber'
  | 'dev-minimal'
  | 'uiux-sunny';

export interface UnifiedPortfolioTemplateProps {
  doc: CVDocument;
  data: PortfolioData;
  showContact: boolean;
  tokens: ResolvedPortfolioThemeTokens;
  editMode?: boolean;
  onSelectSection?: (sectionId: string) => void;
  onUploadHeroFile?: (file: File) => void;
  heroUploading?: boolean;
}

export function getContainerClass(variant: PortfolioDesignVariant): string {
  return variant === 'dev-minimal'
    ? 'max-w-5xl mx-auto px-5 sm:px-8'
    : 'max-w-6xl mx-auto px-5 sm:px-8';
}

export function scrollToPortfolioId(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function PortfolioEditChip({
  editMode,
  onClick,
  label,
}: {
  editMode?: boolean;
  onClick?: () => void;
  label: string;
}) {
  if (!editMode || !onClick) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-7 px-2.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
      style={{
        backgroundColor: 'var(--pf-accent)',
        color: 'var(--pf-accent-fg)',
        borderRadius: 'var(--pf-radius-sm)',
      }}
      aria-label={`Modifier ${label}`}
    >
      <Pencil size={11} />
      <span>Modifier</span>
    </button>
  );
}

function ServiceIcon({ icon, size = 20 }: { icon: PortfolioServiceItem['icon']; size?: number }) {
  const cls = 'shrink-0';
  const style = { color: 'var(--pf-accent)' };
  switch (icon) {
    case 'code':
      return <Code2 size={size} className={cls} style={style} />;
    case 'palette':
      return <Palette size={size} className={cls} style={style} />;
    case 'smartphone':
      return <Smartphone size={size} className={cls} style={style} />;
    case 'layers':
      return <Layers size={size} className={cls} style={style} />;
    case 'sparkles':
      return <Lightbulb size={size} className={cls} style={style} />;
    case 'layout':
    default:
      return <Layout size={size} className={cls} style={style} />;
  }
}

function getNavbarRadiusClass(radius?: PortfolioNavbarConfig['radius']): string {
  switch (radius) {
    case 'rounded':
      return 'rounded-2xl';
    case 'square':
      return 'rounded-lg';
    case 'pill':
    default:
      return 'rounded-full';
  }
}

function getNavbarDrawerRadiusClass(radius?: PortfolioNavbarConfig['radius']): string {
  return radius === 'square' ? 'rounded-lg' : 'rounded-2xl';
}

function getNavbarSurfaceClass(surface?: PortfolioNavbarConfig['surface']): string {
  switch (surface) {
    case 'solid':
      return 'shadow-lg';
    case 'minimal':
      return 'backdrop-blur-sm shadow-sm';
    case 'glass':
    default:
      return 'backdrop-blur-md shadow-lg';
  }
}

function getNavbarSurfaceStyle(
  surface?: PortfolioNavbarConfig['surface']
): React.CSSProperties {
  if (surface === 'solid') {
    return {
      backgroundColor: 'var(--pf-bg)',
      border: '1px solid var(--pf-border)',
    };
  }
  if (surface === 'minimal') {
    return {
      backgroundColor: 'color-mix(in srgb, var(--pf-bg) 68%, transparent)',
      border: '1px solid color-mix(in srgb, var(--pf-border) 70%, transparent)',
    };
  }
  return {
    backgroundColor: 'color-mix(in srgb, var(--pf-bg) 82%, transparent)',
    border: '1px solid var(--pf-border)',
  };
}

function useActivePortfolioSection(
  navItems: Array<{ id: string; targetId: string; label: string }>,
  enabled: boolean
): string | null {
  const [activeId, setActiveId] = useState<string | null>(navItems[0]?.id ?? null);

  useEffect(() => {
    if (!enabled || navItems.length === 0) {
      setActiveId(null);
      return;
    }

    const computeActive = () => {
      let current: string | null = navItems[0]?.id ?? null;
      for (const item of navItems) {
        const el = document.getElementById(item.targetId);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 180) {
          current = item.id;
        }
      }
      setActiveId(current);
    };

    computeActive();
    window.addEventListener('scroll', computeActive, { passive: true });
    return () => window.removeEventListener('scroll', computeActive);
  }, [navItems, enabled]);

  return activeId;
}

function renderCustomNavLink(
  link: { id: string; label: string; href: string; openInNewTab?: boolean },
  className: string,
  onClick?: () => void,
  onTrackEvent?: (type: OnlineCvEventType, label?: string) => void
) {
  const safeHref = sanitizeNavbarHref(link.href);
  if (!safeHref) return null;
  const isAnchor = safeHref.startsWith('#');
  const isExternal = /^https?:\/\//i.test(safeHref);
  return (
    <a
      key={link.id}
      href={safeHref}
      target={isExternal && link.openInNewTab !== false ? '_blank' : undefined}
      rel={isExternal && link.openInNewTab !== false ? 'noopener noreferrer' : undefined}
      onClick={(e) => {
        if (isAnchor) {
          const targetEl = document.getElementById(safeHref.slice(1));
          if (targetEl) {
            e.preventDefault();
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        } else if (isExternal) {
          onTrackEvent?.('social_click', link.label);
        }
        onClick?.();
      }}
      className={className}
    >
      <span className="truncate">{link.label}</span>
      {isExternal && <ArrowUpRight size={11} className="shrink-0 opacity-70" />}
    </a>
  );
}

export function UnifiedPortfolioHeader({
  variant,
  hero,
  orderedSections,
  onScrollTo,
}: {
  variant: PortfolioDesignVariant;
  hero: UnifiedHeroContent;
  orderedSections: PortfolioSection[];
  onScrollTo: (id: string) => void;
}) {
  const runtime = useContext(PortfolioRuntimeContext);
  const [mobileOpen, setMobileOpen] = useState(false);
  const containerClass = getContainerClass(variant);

  const navConfig = useMemo(
    () => normalizeNavbarConfig(runtime.navbar, orderedSections),
    [runtime.navbar, orderedSections]
  );

  const navItems = useMemo(
    () => resolveNavbarLinks(navConfig, orderedSections, 7),
    [navConfig, orderedSections]
  );

  const customLinks = useMemo(
    () => resolveNavbarCustomLinks(navConfig, orderedSections),
    [navConfig, orderedSections]
  );

  const activeSectionId = useActivePortfolioSection(
    navItems,
    navConfig.enabled && navConfig.showScrollSpy !== false
  );

  if (!navConfig.enabled) return null;

  const customBrand = navConfig.brandLabel?.trim();
  const brandNode = customBrand ? (
    customBrand
  ) : variant === 'agency-yellow' || variant === 'designer-amber' ? (
    <>
      {hero.firstName}
      <span style={{ color: 'var(--pf-accent)' }}>.</span>
    </>
  ) : (
    hero.fullName
  );

  const handleLinkClick = (targetId: string) => {
    setMobileOpen(false);
    onScrollTo(targetId);
  };

  // In bottom floating-dock mode, keep the top clean with only a subtle brand anchor
  if (navConfig.style === 'floating-dock') {
    if (navConfig.showBrand === false) return null;
    return (
      <header className="w-full pt-4 pb-1 px-5 sm:px-8">
        <div className={`${containerClass} flex items-center justify-between gap-4`}>
          <a
            href="#pf-hero"
            className="text-sm sm:text-base font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
          >
            {brandNode}
          </a>
          {navConfig.showContactButton !== false && (
            <button
              type="button"
              onClick={() => handleLinkClick('pf-contact')}
              className={`h-8 px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-85 ${getNavbarRadiusClass(navConfig.radius)}`}
              style={{
                border: '1px solid var(--pf-border)',
                color: 'var(--pf-text)',
                backgroundColor: 'color-mix(in srgb, var(--pf-surface) 80%, transparent)',
              }}
            >
              {navConfig.contactLabel || 'Contact'}
            </button>
          )}
        </div>
      </header>
    );
  }

  const radiusClass = getNavbarRadiusClass(navConfig.radius);
  const drawerRadiusClass = getNavbarDrawerRadiusClass(navConfig.radius);
  const surfaceClass = getNavbarSurfaceClass(navConfig.surface);
  const surfaceStyle = getNavbarSurfaceStyle(navConfig.surface);
  const totalLinksCount = navItems.length + customLinks.length;

  if (navConfig.style === 'floating') {
    return (
      <header className="sticky top-3 z-40 w-full px-2.5 sm:px-5 pointer-events-none">
        <div
          className={`max-w-5xl mx-auto ${radiusClass} ${surfaceClass} px-3 sm:px-4.5 h-12 sm:h-13 flex items-center justify-between gap-2 sm:gap-3 pointer-events-auto transition-all`}
          style={surfaceStyle}
        >
          {navConfig.showBrand !== false ? (
            <a
              href="#pf-hero"
              className="text-sm sm:text-[15px] font-bold tracking-tight whitespace-nowrap truncate min-w-0 max-w-[44vw] sm:max-w-[220px] md:max-w-none shrink pl-0.5 sm:pl-1"
              style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
            >
              {brandNode}
            </a>
          ) : (
            <span />
          )}

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-1 text-xs sm:text-[12.5px] font-medium overflow-x-auto no-scrollbar"
            style={{ color: 'var(--pf-muted)' }}
          >
            {navItems.map((item) => {
              const isActive = activeSectionId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLinkClick(item.targetId)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`px-2.5 py-1.5 ${radiusClass} transition-all whitespace-nowrap shrink-0 cursor-pointer`}
                  style={
                    isActive
                      ? {
                          backgroundColor: 'color-mix(in srgb, var(--pf-accent) 16%, transparent)',
                          color: 'var(--pf-text)',
                          fontWeight: 600,
                        }
                      : { color: 'var(--pf-muted)' }
                  }
                >
                  {item.label}
                </button>
              );
            })}
            {customLinks.map((link) =>
              renderCustomNavLink(
                link,
                `inline-flex items-center gap-1 px-2.5 py-1.5 ${radiusClass} transition-opacity hover:opacity-100 opacity-85 whitespace-nowrap shrink-0`,
                undefined,
                runtime.onTrackEvent
              )
            )}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            {navConfig.showContactButton !== false && (
              <button
                type="button"
                onClick={() => handleLinkClick('pf-contact')}
                className={`h-8 px-4 ${radiusClass} text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90`}
                style={{
                  backgroundColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent-fg)',
                }}
              >
                {navConfig.contactLabel || 'Contact'}
              </button>
            )}
            {totalLinksCount > 0 && (
              <button
                type="button"
                aria-label={mobileOpen ? 'Fermer le menu' : 'Menu de navigation'}
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((v) => !v)}
                className={`md:hidden h-8 w-8 ${radiusClass} flex items-center justify-center cursor-pointer`}
                style={{ border: '1px solid var(--pf-border)', color: 'var(--pf-text)' }}
              >
                {mobileOpen ? <X size={15} /> : <Menu size={15} />}
              </button>
            )}
          </div>
        </div>

        {mobileOpen && totalLinksCount > 0 && (
          <div
            className={`md:hidden max-w-5xl mx-auto mt-2 p-2.5 ${drawerRadiusClass} ${surfaceClass} pointer-events-auto flex flex-col gap-1`}
            style={{
              backgroundColor: 'color-mix(in srgb, var(--pf-bg) 96%, transparent)',
              border: '1px solid var(--pf-border)',
            }}
          >
            {navItems.map((item) => {
              const isActive = activeSectionId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLinkClick(item.targetId)}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                  style={
                    isActive
                      ? {
                          backgroundColor: 'color-mix(in srgb, var(--pf-accent) 16%, transparent)',
                          color: 'var(--pf-text)',
                          fontWeight: 600,
                        }
                      : { color: 'var(--pf-text)' }
                  }
                >
                  {item.label}
                </button>
              );
            })}
            {customLinks.map((link) =>
              renderCustomNavLink(
                link,
                'w-full px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center justify-between gap-2 opacity-90',
                () => setMobileOpen(false),
                runtime.onTrackEvent
              )
            )}
          </div>
        )}
      </header>
    );
  }

  return (
    <header
      className={navConfig.style === 'sticky' ? 'sticky top-0 z-40 w-full backdrop-blur-md' : 'w-full'}
      style={{
        borderBottom: '1px solid var(--pf-border)',
        backgroundColor:
          navConfig.surface === 'solid'
            ? 'var(--pf-bg)'
            : navConfig.style === 'sticky' || variant === 'uiux-sunny'
              ? 'color-mix(in srgb, var(--pf-bg) 88%, transparent)'
              : 'transparent',
      }}
    >
      <div className={`${containerClass} h-16 flex items-center justify-between gap-3 sm:gap-6`}>
        {navConfig.showBrand !== false ? (
          <a
            href="#pf-hero"
            className={`${variant === 'dev-minimal' ? 'text-sm sm:text-base' : 'text-base sm:text-lg'} font-bold tracking-tight whitespace-nowrap truncate min-w-0 max-w-[50vw] sm:max-w-[260px] md:max-w-none shrink`}
            style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
          >
            {brandNode}
          </a>
        ) : (
          <span />
        )}

        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-2 text-sm font-medium"
          style={{ color: 'var(--pf-muted)' }}
        >
          {navItems.map((item) => {
            const isActive = activeSectionId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.targetId)}
                aria-current={isActive ? 'location' : undefined}
                className={`px-3 py-1.5 ${radiusClass} hover:opacity-100 transition-all whitespace-nowrap shrink-0 cursor-pointer`}
                style={
                  isActive
                    ? {
                        backgroundColor: 'color-mix(in srgb, var(--pf-accent) 14%, transparent)',
                        color: 'var(--pf-text)',
                        fontWeight: 600,
                      }
                    : { color: 'var(--pf-muted)' }
                }
              >
                {item.label}
              </button>
            );
          })}
          {customLinks.map((link) =>
            renderCustomNavLink(
              link,
              `inline-flex items-center gap-1 px-3 py-1.5 ${radiusClass} hover:opacity-100 opacity-85 whitespace-nowrap shrink-0`,
              undefined,
              runtime.onTrackEvent
            )
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {navConfig.showContactButton !== false && (
            <button
              type="button"
              onClick={() => handleLinkClick('pf-contact')}
              className={`h-9 px-4 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90 ${radiusClass}`}
              style={{
                backgroundColor: 'var(--pf-accent)',
                color: 'var(--pf-accent-fg)',
              }}
            >
              {navConfig.contactLabel || 'Contact'}
            </button>
          )}
          {totalLinksCount > 0 && (
            <button
              type="button"
              aria-label={mobileOpen ? 'Fermer le menu' : 'Menu de navigation'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className={`md:hidden h-9 w-9 ${radiusClass} flex items-center justify-center cursor-pointer`}
              style={{ border: '1px solid var(--pf-border)', color: 'var(--pf-text)' }}
            >
              {mobileOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          )}
        </div>
      </div>

      {mobileOpen && totalLinksCount > 0 && (
        <div
          className="md:hidden px-5 py-3 flex flex-col gap-1"
          style={{
            borderTop: '1px solid var(--pf-border)',
            backgroundColor: 'var(--pf-bg)',
          }}
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLinkClick(item.targetId)}
              className="w-full text-left py-2 text-sm font-medium cursor-pointer"
              style={{
                color: activeSectionId === item.id ? 'var(--pf-accent)' : 'var(--pf-text)',
                fontWeight: activeSectionId === item.id ? 600 : 500,
              }}
            >
              {item.label}
            </button>
          ))}
          {customLinks.map((link) =>
            renderCustomNavLink(
              link,
              'w-full py-2 text-sm font-medium inline-flex items-center justify-between gap-2 opacity-90',
              () => setMobileOpen(false),
              runtime.onTrackEvent
            )
          )}
        </div>
      )}
    </header>
  );
}

export function UnifiedPortfolioFloatingDock({
  orderedSections,
  onScrollTo,
}: {
  orderedSections: PortfolioSection[];
  onScrollTo: (id: string) => void;
}) {
  const runtime = useContext(PortfolioRuntimeContext);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navConfig = useMemo(
    () => normalizeNavbarConfig(runtime.navbar, orderedSections),
    [runtime.navbar, orderedSections]
  );

  const navItems = useMemo(
    () => resolveNavbarLinks(navConfig, orderedSections, 6),
    [navConfig, orderedSections]
  );

  const customLinks = useMemo(
    () => resolveNavbarCustomLinks(navConfig, orderedSections),
    [navConfig, orderedSections]
  );

  const activeSectionId = useActivePortfolioSection(
    navItems,
    navConfig.enabled && navConfig.style === 'floating-dock' && navConfig.showScrollSpy !== false
  );

  if (!navConfig.enabled || navConfig.style !== 'floating-dock') return null;

  const radiusClass = getNavbarRadiusClass(navConfig.radius);
  const drawerRadiusClass = getNavbarDrawerRadiusClass(navConfig.radius);
  const surfaceClass = getNavbarSurfaceClass(navConfig.surface);
  const surfaceStyle = getNavbarSurfaceStyle(navConfig.surface);
  const totalLinksCount = navItems.length + customLinks.length;

  const handleLinkClick = (targetId: string) => {
    setMobileOpen(false);
    onScrollTo(targetId);
  };

  return (
    <div
      aria-label="Dock de navigation flottant"
      className="no-print sticky bottom-4 z-40 w-full px-3 sm:px-5 pt-4 pb-2 pointer-events-none flex flex-col items-center gap-2"
    >
      {mobileOpen && totalLinksCount > 0 && (
        <div
          className={`md:hidden w-full max-w-xs p-2.5 ${drawerRadiusClass} ${surfaceClass} pointer-events-auto flex flex-col gap-1`}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--pf-bg) 96%, transparent)',
            border: '1px solid var(--pf-border)',
          }}
        >
          {navItems.map((item) => {
            const isActive = activeSectionId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.targetId)}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                style={
                  isActive
                    ? {
                        backgroundColor: 'color-mix(in srgb, var(--pf-accent) 16%, transparent)',
                        color: 'var(--pf-text)',
                        fontWeight: 600,
                      }
                    : { color: 'var(--pf-text)' }
                }
              >
                {item.label}
              </button>
            );
          })}
          {customLinks.map((link) =>
            renderCustomNavLink(
              link,
              'w-full px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center justify-between gap-2 opacity-90',
              () => setMobileOpen(false),
              runtime.onTrackEvent
            )
          )}
        </div>
      )}

      <nav
        aria-label="Navigation flottante en bas"
        className={`pointer-events-auto max-w-[calc(100vw-1.5rem)] ${radiusClass} ${surfaceClass} px-2 sm:px-3.5 py-2 flex items-center gap-1 sm:gap-2 overflow-x-auto`}
        style={surfaceStyle}
      >
        <button
          type="button"
          onClick={() => handleLinkClick('pf-hero')}
          aria-label="Retour en haut"
          title="Haut de page"
          className={`h-8 px-2.5 ${radiusClass} text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-85`}
          style={{
            color: 'var(--pf-text)',
            backgroundColor: 'color-mix(in srgb, var(--pf-surface) 75%, transparent)',
          }}
        >
          ↑
        </button>

        <div className="hidden md:flex items-center gap-1 text-xs font-medium">
          {navItems.map((item) => {
            const isActive = activeSectionId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.targetId)}
                aria-current={isActive ? 'location' : undefined}
                className={`px-3 py-1.5 ${radiusClass} transition-all whitespace-nowrap shrink-0 cursor-pointer`}
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--pf-accent)',
                        color: 'var(--pf-accent-fg)',
                        fontWeight: 600,
                      }
                    : { color: 'var(--pf-muted)' }
                }
              >
                {item.label}
              </button>
            );
          })}
          {customLinks.map((link) =>
            renderCustomNavLink(
              link,
              `inline-flex items-center gap-1 px-3 py-1.5 ${radiusClass} transition-opacity hover:opacity-100 opacity-85 whitespace-nowrap shrink-0`,
              undefined,
              runtime.onTrackEvent
            )
          )}
        </div>

        {totalLinksCount > 0 && (
          <button
            type="button"
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className={`md:hidden h-8 px-3 ${radiusClass} text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
            style={{ border: '1px solid var(--pf-border)', color: 'var(--pf-text)' }}
          >
            {mobileOpen ? <X size={14} /> : <Menu size={14} />}
            <span>Menu</span>
          </button>
        )}

        {navConfig.showContactButton !== false && (
          <button
            type="button"
            onClick={() => handleLinkClick('pf-contact')}
            className={`h-8 px-3.5 ${radiusClass} text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90`}
            style={{
              backgroundColor: 'var(--pf-accent)',
              color: 'var(--pf-accent-fg)',
            }}
          >
            {navConfig.contactLabel || 'Contact'}
          </button>
        )}
      </nav>
    </div>
  );
}

function SectionHeading({
  variant,
  title,
  subtitle,
  eyebrow,
  alignment,
  headingScaleClass,
  sectionId,
  editMode,
  onEdit,
  sectionLabel,
}: {
  variant: PortfolioDesignVariant;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  alignment?: 'left' | 'center' | 'right';
  headingScaleClass?: string;
  sectionId?: string;
  editMode?: boolean;
  onEdit?: () => void;
  sectionLabel: string;
}) {
  const runtime = useContext(PortfolioRuntimeContext);
  const inlineUpdater =
    editMode && sectionId ? runtime.blockEditor?.onUpdateSectionField : undefined;
  const titleSize =
    headingScaleClass ||
    (variant === 'dev-minimal'
      ? 'text-xl sm:text-2xl'
      : variant === 'designer-amber'
        ? 'text-2xl sm:text-4xl'
        : 'text-2xl sm:text-3xl');
  const alignCls =
    alignment === 'center'
      ? 'text-center items-center mx-auto'
      : alignment === 'right'
        ? 'text-right items-end ml-auto'
        : 'items-start';
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className={`flex flex-col gap-1.5 max-w-2xl ${alignCls}`}>
        {eyebrow && (
          <span
            className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em]"
            style={{ color: 'var(--pf-accent)' }}
          >
            {eyebrow}
          </span>
        )}
        {inlineUpdater && sectionId ? (
          <InlineEditableText
            as="h2"
            editable
            value={title}
            placeholder="Titre de la section…"
            ariaLabel={`Modifier le titre ${sectionLabel}`}
            onCommit={(val) => inlineUpdater(sectionId, 'title', val)}
            className={`${titleSize} font-bold tracking-tight leading-tight`}
            style={{
              fontFamily: 'var(--pf-font-display)',
              color: 'var(--pf-text)',
              textWrap: 'balance',
            }}
          />
        ) : (
          <SplitBlurText
            as="h2"
            text={title}
            className={`${titleSize} font-bold tracking-tight leading-tight`}
            style={{
              fontFamily: 'var(--pf-font-display)',
              color: 'var(--pf-text)',
              textWrap: 'balance',
            }}
          />
        )}
        {(subtitle || (inlineUpdater && sectionId)) && (
          inlineUpdater && sectionId ? (
            <InlineEditableText
              as="p"
              editable
              multiline
              value={subtitle || ''}
              placeholder="Sous-titre (optionnel)…"
              ariaLabel={`Modifier le sous-titre ${sectionLabel}`}
              onCommit={(val) => inlineUpdater(sectionId, 'subtitle', val)}
              className="text-[0.95em] leading-relaxed"
              style={{ color: 'var(--pf-muted)' }}
            />
          ) : (
            <p className="text-[0.95em] leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
              {subtitle}
            </p>
          )
        )}
      </div>
      <PortfolioEditChip editMode={editMode} onClick={onEdit} label={sectionLabel} />
    </div>
  );
}

function CoreSectionBlock({
  section,
  variant,
  doc,
  data,
  hero,
  tokens,
  editMode,
  onSelectSection,
  onOpenLightbox,
}: {
  section: PortfolioSection;
  variant: PortfolioDesignVariant;
  doc: CVDocument;
  data: PortfolioData;
  hero: UnifiedHeroContent;
  tokens: ResolvedPortfolioThemeTokens;
  editMode?: boolean;
  onSelectSection?: (sectionId: string) => void;
  onOpenLightbox: (item: LightboxProjectItem) => void;
}) {
  const runtime = useContext(PortfolioRuntimeContext);
  const prefersReduced = useReducedMotion();
  const [activeServiceIdx, setActiveServiceIdx] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState('Tous');
  const [testimonialIdx, setTestimonialIdx] = useState(0);

  const containerClass = getContainerClass(variant);
  const resolved = useMemo(() => getCoreSectionData(section, data, doc), [section, data, doc]);
  const onEdit = onSelectSection ? () => onSelectSection(section.id) : undefined;
  const inlineSec = editMode ? runtime.blockEditor?.onUpdateSectionField : undefined;
  const inlineItem = editMode ? runtime.blockEditor?.onUpdateSectionItemField : undefined;
  const inlineHero = editMode ? runtime.blockEditor?.onUpdateHeroField : undefined;

  const defaultBg =
    variant === 'agency-yellow' && (section.type === 'stats' || section.type === 'testimonials')
      ? 'var(--pf-surface)'
      : variant === 'uiux-sunny' && (section.type === 'services' || section.type === 'stats')
        ? 'color-mix(in srgb, var(--pf-surface) 60%, transparent)'
        : undefined;
  const defaultPy =
    variant === 'dev-minimal' ? 'calc(var(--pf-section-py) * 0.85)' : 'var(--pf-section-py)';

  const frame = resolveSectionFrame(section, data, containerClass, defaultBg, defaultPy);
  const shouldObserve =
    !editMode &&
    !prefersReduced &&
    frame.entrance !== 'none' &&
    frame.entrance !== 'float' &&
    frame.entrance !== 'pulse-glow';
  const [sectionRef, visible] = useScrollReveal(shouldObserve, frame.once);
  const revealCls = shouldObserve && !visible ? 'pf-reveal-pending' : entranceClass(frame.entrance);
  const revealStyle = getRevealStyle(
    frame.entrance,
    visible,
    frame.durationMs,
    frame.delayMs,
    frame.anim.easing
  );

  const sectionWrapperProps = {
    ref: sectionRef as React.RefObject<HTMLElement>,
    id: `pf-sec-${section.id}`,
    'data-section-id': section.id,
    className: `relative overflow-hidden ${frame.sectionBgClass}`,
    style: {
      ...(frame.customVars as React.CSSProperties),
      borderTop: frame.dividerStyle,
      paddingBlock: frame.py,
      backgroundColor: frame.sectionBg,
      backgroundImage: frame.sectionBgImage,
      color: frame.textOverride || undefined,
      backdropFilter: frame.vs.background === 'glass' ? 'blur(14px)' : undefined,
    } as React.CSSProperties,
  };

  const renderAmbientAndTopRule = () => (
    <>
      <PortfolioAmbientLayer effect={frame.ambient} />
      {frame.vs.divider === 'gradient-line' && (
        <div
          className="absolute top-0 inset-x-0 h-[2px]"
          style={{ background: 'linear-gradient(90deg, transparent, var(--pf-accent), transparent)' }}
          aria-hidden="true"
        />
      )}
    </>
  );

  const projectCategories = useMemo(() => {
    const set = new Set<string>(['Tous']);
    resolved.unifiedProjects.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [resolved.unifiedProjects]);

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'Tous') return resolved.unifiedProjects;
    return resolved.unifiedProjects.filter((p) => (p.category || 'Projet') === selectedCategory);
  }, [selectedCategory, resolved.unifiedProjects]);

  const effectiveProjectLayout =
    section.layout === 'list' || section.layout === 'bento'
      ? section.layout
      : section.layout === 'cards'
        ? 'grid'
        : tokens.projectLayout;

  const gridColsClass =
    frame.vs.columns
      ? frame.colsCls
      : effectiveProjectLayout === 'bento'
        ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
        : tokens.gridColumns === 2
          ? 'grid-cols-1 md:grid-cols-2'
          : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  if (section.type === 'stats') {
    if (resolved.stats.length === 0 && !editMode) return null;
    return (
      <section {...sectionWrapperProps}>
        {renderAmbientAndTopRule()}
        <div className={`${frame.innerWidth} space-y-6 relative z-10 ${revealCls}`} style={revealStyle}>
          <div className="flex items-center justify-between gap-4">
            <h2
              className="text-xs font-mono font-semibold uppercase tracking-[0.14em]"
              style={{ color: 'var(--pf-muted)' }}
            >
              <InlineEditableText
                as="span"
                value={section.title}
                editable={Boolean(inlineSec)}
                placeholder="Titre de la section"
                ariaLabel="Titre des chiffres clés"
                onCommit={inlineSec ? (val) => inlineSec(section.id, 'title', val) : undefined}
              />
            </h2>
            <PortfolioEditChip editMode={editMode} onClick={onEdit} label={section.title} />
          </div>
          <div className={`grid ${frame.vs.columns ? frame.colsCls : 'grid-cols-2 lg:grid-cols-4'} gap-5`}>
            {resolved.stats.map((st, idx) =>
              variant === 'dev-minimal' || variant === 'designer-amber' ? (
                <div
                  key={st.id || idx}
                  className={`pt-4 space-y-1.5 border-t ${frame.cardHover}`}
                  style={{ borderColor: idx === 0 ? 'var(--pf-accent)' : 'var(--pf-border)' }}
                >
                  <div
                    className={`${variant === 'designer-amber' ? 'text-4xl sm:text-5xl' : 'text-3xl sm:text-4xl'} font-extrabold tracking-tight`}
                    style={{
                      color: variant === 'dev-minimal' ? 'var(--pf-text)' : 'var(--pf-accent)',
                      fontFamily: 'var(--pf-font-display)',
                    }}
                  >
                    {inlineItem ? (
                      <InlineEditableText
                        as="span"
                        value={st.value}
                        editable
                        placeholder="Valeur"
                        ariaLabel="Valeur du chiffre clé"
                        onCommit={(val) => inlineItem(section.id, idx, { value: val })}
                      />
                    ) : (
                      <CountUpMetric value={st.value} />
                    )}
                  </div>
                  <div className="text-xs sm:text-sm font-medium" style={{ color: 'var(--pf-muted)' }}>
                    <InlineEditableText
                      as="span"
                      value={st.label}
                      editable={Boolean(inlineItem)}
                      placeholder="Libellé"
                      ariaLabel="Libellé du chiffre clé"
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { label: val }) : undefined}
                    />
                  </div>
                </div>
              ) : (
                <SpotlightCard
                  key={st.id || idx}
                  className={`p-5 sm:p-6 space-y-1.5 ${frame.cardHover}`}
                  style={{
                    backgroundColor: 'var(--pf-bg)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: frame.cardRadius,
                  }}
                >
                  <div
                    className="text-3xl sm:text-4xl font-extrabold tracking-tight"
                    style={{
                      color: 'var(--pf-accent)',
                      fontFamily: 'var(--pf-font-display)',
                    }}
                  >
                    {inlineItem ? (
                      <InlineEditableText
                        as="span"
                        value={st.value}
                        editable
                        placeholder="Valeur"
                        ariaLabel="Valeur du chiffre clé"
                        onCommit={(val) => inlineItem(section.id, idx, { value: val })}
                      />
                    ) : (
                      <CountUpMetric value={st.value} />
                    )}
                  </div>
                  <div className="text-xs sm:text-sm font-medium" style={{ color: 'var(--pf-muted)' }}>
                    <InlineEditableText
                      as="span"
                      value={st.label}
                      editable={Boolean(inlineItem)}
                      placeholder="Libellé"
                      ariaLabel="Libellé du chiffre clé"
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { label: val }) : undefined}
                    />
                  </div>
                </SpotlightCard>
              )
            )}
          </div>
        </div>
      </section>
    );
  }

  if (section.type === 'about') {
    const imgSrc = hero.aboutImg || hero.editorial1 || hero.heroImg;
    return (
      <section {...sectionWrapperProps}>
        {renderAmbientAndTopRule()}
        <div className={`${frame.innerWidth} space-y-8 relative z-10 ${revealCls}`} style={revealStyle}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            eyebrow={frame.vs.eyebrow}
            alignment={frame.vs.alignment}
            headingScaleClass={frame.headingScaleClass}
            sectionId={section.id}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div
              className={
                imgSrc && variant !== 'dev-minimal'
                  ? 'lg:col-span-7 space-y-6'
                  : 'lg:col-span-12 space-y-6'
              }
            >
              <InlineEditableText
                as="p"
                value={resolved.aboutBody}
                editable={Boolean(inlineSec)}
                multiline
                placeholder="Écrivez votre présentation…"
                ariaLabel="Texte À propos"
                className="text-base sm:text-[17px] leading-relaxed whitespace-pre-line max-w-3xl"
                style={{ color: 'var(--pf-muted)' }}
                onCommit={inlineSec ? (val) => inlineSec(section.id, 'body', val) : undefined}
              />
              {(hero.quoteText || inlineHero) && variant !== 'dev-minimal' && (
                <blockquote
                  className="pt-4 text-lg sm:text-xl italic leading-snug max-w-2xl"
                  style={{
                    borderTop: '1px solid var(--pf-border)',
                    color: 'var(--pf-text)',
                    fontFamily: 'var(--pf-font-display)',
                  }}
                >
                  «{' '}
                  <InlineEditableText
                    as="span"
                    value={hero.quoteText}
                    editable={Boolean(inlineHero)}
                    placeholder="Ajoutez votre citation clé…"
                    ariaLabel="Citation clé"
                    onCommit={inlineHero ? (val) => inlineHero('quoteText', val) : undefined}
                  />{' '}
                  »
                </blockquote>
              )}
              {resolved.aboutHighlights.length > 0 && (
                <div
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs sm:text-sm font-medium"
                  style={{ color: 'var(--pf-text)' }}
                >
                  {resolved.aboutHighlights.map((item, idx) => (
                    <span key={idx} className="inline-flex items-center gap-4">
                      <span>{item}</span>
                      {idx < resolved.aboutHighlights.length - 1 && (
                        <span style={{ color: 'var(--pf-accent)' }} aria-hidden="true">
                          ·
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}
              {(hero.signatureName || inlineHero) && (variant === 'designer-amber' || variant === 'agency-yellow') && (
                <div className="pt-2">
                  <InlineEditableText
                    as="div"
                    value={hero.signatureName}
                    editable={Boolean(inlineHero)}
                    placeholder="Signature"
                    ariaLabel="Signature"
                    className="text-2xl italic font-semibold"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
                    onCommit={inlineHero ? (val) => inlineHero('signatureName', val) : undefined}
                  />
                </div>
              )}
            </div>
            {imgSrc && variant !== 'dev-minimal' && (
              <div className="lg:col-span-5">
                <div
                  className={`overflow-hidden aspect-[4/3] ${frame.cardHover}`}
                  style={{
                    borderRadius: frame.cardRadius,
                    border: '1px solid var(--pf-border)',
                    backgroundColor: 'var(--pf-surface)',
                  }}
                >
                  <img
                    src={imgSrc}
                    alt={hero.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.03]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (section.type === 'services') {
    if (resolved.services.length === 0 && !editMode) return null;
    const safeIdx = Math.min(activeServiceIdx, Math.max(0, resolved.services.length - 1));
    const currentService = resolved.services[safeIdx];
    const useList = section.layout === 'list';

    return (
      <section {...sectionWrapperProps}>
        {renderAmbientAndTopRule()}
        <div className={`${frame.innerWidth} space-y-8 relative z-10 ${revealCls}`} style={revealStyle}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            eyebrow={frame.vs.eyebrow}
            alignment={frame.vs.alignment}
            headingScaleClass={frame.headingScaleClass}
            sectionId={section.id}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />

          {!useList && variant === 'agency-yellow' && currentService ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 flex flex-col">
                {resolved.services.map((srv, idx) => {
                  const active = idx === safeIdx;
                  return (
                    <button
                      key={srv.id || idx}
                      type="button"
                      onClick={() => setActiveServiceIdx(idx)}
                      className="w-full text-left py-4 px-3.5 flex items-center justify-between gap-4 cursor-pointer transition-colors"
                      style={{
                        borderTop: idx > 0 ? '1px solid var(--pf-border)' : undefined,
                        backgroundColor: active ? 'var(--pf-surface)' : 'transparent',
                        color: active ? 'var(--pf-text)' : 'var(--pf-muted)',
                      }}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className="text-xs font-mono font-bold tabular-nums"
                          style={{ color: active ? 'var(--pf-accent)' : 'var(--pf-muted)' }}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className="font-bold text-base truncate"
                          style={{ fontFamily: 'var(--pf-font-display)' }}
                        >
                          {srv.title}
                        </span>
                      </span>
                      <ArrowRight
                        size={15}
                        style={{ color: active ? 'var(--pf-accent)' : 'var(--pf-muted)' }}
                      />
                    </button>
                  );
                })}
              </div>
              <SpotlightCard
                className={`lg:col-span-7 p-6 sm:p-8 ${frame.cardHover}`}
                style={{
                  backgroundColor: 'var(--pf-surface)',
                  border: '1px solid var(--pf-border)',
                  borderRadius: frame.cardRadius,
                }}
              >
                <div className="space-y-4">
                  <ServiceIcon icon={currentService.icon} size={24} />
                  <h3
                    className="text-2xl font-bold"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                  >
                    <InlineEditableText
                      as="span"
                      value={currentService.title}
                      editable={Boolean(inlineItem)}
                      placeholder="Nom du service"
                      ariaLabel="Titre du service"
                      onCommit={inlineItem ? (val) => inlineItem(section.id, safeIdx, { title: val }) : undefined}
                    />
                  </h3>
                  <InlineEditableText
                    as="p"
                    value={currentService.description}
                    editable={Boolean(inlineItem)}
                    multiline
                    placeholder="Description du service"
                    ariaLabel="Description du service"
                    className="text-[15px] leading-relaxed"
                    style={{ color: 'var(--pf-muted)' }}
                    onCommit={inlineItem ? (val) => inlineItem(section.id, safeIdx, { description: val }) : undefined}
                  />
                  {(currentService.tags || []).length > 0 && (
                    <p className="text-xs font-mono pt-2" style={{ color: 'var(--pf-accent)' }}>
                      {currentService.tags.join(' · ')}
                    </p>
                  )}
                </div>
              </SpotlightCard>
            </div>
          ) : useList || variant === 'designer-amber' ? (
            <div className="border-y" style={{ borderColor: 'var(--pf-border)' }}>
              {resolved.services.map((srv, idx) => {
                const isOpen = useList || idx === safeIdx;
                return (
                  <div
                    key={srv.id || idx}
                    style={{ borderTop: idx > 0 ? '1px solid var(--pf-border)' : undefined }}
                  >
                    <button
                      type="button"
                      onClick={() => !useList && setActiveServiceIdx(isOpen ? -1 : idx)}
                      className={`w-full py-5 flex items-center justify-between gap-4 text-left ${useList ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <span className="flex items-baseline gap-4">
                        <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className="text-lg sm:text-xl font-bold"
                          style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                        >
                          {srv.title}
                        </span>
                      </span>
                      {!useList && (
                        <ChevronDown
                          size={18}
                          className={`shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                          style={{ color: 'var(--pf-muted)' }}
                        />
                      )}
                    </button>
                    {isOpen && (
                      <div className="pb-5 pl-9 space-y-2.5 max-w-2xl">
                        <InlineEditableText
                          as="p"
                          value={srv.description}
                          editable={Boolean(inlineItem)}
                          multiline
                          placeholder="Description du service"
                          ariaLabel="Description du service"
                          className="text-sm sm:text-[15px] leading-relaxed"
                          style={{ color: 'var(--pf-muted)' }}
                          onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { description: val }) : undefined}
                        />
                        {(srv.tags || []).length > 0 && (
                          <p className="text-xs font-mono" style={{ color: 'var(--pf-accent)' }}>
                            {srv.tags.join(' · ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : variant === 'dev-minimal' ? (
            <div className={`grid ${frame.vs.columns ? frame.colsCls : 'grid-cols-1 md:grid-cols-2'} gap-7`}>
              {resolved.services.map((srv, idx) => (
                <div
                  key={srv.id || idx}
                  className={`border-t pt-5 space-y-2 ${frame.cardHover}`}
                  style={{ borderColor: 'var(--pf-border)' }}
                >
                  <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                    {String(idx + 1).padStart(2, '0')}
                  </div>
                  <h3
                    className="text-base font-bold"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                  >
                    <InlineEditableText
                      as="span"
                      value={srv.title}
                      editable={Boolean(inlineItem)}
                      placeholder="Nom du service"
                      ariaLabel="Titre du service"
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { title: val }) : undefined}
                    />
                  </h3>
                  <InlineEditableText
                    as="p"
                    value={srv.description}
                    editable={Boolean(inlineItem)}
                    multiline
                    placeholder="Description du service"
                    ariaLabel="Description du service"
                    className="text-sm leading-relaxed"
                    style={{ color: 'var(--pf-muted)' }}
                    onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { description: val }) : undefined}
                  />
                  {(srv.tags || []).length > 0 && (
                    <p className="text-xs font-mono pt-1" style={{ color: 'var(--pf-muted)' }}>
                      {srv.tags.join(' / ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className={`grid ${frame.vs.columns ? frame.colsCls : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'} gap-5`}>
              {resolved.services.map((srv, idx) => (
                <SpotlightCard
                  as="article"
                  key={srv.id || idx}
                  className={`p-6 ${frame.cardHover}`}
                  style={{
                    backgroundColor: 'var(--pf-bg)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: frame.cardRadius,
                  }}
                >
                  <div className="space-y-3 h-full flex flex-col">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'color-mix(in srgb, var(--pf-accent) 12%, transparent)' }}
                    >
                      <ServiceIcon icon={srv.icon} size={21} />
                    </div>
                    <h3
                      className="text-lg font-bold"
                      style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                    >
                      <InlineEditableText
                        as="span"
                        value={srv.title}
                        editable={Boolean(inlineItem)}
                        placeholder="Nom du service"
                        ariaLabel="Titre du service"
                        onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { title: val }) : undefined}
                      />
                    </h3>
                    <InlineEditableText
                      as="p"
                      value={srv.description}
                      editable={Boolean(inlineItem)}
                      multiline
                      placeholder="Description du service"
                      ariaLabel="Description du service"
                      className="text-sm leading-relaxed flex-1"
                      style={{ color: 'var(--pf-muted)' }}
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { description: val }) : undefined}
                    />
                    {(srv.tags || []).length > 0 && (
                      <p className="text-[11px] font-mono pt-1" style={{ color: 'var(--pf-accent)' }}>
                        {srv.tags.join(' · ')}
                      </p>
                    )}
                  </div>
                </SpotlightCard>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (section.type === 'projects') {
    if (resolved.unifiedProjects.length === 0 && !editMode) return null;
    return (
      <section {...sectionWrapperProps}>
        {renderAmbientAndTopRule()}
        <div className={`${frame.innerWidth} space-y-8 relative z-10 ${revealCls}`} style={revealStyle}>
          <div className="space-y-5">
            <SectionHeading
              variant={variant}
              title={section.title}
              subtitle={section.subtitle}
              eyebrow={frame.vs.eyebrow}
              alignment={frame.vs.alignment}
              headingScaleClass={frame.headingScaleClass}
              sectionId={section.id}
              editMode={editMode}
              onEdit={onEdit}
              sectionLabel={section.title}
            />
            {projectCategories.length > 2 && (
              <div
                className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b pb-3"
                style={{ borderColor: 'var(--pf-border)' }}
                role="tablist"
                aria-label="Filtrer les projets par catégorie"
              >
                {projectCategories.map((cat) => {
                  const active = cat === selectedCategory;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(cat)}
                      className="text-xs sm:text-sm font-semibold pb-1 cursor-pointer transition-colors whitespace-nowrap"
                      style={{
                        color: active ? 'var(--pf-accent)' : 'var(--pf-muted)',
                        borderBottom: active ? '2px solid var(--pf-accent)' : '2px solid transparent',
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {resolved.unifiedProjects.length === 0 ? (
            <button
              type="button"
              onClick={onEdit}
              className="w-full p-8 text-center space-y-2 border-2 border-dashed cursor-pointer transition-opacity hover:opacity-85"
              style={{
                borderColor: 'var(--pf-border)',
                borderRadius: frame.cardRadius,
                backgroundColor: 'var(--pf-surface)',
                color: 'var(--pf-muted)',
              }}
            >
              <div className="text-sm font-bold" style={{ color: 'var(--pf-text)' }}>
                Ajoutez vos projets (jusqu’à 6)
              </div>
              <p className="text-xs max-w-md mx-auto">
                Cliquez ici pour publier vos réalisations avec images, description, technologies et lien démo ou GitHub.
              </p>
            </button>
          ) : effectiveProjectLayout === 'list' ? (
            <div className="border-y" style={{ borderColor: 'var(--pf-border)' }}>
              {filteredProjects.map((proj, idx) => {
                const category = proj.category || proj.role || 'Projet';
                return (
                  <button
                    key={proj.id || idx}
                    type="button"
                    onClick={() =>
                      onOpenLightbox({
                        title: proj.title,
                        category,
                        description: proj.description,
                        role: proj.role,
                        period: proj.period,
                        tags: proj.tags,
                        linkUrl: proj.linkUrl || '',
                        imageUrl: proj.imageUrl,
                      })
                    }
                    className={`w-full text-left py-5 px-2 group flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer transition-colors hover:bg-[color-mix(in_srgb,var(--pf-surface)_65%,transparent)] ${frame.cardHover}`}
                    style={{ borderTop: idx > 0 ? '1px solid var(--pf-border)' : undefined }}
                  >
                    <div className="flex items-baseline gap-4 min-w-0">
                      <span className="text-xs font-mono tabular-nums shrink-0" style={{ color: 'var(--pf-accent)' }}>
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="space-y-1 min-w-0">
                        <h3
                          className="text-lg sm:text-xl font-bold truncate"
                          style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                        >
                          {proj.title}
                        </h3>
                        {proj.description && (
                          <p className="text-sm line-clamp-1 max-w-2xl" style={{ color: 'var(--pf-muted)' }}>
                            {proj.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-5 shrink-0 pl-8 sm:pl-0">
                      <span className="text-xs font-mono hidden md:inline" style={{ color: 'var(--pf-muted)' }}>
                        {category}
                      </span>
                      {proj.period && (
                        <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                          {proj.period}
                        </span>
                      )}
                      <ArrowUpRight
                        size={16}
                        className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        style={{ color: 'var(--pf-accent)' }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : variant === 'designer-amber' ? (
            <div className="space-y-14 sm:space-y-16">
              {filteredProjects.map((proj, idx) => {
                const imgUrl = proj.imageUrl;
                const category = proj.category || proj.role || 'Projet';
                const flip = idx % 2 === 1;
                return (
                  <article
                    key={proj.id || idx}
                    onClick={() =>
                      onOpenLightbox({
                        title: proj.title,
                        category,
                        description: proj.description,
                        role: proj.role,
                        period: proj.period,
                        tags: proj.tags,
                        linkUrl: proj.linkUrl || '',
                        imageUrl: imgUrl,
                      })
                    }
                    className={`group grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center pt-10 first:pt-0 cursor-pointer ${frame.cardHover}`}
                    style={{ borderTop: idx > 0 ? '1px solid var(--pf-border)' : undefined }}
                  >
                    <div
                      className={`lg:col-span-7 overflow-hidden ${flip ? 'lg:order-2' : 'lg:order-1'}`}
                      style={{
                        borderRadius: frame.cardRadius,
                        border: '1px solid var(--pf-border)',
                        backgroundColor: 'var(--pf-surface)',
                      }}
                    >
                      {imgUrl ? (
                        <div className="aspect-[16/10] w-full overflow-hidden">
                          <img
                            src={imgUrl}
                            alt={proj.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                          />
                        </div>
                      ) : (
                        <ProjectCoverFallback title={proj.title} category={category} index={idx} />
                      )}
                    </div>

                    <div className={`lg:col-span-5 space-y-4 ${flip ? 'lg:order-1' : 'lg:order-2'}`}>
                      <div className="flex items-center gap-3 text-xs font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                        <span style={{ color: 'var(--pf-accent)' }}>{String(idx + 1).padStart(2, '0')}</span>
                        <span>{category}</span>
                        {proj.period && <span>· {proj.period}</span>}
                      </div>
                      <h3
                        className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight"
                        style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                      >
                        {proj.title}
                      </h3>
                      {proj.description && (
                        <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                          {proj.description}
                        </p>
                      )}
                      {proj.tags.length > 0 && (
                        <p className="text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
                          {proj.tags.slice(0, 4).join(' · ')}
                        </p>
                      )}
                      <div className="pt-2">
                        <span
                          className="inline-flex items-center gap-1.5 text-sm font-semibold pb-1 transition-opacity group-hover:opacity-80"
                          style={{
                            color: 'var(--pf-text)',
                            borderBottom: '1px solid var(--pf-accent)',
                          }}
                        >
                          <span>Découvrir l’étude de cas</span>
                          <ArrowUpRight
                            size={15}
                            className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            style={{ color: 'var(--pf-accent)' }}
                          />
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className={`grid ${gridColsClass} gap-5`}>
              {filteredProjects.map((proj, idx) => {
                const imgUrl = proj.imageUrl;
                const category = proj.category || proj.role || 'Projet';
                const linkUrl = proj.linkUrl || '';
                const isFeaturedBento =
                  effectiveProjectLayout === 'bento' && idx === 0 && filteredProjects.length >= 3;
                return (
                  <SpotlightCard
                    as="article"
                    key={proj.id || idx}
                    className={`group cursor-pointer transition-transform duration-300 hover:-translate-y-0.5 ${
                      isFeaturedBento ? 'md:col-span-2' : ''
                    } ${frame.cardHover}`}
                    style={{
                      backgroundColor: 'var(--pf-surface)',
                      border: '1px solid var(--pf-border)',
                      borderRadius: frame.cardRadius,
                    }}
                    onClick={() =>
                      onOpenLightbox({
                        title: proj.title,
                        category,
                        description: proj.description,
                        role: proj.role,
                        period: proj.period,
                        tags: proj.tags,
                        linkUrl,
                        imageUrl: imgUrl,
                      })
                    }
                  >
                    {variant === 'dev-minimal' && (
                      <div
                        className="px-4 py-2.5 flex items-center justify-between gap-2 text-[11px] font-mono"
                        style={{
                          borderBottom: '1px solid var(--pf-border)',
                          backgroundColor: 'var(--pf-bg)',
                          color: 'var(--pf-muted)',
                        }}
                      >
                        <span className="truncate">
                          <span style={{ color: 'var(--pf-accent)' }}>{String(idx + 1).padStart(2, '0')}</span>
                          {' · '}
                          {category}
                        </span>
                        {proj.period && <span className="tabular-nums shrink-0">{proj.period}</span>}
                      </div>
                    )}
                    {imgUrl ? (
                      <div
                        className={`${isFeaturedBento ? 'aspect-[16/9]' : 'aspect-[16/10]'} overflow-hidden w-full`}
                        style={{ backgroundColor: 'var(--pf-bg)' }}
                      >
                        <img
                          src={imgUrl}
                          alt={proj.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      </div>
                    ) : (
                      <ProjectCoverFallback
                        title={proj.title}
                        category={category}
                        index={idx}
                        compact={isFeaturedBento}
                      />
                    )}
                    <div className="p-5 sm:p-6 flex-1 flex flex-col gap-2.5">
                      <div
                        className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider"
                        style={{ color: 'var(--pf-accent)' }}
                      >
                        <span className="truncate">{category}</span>
                        {proj.period && (
                          <span className="tabular-nums shrink-0" style={{ color: 'var(--pf-muted)' }}>
                            {proj.period}
                          </span>
                        )}
                      </div>
                      <h3
                        className={`${isFeaturedBento ? 'text-xl sm:text-2xl' : 'text-lg'} font-bold leading-snug`}
                        style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                      >
                        {proj.title}
                      </h3>
                      {proj.description && (
                        <p
                          className={`text-sm leading-relaxed flex-1 ${isFeaturedBento ? 'line-clamp-3' : 'line-clamp-2'}`}
                          style={{ color: 'var(--pf-muted)' }}
                        >
                          {proj.description}
                        </p>
                      )}
                      <div
                        className="pt-3 mt-auto flex items-center justify-between gap-2"
                        style={{ borderTop: '1px solid color-mix(in srgb, var(--pf-border) 65%, transparent)' }}
                      >
                        <span
                          className="text-xs font-semibold inline-flex items-center gap-1"
                          style={{ color: 'var(--pf-text)' }}
                        >
                          <span>Voir l’étude de cas</span>
                          <ArrowUpRight
                            size={13}
                            className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            style={{ color: 'var(--pf-accent)' }}
                          />
                        </span>
                        {proj.tags.length > 0 && (
                          <span className="text-[11px] font-mono truncate max-w-[50%]" style={{ color: 'var(--pf-muted)' }}>
                            {proj.tags.slice(0, 2).join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (section.type === 'skills') {
    if (resolved.skills.length === 0 && !editMode) return null;
    return (
      <section {...sectionWrapperProps}>
        {renderAmbientAndTopRule()}
        <div className={`${frame.innerWidth} space-y-8 relative z-10 ${revealCls}`} style={revealStyle}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            eyebrow={frame.vs.eyebrow}
            alignment={frame.vs.alignment}
            headingScaleClass={frame.headingScaleClass}
            sectionId={section.id}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          {variant === 'dev-minimal' ? (
            <div className="flex flex-wrap gap-x-4 gap-y-3 text-sm sm:text-base font-mono" style={{ color: 'var(--pf-text)' }}>
              {resolved.skills.map((sk, idx) => (
                <span key={sk.id || idx} className="inline-flex items-center gap-4">
                  <InlineEditableText
                    as="span"
                    value={sk.name}
                    editable={Boolean(inlineItem)}
                    placeholder="Compétence"
                    ariaLabel="Nom de la compétence"
                    onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { name: val }) : undefined}
                  />
                  {idx < resolved.skills.length - 1 && (
                    <span style={{ color: 'var(--pf-accent)' }} aria-hidden="true">
                      /
                    </span>
                  )}
                </span>
              ))}
            </div>
          ) : variant === 'uiux-sunny' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-5">
              {resolved.skills.map((sk, idx) => {
                const pct = Math.max(20, Math.min(100, (Number(sk.level) || 3) * 20));
                return (
                  <div key={sk.id || idx} className="space-y-2">
                    <div className="flex items-center justify-between text-sm font-semibold">
                  <span style={{ color: 'var(--pf-text)' }}>
                    <InlineEditableText
                      as="span"
                      value={sk.name}
                      editable={Boolean(inlineItem)}
                      placeholder="Compétence"
                      ariaLabel="Nom de la compétence"
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { name: val }) : undefined}
                    />
                  </span>
                      <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                        {pct}%
                      </span>
                    </div>
                    <div
                      className="h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--pf-surface)' }}
                    >
                      <motion.div
                        className="h-full rounded-full"
                        style={{ backgroundColor: 'var(--pf-accent)' }}
                        initial={prefersReduced ? { width: `${pct}%` } : { width: '0%' }}
                        whileInView={{ width: `${pct}%` }}
                        viewport={{ once: true, amount: 0.1 }}
                        transition={{ duration: 0.7, delay: Math.min(idx * 0.04, 0.3), ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={`grid ${frame.vs.columns ? frame.colsCls : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'} gap-3.5`}>
              {resolved.skills.map((sk, idx) => {
                const pct = Math.max(20, Math.min(100, (Number(sk.level) || 3) * 20));
                return (
                  <SpotlightCard
                    key={sk.id || idx}
                    className={`p-4 ${frame.cardHover}`}
                    style={{
                      backgroundColor: 'var(--pf-surface)',
                      border: '1px solid var(--pf-border)',
                      borderRadius: 'var(--pf-radius-sm)',
                    }}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold truncate" style={{ color: 'var(--pf-text)' }}>
                          <InlineEditableText
                            as="span"
                            value={sk.name}
                            editable={Boolean(inlineItem)}
                            placeholder="Compétence"
                            ariaLabel="Nom de la compétence"
                            onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { name: val }) : undefined}
                          />
                        </span>
                        <span className="text-[11px] font-mono tabular-nums shrink-0" style={{ color: 'var(--pf-accent)' }}>
                          {pct}%
                        </span>
                      </div>
                      <div
                        className="h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--pf-border)' }}
                      >
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: 'var(--pf-accent)' }}
                          initial={prefersReduced ? { width: `${pct}%` } : { width: '0%' }}
                          whileInView={{ width: `${pct}%` }}
                          viewport={{ once: true, amount: 0.1 }}
                          transition={{ duration: 0.65, delay: Math.min(idx * 0.03, 0.25), ease: [0.22, 1, 0.36, 1] }}
                        />
                      </div>
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (section.type === 'experience') {
    if (resolved.experiences.length === 0 && !editMode) return null;
    return (
      <section {...sectionWrapperProps}>
        {renderAmbientAndTopRule()}
        <div className={`${frame.innerWidth} space-y-8 relative z-10 ${revealCls}`} style={revealStyle}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            eyebrow={frame.vs.eyebrow}
            alignment={frame.vs.alignment}
            headingScaleClass={frame.headingScaleClass}
            sectionId={section.id}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          <div
            className={variant === 'uiux-sunny' || variant === 'agency-yellow' ? 'space-y-4' : 'border-y'}
            style={{ borderColor: 'var(--pf-border)' }}
          >
            {resolved.experiences.map((exp, idx) =>
              variant === 'uiux-sunny' || variant === 'agency-yellow' ? (
                <SpotlightCard
                  as="article"
                  key={exp.id || idx}
                  className={`p-5 sm:p-6 ${frame.cardHover}`}
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: frame.cardRadius,
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8">
                    <div className="sm:w-44 shrink-0 text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                      <InlineEditableText
                        as="span"
                        value={exp.period}
                        editable={Boolean(inlineItem)}
                        placeholder="Période"
                        ariaLabel="Période d’expérience"
                        onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { period: val }) : undefined}
                      />
                    </div>
                    <div className="space-y-1.5 flex-1">
                      <h3
                        className="text-base sm:text-lg font-bold leading-snug"
                        style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                      >
                        <InlineEditableText
                          as="span"
                          value={exp.role}
                          editable={Boolean(inlineItem)}
                          placeholder="Poste"
                          ariaLabel="Poste occupé"
                          onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { role: val }) : undefined}
                        />
                        {(exp.company || inlineItem) ? (
                          <span className="font-normal" style={{ color: 'var(--pf-muted)' }}>
                            {' '}·{' '}
                            <InlineEditableText
                              as="span"
                              value={exp.company}
                              editable={Boolean(inlineItem)}
                              placeholder="Entreprise"
                              ariaLabel="Entreprise"
                              onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { company: val }) : undefined}
                            />
                          </span>
                        ) : null}
                      </h3>
                      {(exp.description || inlineItem) && (
                        <InlineEditableText
                          as="p"
                          value={exp.description}
                          editable={Boolean(inlineItem)}
                          multiline
                          placeholder="Décrivez vos missions…"
                          ariaLabel="Description de l’expérience"
                          className="text-sm leading-relaxed whitespace-pre-line"
                          style={{ color: 'var(--pf-muted)' }}
                          onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { description: val }) : undefined}
                        />
                      )}
                    </div>
                  </div>
                </SpotlightCard>
              ) : (
                <article
                  key={exp.id || idx}
                  className="py-5 flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-8"
                  style={{ borderTop: idx > 0 ? '1px solid var(--pf-border)' : undefined }}
                >
                  <div className="sm:w-44 shrink-0 text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                    <InlineEditableText
                      as="span"
                      value={exp.period}
                      editable={Boolean(inlineItem)}
                      placeholder="Période"
                      ariaLabel="Période d’expérience"
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { period: val }) : undefined}
                    />
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <h3
                      className="text-base sm:text-lg font-bold leading-snug"
                      style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                    >
                      <InlineEditableText
                        as="span"
                        value={exp.role}
                        editable={Boolean(inlineItem)}
                        placeholder="Poste"
                        ariaLabel="Poste occupé"
                        onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { role: val }) : undefined}
                      />
                      {(exp.company || inlineItem) ? (
                        <span className="font-normal" style={{ color: 'var(--pf-muted)' }}>
                          {' '}·{' '}
                          <InlineEditableText
                            as="span"
                            value={exp.company}
                            editable={Boolean(inlineItem)}
                            placeholder="Entreprise"
                            ariaLabel="Entreprise"
                            onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { company: val }) : undefined}
                          />
                        </span>
                      ) : null}
                    </h3>
                    {(exp.description || inlineItem) && (
                      <InlineEditableText
                        as="p"
                        value={exp.description}
                        editable={Boolean(inlineItem)}
                        multiline
                        placeholder="Décrivez vos missions…"
                        ariaLabel="Description de l’expérience"
                        className="text-sm leading-relaxed whitespace-pre-line"
                        style={{ color: 'var(--pf-muted)' }}
                        onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { description: val }) : undefined}
                      />
                    )}
                  </div>
                </article>
              )
            )}
          </div>
        </div>
      </section>
    );
  }

  if (section.type === 'education') {
    if (resolved.education.length === 0 && !editMode) return null;
    return (
      <section {...sectionWrapperProps}>
        {renderAmbientAndTopRule()}
        <div className={`${frame.innerWidth} space-y-8 relative z-10 ${revealCls}`} style={revealStyle}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            eyebrow={frame.vs.eyebrow}
            alignment={frame.vs.alignment}
            headingScaleClass={frame.headingScaleClass}
            sectionId={section.id}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          <div className={`grid ${frame.vs.columns ? frame.colsCls : 'grid-cols-1 md:grid-cols-2'} gap-4`}>
            {resolved.education.map((edu, idx) =>
              variant === 'dev-minimal' ? (
                <article
                  key={edu.id || idx}
                  className={`border-t pt-4 space-y-1 ${frame.cardHover}`}
                  style={{ borderColor: 'var(--pf-border)' }}
                >
                  {(edu.year || inlineItem) && (
                    <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                      <InlineEditableText
                        as="span"
                        value={edu.year}
                        editable={Boolean(inlineItem)}
                        placeholder="Année"
                        ariaLabel="Année de formation"
                        onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { year: val }) : undefined}
                      />
                    </div>
                  )}
                  <h3
                    className="text-base font-bold leading-snug"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                  >
                    <InlineEditableText
                      as="span"
                      value={edu.degree}
                      editable={Boolean(inlineItem)}
                      placeholder="Diplôme / Formation"
                      ariaLabel="Diplôme"
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { degree: val }) : undefined}
                    />
                  </h3>
                  {(edu.school || inlineItem) && (
                    <InlineEditableText
                      as="p"
                      value={edu.school}
                      editable={Boolean(inlineItem)}
                      placeholder="École / Organisme"
                      ariaLabel="École"
                      className="text-sm"
                      style={{ color: 'var(--pf-muted)' }}
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { school: val }) : undefined}
                    />
                  )}
                  {(edu.details || inlineItem) && (
                    <InlineEditableText
                      as="p"
                      value={edu.details || ''}
                      editable={Boolean(inlineItem)}
                      multiline
                      placeholder="Détails (optionnel)"
                      ariaLabel="Détails de la formation"
                      className="text-xs leading-relaxed pt-1"
                      style={{ color: 'var(--pf-muted)' }}
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { details: val }) : undefined}
                    />
                  )}
                </article>
              ) : (
                <SpotlightCard
                  as="article"
                  key={edu.id || idx}
                  className={`p-5 ${frame.cardHover}`}
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: frame.cardRadius,
                  }}
                >
                  <div className="space-y-1.5">
                    {(edu.year || inlineItem) && (
                      <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                        <InlineEditableText
                          as="span"
                          value={edu.year}
                          editable={Boolean(inlineItem)}
                          placeholder="Année"
                          ariaLabel="Année de formation"
                          onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { year: val }) : undefined}
                        />
                      </div>
                    )}
                    <h3
                      className="text-base font-bold leading-snug"
                      style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                    >
                      <InlineEditableText
                        as="span"
                        value={edu.degree}
                        editable={Boolean(inlineItem)}
                        placeholder="Diplôme / Formation"
                        ariaLabel="Diplôme"
                        onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { degree: val }) : undefined}
                      />
                    </h3>
                    {(edu.school || inlineItem) && (
                      <InlineEditableText
                        as="p"
                        value={edu.school}
                        editable={Boolean(inlineItem)}
                        placeholder="École / Organisme"
                        ariaLabel="École"
                        className="text-sm"
                        style={{ color: 'var(--pf-muted)' }}
                        onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { school: val }) : undefined}
                      />
                    )}
                    {(edu.details || inlineItem) && (
                      <InlineEditableText
                        as="p"
                        value={edu.details || ''}
                        editable={Boolean(inlineItem)}
                        multiline
                        placeholder="Détails (optionnel)"
                        ariaLabel="Détails de la formation"
                        className="text-xs leading-relaxed pt-1"
                        style={{ color: 'var(--pf-muted)' }}
                        onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { details: val }) : undefined}
                      />
                    )}
                  </div>
                </SpotlightCard>
              )
            )}
          </div>
        </div>
      </section>
    );
  }

  if (section.type === 'team') {
    if (resolved.experts.length === 0 && !editMode) return null;
    return (
      <section {...sectionWrapperProps}>
        {renderAmbientAndTopRule()}
        <div className={`${frame.innerWidth} space-y-8 relative z-10 ${revealCls}`} style={revealStyle}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            eyebrow={frame.vs.eyebrow}
            alignment={frame.vs.alignment}
            headingScaleClass={frame.headingScaleClass}
            sectionId={section.id}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          <div className={`grid ${frame.vs.columns ? frame.colsCls : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'} gap-5`}>
            {resolved.experts.map((exp, idx) => (
              <SpotlightCard
                as="article"
                key={exp.id || idx}
                className={variant === 'dev-minimal' ? `border-t pt-4 ${frame.cardHover}` : `p-5 ${frame.cardHover}`}
                style={
                  variant === 'dev-minimal'
                    ? { borderColor: 'var(--pf-border)' }
                    : {
                        backgroundColor: 'var(--pf-surface)',
                        border: '1px solid var(--pf-border)',
                        borderRadius: frame.cardRadius,
                      }
                }
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3.5">
                    {exp.img ? (
                      <img
                        src={exp.img}
                        alt={exp.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-full object-cover shrink-0"
                        style={{ border: '1px solid var(--pf-border)' }}
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                        style={{
                          backgroundColor: 'color-mix(in srgb, var(--pf-accent) 16%, transparent)',
                          color: 'var(--pf-accent)',
                        }}
                      >
                        {(exp.name || 'E').slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3
                        className="text-sm font-bold truncate"
                        style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                      >
                        <InlineEditableText
                          as="span"
                          value={exp.name}
                          editable={Boolean(inlineItem)}
                          placeholder="Nom"
                          ariaLabel="Nom du membre"
                          onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { name: val }) : undefined}
                        />
                      </h3>
                      {(exp.role || inlineItem) && (
                        <InlineEditableText
                          as="p"
                          value={exp.role || ''}
                          editable={Boolean(inlineItem)}
                          placeholder="Rôle"
                          ariaLabel="Rôle du membre"
                          className="text-xs truncate"
                          style={{ color: 'var(--pf-accent)' }}
                          onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { role: val }) : undefined}
                        />
                      )}
                    </div>
                  </div>
                  {(exp.bio || inlineItem) && (
                    <InlineEditableText
                      as="p"
                      value={exp.bio || ''}
                      editable={Boolean(inlineItem)}
                      multiline
                      placeholder="Biographie courte"
                      ariaLabel="Biographie du membre"
                      className="text-xs sm:text-sm leading-relaxed"
                      style={{ color: 'var(--pf-muted)' }}
                      onCommit={inlineItem ? (val) => inlineItem(section.id, idx, { bio: val }) : undefined}
                    />
                  )}
                </div>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (section.type === 'testimonials') {
    if (resolved.testimonials.length === 0 && !editMode) return null;
    const total = resolved.testimonials.length;
    const safeTstIdx = total > 0 ? testimonialIdx % total : 0;
    const useCarousel = total > 2;
    const activeItems = useCarousel
      ? [resolved.testimonials[safeTstIdx], resolved.testimonials[(safeTstIdx + 1) % total]]
      : resolved.testimonials;

    return (
      <section {...sectionWrapperProps}>
        {renderAmbientAndTopRule()}
        <div className={`${frame.innerWidth} space-y-8 relative z-10 ${revealCls}`} style={revealStyle}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <SectionHeading
              variant={variant}
              title={section.title}
              subtitle={section.subtitle}
              eyebrow={frame.vs.eyebrow}
              alignment={frame.vs.alignment}
              headingScaleClass={frame.headingScaleClass}
              sectionId={section.id}
              editMode={editMode}
              onEdit={onEdit}
              sectionLabel={section.title}
            />
            {useCarousel && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-label="Témoignage précédent"
                  onClick={() => setTestimonialIdx((i) => (i - 1 + total) % total)}
                  className="w-9 h-9 flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                  style={{
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius-sm)',
                    color: 'var(--pf-text)',
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-xs font-mono tabular-nums px-1" style={{ color: 'var(--pf-muted)' }}>
                  {safeTstIdx + 1}/{total}
                </span>
                <button
                  type="button"
                  aria-label="Témoignage suivant"
                  onClick={() => setTestimonialIdx((i) => (i + 1) % total)}
                  className="w-9 h-9 flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                  style={{
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius-sm)',
                    color: 'var(--pf-text)',
                  }}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {activeItems.map((tst, idx) => {
              const realIdx = useCarousel ? (safeTstIdx + idx) % total : idx;
              return variant === 'dev-minimal' ? (
                <blockquote
                  key={tst.id || idx}
                  className="border-t pt-5 space-y-3"
                  style={{ borderColor: 'var(--pf-border)' }}
                >
                  <p className="text-sm sm:text-base leading-relaxed italic" style={{ color: 'var(--pf-text)' }}>
                    « <InlineEditableText
                      as="span"
                      value={tst.quote}
                      editable={Boolean(inlineItem)}
                      multiline
                      placeholder="Témoignage"
                      ariaLabel="Citation du témoignage"
                      onCommit={inlineItem ? (val) => inlineItem(section.id, realIdx, { quote: val }) : undefined}
                    /> »
                  </p>
                  <footer className="text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
                    <InlineEditableText
                      as="span"
                      value={tst.author}
                      editable={Boolean(inlineItem)}
                      placeholder="Auteur"
                      ariaLabel="Auteur du témoignage"
                      className="font-semibold"
                      style={{ color: 'var(--pf-text)' }}
                      onCommit={inlineItem ? (val) => inlineItem(section.id, realIdx, { author: val }) : undefined}
                    />
                    {(tst.role || inlineItem) ? (
                      <>
                        {' · '}
                        <InlineEditableText
                          as="span"
                          value={tst.role || ''}
                          editable={Boolean(inlineItem)}
                          placeholder="Rôle"
                          ariaLabel="Rôle de l'auteur"
                          onCommit={inlineItem ? (val) => inlineItem(section.id, realIdx, { role: val }) : undefined}
                        />
                      </>
                    ) : null}
                    {(tst.company || inlineItem) ? (
                      <>
                        {', '}
                        <InlineEditableText
                          as="span"
                          value={tst.company || ''}
                          editable={Boolean(inlineItem)}
                          placeholder="Entreprise"
                          ariaLabel="Entreprise de l'auteur"
                          onCommit={inlineItem ? (val) => inlineItem(section.id, realIdx, { company: val }) : undefined}
                        />
                      </>
                    ) : null}
                  </footer>
                </blockquote>
              ) : (
                <SpotlightCard
                  as="blockquote"
                  key={tst.id || idx}
                  className={`p-6 sm:p-7 ${frame.cardHover}`}
                  style={{
                    backgroundColor: variant === 'agency-yellow' ? 'var(--pf-bg)' : 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: frame.cardRadius,
                  }}
                >
                  <div className="flex flex-col gap-4 h-full">
                    <p
                      className="text-sm sm:text-base leading-relaxed italic flex-1"
                      style={{ color: 'var(--pf-text)' }}
                    >
                      « <InlineEditableText
                        as="span"
                        value={tst.quote}
                        editable={Boolean(inlineItem)}
                        multiline
                        placeholder="Témoignage"
                        ariaLabel="Citation du témoignage"
                        onCommit={inlineItem ? (val) => inlineItem(section.id, realIdx, { quote: val }) : undefined}
                      /> »
                    </p>
                    <footer className="text-xs pt-3" style={{ borderTop: '1px solid var(--pf-border)', color: 'var(--pf-muted)' }}>
                      <InlineEditableText
                        as="span"
                        value={tst.author}
                        editable={Boolean(inlineItem)}
                        placeholder="Auteur"
                        ariaLabel="Auteur du témoignage"
                        className="font-semibold"
                        style={{ color: 'var(--pf-text)' }}
                        onCommit={inlineItem ? (val) => inlineItem(section.id, realIdx, { author: val }) : undefined}
                      />
                      {(tst.role || inlineItem) ? (
                        <>
                          {' · '}
                          <InlineEditableText
                            as="span"
                            value={tst.role || ''}
                            editable={Boolean(inlineItem)}
                            placeholder="Rôle"
                            ariaLabel="Rôle de l'auteur"
                            onCommit={inlineItem ? (val) => inlineItem(section.id, realIdx, { role: val }) : undefined}
                          />
                        </>
                      ) : null}
                      {(tst.company || inlineItem) ? (
                        <>
                          {', '}
                          <InlineEditableText
                            as="span"
                            value={tst.company || ''}
                            editable={Boolean(inlineItem)}
                            placeholder="Entreprise"
                            ariaLabel="Entreprise de l'auteur"
                            onCommit={inlineItem ? (val) => inlineItem(section.id, realIdx, { company: val }) : undefined}
                          />
                        </>
                      ) : null}
                    </footer>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  return null;
}

export function UnifiedPortfolioSections({
  variant,
  orderedSections,
  doc,
  data,
  hero,
  tokens,
  showContact,
  editMode,
  onSelectSection,
}: {
  variant: PortfolioDesignVariant;
  orderedSections: PortfolioSection[];
  doc: CVDocument;
  data: PortfolioData;
  hero: UnifiedHeroContent;
  tokens: ResolvedPortfolioThemeTokens;
  showContact: boolean;
  editMode?: boolean;
  onSelectSection?: (sectionId: string) => void;
}) {
  const runtime = useContext(PortfolioRuntimeContext);
  const [lightboxItem, setLightboxItem] = useState<LightboxProjectItem | null>(null);
  const containerClass = getContainerClass(variant);

  const handleOpenLightbox = (item: LightboxProjectItem) => {
    runtime.onTrackEvent?.('project_click', item.title);
    setLightboxItem(item);
  };

  return (
    <>
      {orderedSections.map((section) => {
        const customBlocks = Array.isArray(section.data?.blocks)
          ? (section.data.blocks as import('../../types/wemantche').PortfolioSectionBlock[])
          : [];
        const inner = isCoreSectionType(section.type) ? (
          <>
            <CoreSectionBlock
              section={section}
              variant={variant}
              doc={doc}
              data={data}
              hero={hero}
              tokens={tokens}
              editMode={editMode}
              onSelectSection={onSelectSection}
              onOpenLightbox={handleOpenLightbox}
            />
            {customBlocks.length > 0 && (
              <div
                className={`${containerClass} pb-10 sm:pb-12`}
                style={{
                  backgroundColor: section.visualStyle?.backgroundColor || undefined,
                  color: section.visualStyle?.textColor || undefined,
                }}
              >
                <CustomBlocksRenderer
                  blocks={customBlocks}
                  cardHover=""
                  cardRadius="var(--pf-radius)"
                  galleryImages={data.galleryImages}
                  editMode={editMode}
                  onUpdateBlock={
                    editMode && runtime.blockEditor?.onUpdateFreeBlock
                      ? (bi, patch) => runtime.blockEditor?.onUpdateFreeBlock?.(section.id, bi, patch)
                      : undefined
                  }
                  onRemoveBlock={
                    editMode && runtime.blockEditor?.onRemoveFreeBlock
                      ? (bi) => runtime.blockEditor?.onRemoveFreeBlock?.(section.id, bi)
                      : undefined
                  }
                />
              </div>
            )}
          </>
        ) : (
          <AnimatedPortfolioSection
            section={section}
            data={data}
            editMode={editMode}
            onSelectSection={onSelectSection}
            onUpdateSectionField={runtime.blockEditor?.onUpdateSectionField}
            onUpdateSectionDataField={runtime.blockEditor?.onUpdateSectionDataField}
            onUpdateSectionItemField={runtime.blockEditor?.onUpdateSectionItemField}
            onUpdateFreeBlock={runtime.blockEditor?.onUpdateFreeBlock}
            onRemoveFreeBlock={runtime.blockEditor?.onRemoveFreeBlock}
            containerClassName={containerClass}
          />
        );
        return (
          <GutenbergBlockFrame
            key={section.id}
            blockId={section.id}
            label={section.title || section.type}
            canMove
            canToggle
            bridge={runtime.blockEditor}
          >
            {inner}
          </GutenbergBlockFrame>
        );
      })}
      {editMode && runtime.blockEditor?.onOpenInserter && (
        <div className={`${containerClass} py-6`}>
          <button
            type="button"
            onClick={() => runtime.blockEditor?.onOpenInserter?.()}
            className="w-full py-3.5 px-4 rounded-[6px] border-2 border-dashed border-[#3858e9]/35 bg-[#3858e9]/[0.03] hover:bg-[#3858e9]/[0.08] text-[#3858e9] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Plus size={15} />
            <span>Ajouter une section ou un bloc de texte</span>
          </button>
        </div>
      )}
      {lightboxItem && (
        <PortfolioLightbox
          item={lightboxItem}
          onClose={() => setLightboxItem(null)}
          isDark={tokens.isDark}
          accentColor={tokens.accent}
          contactEmail={doc.personal.email}
          showContact={showContact}
        />
      )}
    </>
  );
}

export function UnifiedPortfolioContactFooter({
  variant,
  hero,
  contact,
}: {
  variant: PortfolioDesignVariant;
  hero: UnifiedHeroContent;
  contact: UnifiedContactInfo;
}) {
  const runtime = useContext(PortfolioRuntimeContext);
  const containerClass = getContainerClass(variant);
  const footerCfg = runtime.footer || {};
  const inlineFooter = runtime.editMode ? runtime.blockEditor?.onUpdateFooterField : undefined;
  const inlinePersonal = runtime.editMode ? runtime.blockEditor?.onUpdatePersonalField : undefined;

  const eyebrowValue = footerCfg.eyebrow ?? 'Contact & collaboration';
  const headingValue =
    footerCfg.heading !== undefined
      ? footerCfg.heading
      : hero.quoteText && hero.quoteText.length <= 72
        ? hero.quoteText
        : 'Un projet en tête ? Parlons-en.';
  const subtitleValue = footerCfg.subtitle || '';
  const copyrightValue =
    footerCfg.copyrightText !== undefined
      ? footerCfg.copyrightText
      : `© ${new Date().getFullYear()} ${hero.fullName}`;
  const showForm = runtime.showContact !== false && footerCfg.showForm !== false;

  const socialItems = [
    contact.linkedinUrl ? { label: 'LinkedIn', href: contact.linkedinUrl } : null,
    contact.githubUrl ? { label: 'GitHub', href: contact.githubUrl } : null,
    contact.behanceUrl ? { label: 'Behance', href: contact.behanceUrl } : null,
    contact.websiteUrl ? { label: 'Site web', href: contact.websiteUrl } : null,
  ].filter((x): x is { label: string; href: string } => Boolean(x));

  return (
    <GutenbergBlockFrame
      blockId="__contact__"
      label="Contact & Pied de page"
      bridge={runtime.blockEditor}
    >
      <footer
        id="pf-contact"
        style={{
          borderTop: '1px solid var(--pf-border)',
          backgroundColor: variant === 'agency-yellow' ? 'var(--pf-surface)' : undefined,
          paddingBlock: 'var(--pf-section-py)',
        }}
      >
        <div className={`${containerClass} space-y-10`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className={hero.ctaImg && variant === 'agency-yellow' ? 'lg:col-span-7 space-y-5' : 'lg:col-span-8 space-y-5'}>
            <div
              className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em]"
              style={{ color: 'var(--pf-accent)' }}
            >
              <InlineEditableText
                as="span"
                value={eyebrowValue}
                editable={Boolean(inlineFooter)}
                placeholder="Sur-titre contact"
                ariaLabel="Sur-titre du contact"
                onCommit={inlineFooter ? (val) => inlineFooter({ eyebrow: val }) : undefined}
              />
            </div>
            <h2
              className={
                variant === 'dev-minimal'
                  ? 'text-3xl sm:text-4xl font-bold tracking-tight leading-tight'
                  : 'text-3xl sm:text-5xl font-bold tracking-tight leading-[1.06]'
              }
              style={{
                fontFamily: 'var(--pf-font-display)',
                color: 'var(--pf-text)',
                textWrap: 'balance',
              }}
            >
              <InlineEditableText
                as="span"
                value={headingValue}
                editable={Boolean(inlineFooter)}
                placeholder="Titre de contact"
                ariaLabel="Titre du bloc contact"
                onCommit={inlineFooter ? (val) => inlineFooter({ heading: val }) : undefined}
              />
            </h2>

            {(subtitleValue || inlineFooter) && (
              <InlineEditableText
                as="p"
                value={subtitleValue}
                editable={Boolean(inlineFooter)}
                multiline
                placeholder="Ajoutez un message d’invitation (optionnel)…"
                ariaLabel="Sous-titre du bloc contact"
                className="text-sm sm:text-base leading-relaxed max-w-2xl"
                style={{ color: 'var(--pf-muted)' }}
                onCommit={inlineFooter ? (val) => inlineFooter({ subtitle: val }) : undefined}
              />
            )}

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm" style={{ color: 'var(--pf-muted)' }}>
              {(contact.email || inlinePersonal) && (
                <a
                  href={inlinePersonal ? undefined : `mailto:${contact.email}`}
                  onClick={inlinePersonal ? (e) => e.preventDefault() : () => runtime.onTrackEvent?.('email_click', contact.email)}
                  className="inline-flex items-center gap-2 hover:opacity-100 opacity-90 transition-opacity"
                  style={{ color: 'var(--pf-text)' }}
                >
                  <Mail size={15} style={{ color: 'var(--pf-accent)' }} />
                  <InlineEditableText
                    as="span"
                    value={contact.email}
                    editable={Boolean(inlinePersonal)}
                    placeholder="votre@email.com"
                    ariaLabel="E-mail de contact"
                    onCommit={inlinePersonal ? (val) => inlinePersonal('email', val) : undefined}
                  />
                </a>
              )}
              {(contact.phone || inlinePersonal) && (
                <a
                  href={inlinePersonal ? undefined : `tel:${contact.phone}`}
                  onClick={inlinePersonal ? (e) => e.preventDefault() : () => runtime.onTrackEvent?.('phone_click', contact.phone)}
                  className="inline-flex items-center gap-2 hover:opacity-100 opacity-90 transition-opacity"
                  style={{ color: 'var(--pf-text)' }}
                >
                  <Phone size={15} style={{ color: 'var(--pf-accent)' }} />
                  <InlineEditableText
                    as="span"
                    value={contact.phone}
                    editable={Boolean(inlinePersonal)}
                    placeholder="Téléphone"
                    ariaLabel="Téléphone de contact"
                    onCommit={inlinePersonal ? (val) => inlinePersonal('phone', val) : undefined}
                  />
                </a>
              )}
              {(contact.location || inlinePersonal) && (
                <span className="inline-flex items-center gap-2">
                  <MapPin size={15} style={{ color: 'var(--pf-accent)' }} />
                  <InlineEditableText
                    as="span"
                    value={contact.location}
                    editable={Boolean(inlinePersonal)}
                    placeholder="Ville / Pays"
                    ariaLabel="Localisation"
                    onCommit={inlinePersonal ? (val) => inlinePersonal('location', val) : undefined}
                  />
                </span>
              )}
            </div>

            {showForm && (
              <div className="pt-2">
                <OnlineCvContactForm
                  slug={runtime.publicSlug}
                  source={runtime.trafficSource}
                  previewMode={Boolean(runtime.editMode) || !runtime.publicSlug}
                  roundedPill={variant === 'uiux-sunny'}
                  footerConfig={footerCfg}
                  onTrackEvent={runtime.onTrackEvent}
                />
              </div>
            )}
          </div>

          {hero.ctaImg && variant === 'agency-yellow' && (
            <div className="lg:col-span-5">
              <div
                className="overflow-hidden aspect-[4/3]"
                style={{
                  borderRadius: 'var(--pf-radius)',
                  border: '1px solid var(--pf-border)',
                }}
              >
                <img
                  src={hero.ctaImg}
                  alt={hero.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
          )}
        </div>

        <div
          className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
          style={{ borderTop: '1px solid var(--pf-border)', color: 'var(--pf-muted)' }}
        >
          <InlineEditableText
            as="span"
            value={copyrightValue}
            editable={Boolean(inlineFooter)}
            placeholder="© 2026 Votre Nom"
            ariaLabel="Texte de pied de page"
            onCommit={inlineFooter ? (val) => inlineFooter({ copyrightText: val }) : undefined}
          />
          {socialItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-5">
              {socialItems.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => runtime.onTrackEvent?.('social_click', link.label)}
                  className="hover:opacity-100 opacity-85 transition-opacity inline-flex items-center gap-1"
                  style={{ color: 'var(--pf-text)' }}
                >
                  <span>{link.label}</span>
                  <ArrowUpRight size={12} style={{ color: 'var(--pf-accent)' }} />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      </footer>
    </GutenbergBlockFrame>
  );
}

export function buildPortfolioShellData(
  doc: CVDocument,
  data: PortfolioData,
  showContact: boolean
) {
  const hero = getUnifiedHeroContent(doc, data);
  const contact = getUnifiedContactInfo(doc, data, showContact);
  const orderedSections = getOrderedRenderableSections(data);
  return { hero, contact, orderedSections };
}

export function ClassicA4ProjectsShowcase({
  doc,
  showContact = true,
  editMode = false,
  onEditProjects,
  onTrackEvent,
}: {
  doc: CVDocument;
  showContact?: boolean;
  editMode?: boolean;
  onEditProjects?: () => void;
  onTrackEvent?: (type: OnlineCvEventType, label?: string) => void;
}) {
  const [lightboxItem, setLightboxItem] = useState<LightboxProjectItem | null>(null);
  const normalizedData = useMemo(() => normalizePortfolioData(doc, 'classic-a4'), [doc]);
  const projects = useMemo(
    () => getUnifiedProjects(normalizedData, doc),
    [normalizedData, doc]
  );

  if (projects.length === 0 && !editMode) return null;

  return (
    <section
      id="pf-classic-projects"
      className="no-print w-full max-w-[210mm] mx-auto mt-4 sm:mt-6 mb-2 bg-white rounded-xl border border-[#DCE7F0] p-4 sm:p-7 space-y-5 shadow-md shadow-[#0B1F33]/5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E7EFF8] pb-3.5">
        <div className="space-y-0.5">
          <h2 className="text-lg font-bold text-[#0B1F33] tracking-tight">
            Projets & Réalisations
          </h2>
          <p className="text-xs text-[#5B7083]">
            {projects.length > 0
              ? `${projects.length} projet${projects.length > 1 ? 's' : ''} présenté${projects.length > 1 ? 's' : ''} avec aperçu visuel`
              : 'Ajoutez jusqu’à 6 projets illustrés sous votre CV A4'}
          </p>
        </div>
        {editMode && onEditProjects && (
          <button
            type="button"
            onClick={onEditProjects}
            className="h-8 px-3 rounded-lg bg-[#0057B8] hover:bg-[#063B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Pencil size={12} />
            <span>Gérer les projets</span>
          </button>
        )}
      </div>

      {projects.length === 0 ? (
        <button
          type="button"
          onClick={onEditProjects}
          className="w-full p-6 rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-center space-y-1 cursor-pointer transition-colors"
        >
          <div className="text-xs font-bold text-[#0B1F33]">Aucun projet publié</div>
          <div className="text-[11px] text-[#64748B]">
            Cliquez ici pour publier jusqu’à 6 projets avec images et liens.
          </div>
        </button>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((proj, idx) => (
            <article
              key={proj.id || idx}
              onClick={() => {
                onTrackEvent?.('project_click', proj.title);
                setLightboxItem({
                  title: proj.title,
                  category: proj.category,
                  description: proj.description,
                  role: proj.role,
                  period: proj.period,
                  tags: proj.tags,
                  linkUrl: proj.linkUrl,
                  imageUrl: proj.imageUrl,
                });
              }}
              className="group rounded-xl border border-[#DCE7F0] bg-[#FAFCFF] hover:border-[#0057B8]/50 overflow-hidden flex flex-col cursor-pointer transition-all hover:-translate-y-0.5"
            >
              {proj.imageUrl ? (
                <div className="aspect-[16/10] bg-[#E7EFF8] overflow-hidden">
                  <img
                    src={proj.imageUrl}
                    alt={proj.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
              ) : (
                <div className="aspect-[16/10] bg-gradient-to-br from-[#F0F6FC] to-[#E2ECF7] border-b border-[#DCE7F0] p-4 flex flex-col justify-between">
                  <span className="text-[10px] font-mono text-[#0057B8] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-bold text-[#0B1F33] leading-snug line-clamp-2">
                    {proj.title}
                  </span>
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#0057B8]">
                  <span className="truncate">{proj.category}</span>
                  {proj.period && <span className="text-[#64748B] shrink-0">{proj.period}</span>}
                </div>
                <h3 className="text-sm font-bold text-[#0B1F33] leading-snug">
                  {proj.title}
                </h3>
                {proj.description && (
                  <p className="text-xs text-[#5B7083] leading-relaxed line-clamp-3 flex-1">
                    {proj.description}
                  </p>
                )}
                <div className="pt-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#0B1F33] inline-flex items-center gap-1">
                    <span>Détails</span>
                    <ArrowUpRight size={12} className="text-[#0057B8]" />
                  </span>
                  {proj.tags.length > 0 && (
                    <span className="text-[#64748B] truncate max-w-[55%]">
                      {proj.tags.slice(0, 2).join(' · ')}
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {lightboxItem && (
        <PortfolioLightbox
          item={lightboxItem}
          onClose={() => setLightboxItem(null)}
          isDark={false}
          accentColor="#0057B8"
          contactEmail={doc.personal.email}
          showContact={showContact}
        />
      )}
    </section>
  );
}
