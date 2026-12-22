import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Layers,
  Layout,
  Lightbulb,
  Mail,
  MapPin,
  Menu,
  Palette,
  Pencil,
  Phone,
  Smartphone,
  X,
} from 'lucide-react';
import {
  CVDocument,
  OnlineCvEventType,
  PortfolioData,
  PortfolioNavbarConfig,
  PortfolioSection,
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
import { AnimatedPortfolioSection } from './DynamicSectionsBlock';
import { LightboxProjectItem, PortfolioLightbox } from './PortfolioLightbox';
import { OnlineCvContactForm } from './OnlineCvContactForm';

export interface PortfolioRuntimeContextValue {
  navbar?: PortfolioNavbarConfig;
  publicSlug?: string;
  trafficSource?: string;
  editMode?: boolean;
  showContact?: boolean;
  onTrackEvent?: (type: OnlineCvEventType, label?: string) => void;
}

export const PortfolioRuntimeContext = createContext<PortfolioRuntimeContextValue>({});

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
      <header className="sticky top-3 z-40 w-full px-3 sm:px-5 pointer-events-none">
        <div
          className={`max-w-5xl mx-auto ${radiusClass} ${surfaceClass} px-3.5 sm:px-4.5 h-13 flex items-center justify-between gap-3 pointer-events-auto transition-all`}
          style={surfaceStyle}
        >
          {navConfig.showBrand !== false ? (
            <a
              href="#pf-hero"
              className="text-sm sm:text-[15px] font-bold tracking-tight whitespace-nowrap shrink-0 pl-1"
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
      <div className={`${containerClass} h-16 flex items-center justify-between gap-6`}>
        {navConfig.showBrand !== false ? (
          <a
            href="#pf-hero"
            className={`${variant === 'dev-minimal' ? 'text-sm sm:text-base' : 'text-base sm:text-lg'} font-bold tracking-tight whitespace-nowrap shrink-0`}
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
        className={`pointer-events-auto max-w-full ${radiusClass} ${surfaceClass} px-2.5 sm:px-3.5 py-2 flex items-center gap-1.5 sm:gap-2`}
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
  editMode,
  onEdit,
  sectionLabel,
}: {
  variant: PortfolioDesignVariant;
  title: string;
  subtitle?: string;
  editMode?: boolean;
  onEdit?: () => void;
  sectionLabel: string;
}) {
  const titleSize =
    variant === 'dev-minimal'
      ? 'text-xl sm:text-2xl'
      : variant === 'designer-amber'
        ? 'text-2xl sm:text-4xl'
        : 'text-2xl sm:text-3xl';
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="space-y-1.5 max-w-2xl">
        <h2
          className={`${titleSize} font-bold tracking-tight leading-tight`}
          style={{
            fontFamily: 'var(--pf-font-display)',
            color: 'var(--pf-text)',
            textWrap: 'balance',
          }}
        >
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
            {subtitle}
          </p>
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
  const [activeServiceIdx, setActiveServiceIdx] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState('Tous');
  const [testimonialIdx, setTestimonialIdx] = useState(0);

  const containerClass = getContainerClass(variant);
  const resolved = useMemo(() => getCoreSectionData(section, data, doc), [section, data, doc]);
  const onEdit = onSelectSection ? () => onSelectSection(section.id) : undefined;

  const projectCategories = useMemo(() => {
    const set = new Set<string>(['Tous']);
    resolved.unifiedProjects.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [resolved.unifiedProjects]);

  const filteredProjects = useMemo(() => {
    if (variant !== 'uiux-sunny' || selectedCategory === 'Tous') return resolved.unifiedProjects;
    return resolved.unifiedProjects.filter((p) => (p.category || 'Projet') === selectedCategory);
  }, [variant, selectedCategory, resolved.unifiedProjects]);

  const sectionWrapperStyle: React.CSSProperties = {
    borderTop: '1px solid var(--pf-border)',
    paddingBlock: variant === 'dev-minimal' ? 'calc(var(--pf-section-py) * 0.8)' : 'var(--pf-section-py)',
    backgroundColor:
      variant === 'agency-yellow' && (section.type === 'stats' || section.type === 'testimonials')
        ? 'var(--pf-surface)'
        : variant === 'uiux-sunny' && (section.type === 'services' || section.type === 'stats')
          ? 'color-mix(in srgb, var(--pf-surface) 60%, transparent)'
          : undefined,
  };

  const gridColsClass =
    tokens.projectLayout === 'bento' && filteredProjects.length === 3
      ? 'grid-cols-1 md:grid-cols-2'
      : tokens.gridColumns === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  if (section.type === 'stats') {
    if (resolved.stats.length === 0 && !editMode) return null;
    return (
      <section id={`pf-sec-${section.id}`} data-section-id={section.id} style={sectionWrapperStyle}>
        <div className={`${containerClass} space-y-6`}>
          <div className="flex items-center justify-between gap-4">
            <h2
              className={variant === 'dev-minimal' ? 'text-xs font-mono uppercase tracking-wider' : 'text-sm font-semibold'}
              style={{ color: 'var(--pf-muted)', fontFamily: variant === 'dev-minimal' ? undefined : 'var(--pf-font-display)' }}
            >
              {section.title}
            </h2>
            <PortfolioEditChip editMode={editMode} onClick={onEdit} label={section.title} />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {resolved.stats.map((st, idx) => (
              <div
                key={st.id || idx}
                className={
                  variant === 'uiux-sunny'
                    ? 'p-5 space-y-1'
                    : variant === 'dev-minimal'
                      ? 'py-2 border-l-2 pl-4 space-y-1'
                      : variant === 'designer-amber'
                        ? 'py-4 border-t space-y-1'
                        : 'p-5 space-y-1'
                }
                style={
                  variant === 'uiux-sunny' || variant === 'agency-yellow'
                    ? {
                        backgroundColor: 'var(--pf-bg)',
                        border: '1px solid var(--pf-border)',
                        borderRadius: 'var(--pf-radius)',
                      }
                    : variant === 'dev-minimal'
                      ? { borderColor: 'var(--pf-accent)' }
                      : { borderColor: 'var(--pf-border)' }
                }
              >
                <div
                  className={`${variant === 'designer-amber' ? 'text-3xl sm:text-5xl' : 'text-3xl sm:text-4xl'} font-extrabold tabular-nums tracking-tight`}
                  style={{
                    color: variant === 'dev-minimal' ? 'var(--pf-text)' : 'var(--pf-accent)',
                    fontFamily: 'var(--pf-font-display)',
                  }}
                >
                  {st.value}
                </div>
                <div className="text-xs sm:text-sm font-medium" style={{ color: 'var(--pf-muted)' }}>
                  {st.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (section.type === 'about') {
    const imgSrc = hero.aboutImg || hero.editorial1 || hero.heroImg;
    return (
      <section id={`pf-sec-${section.id}`} data-section-id={section.id} style={sectionWrapperStyle}>
        <div className={`${containerClass} space-y-8`}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className={imgSrc && variant !== 'dev-minimal' ? 'lg:col-span-7 space-y-5' : 'lg:col-span-12 space-y-5'}>
              <p
                className="text-base sm:text-[17px] leading-relaxed whitespace-pre-line max-w-3xl"
                style={{ color: 'var(--pf-muted)' }}
              >
                {resolved.aboutBody}
              </p>
              {hero.quoteText && variant !== 'dev-minimal' && (
                <blockquote
                  className="pl-4 py-1 text-base sm:text-lg italic leading-snug max-w-2xl"
                  style={{
                    borderLeft: '3px solid var(--pf-accent)',
                    color: 'var(--pf-text)',
                    fontFamily: 'var(--pf-font-display)',
                  }}
                >
                  « {hero.quoteText} »
                </blockquote>
              )}
              {resolved.aboutHighlights.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {resolved.aboutHighlights.map((item, idx) => (
                    <span
                      key={idx}
                      className={`px-3 py-1 text-xs font-medium ${variant === 'uiux-sunny' ? 'rounded-full' : ''}`}
                      style={{
                        backgroundColor: 'var(--pf-surface)',
                        border: '1px solid var(--pf-border)',
                        color: 'var(--pf-text)',
                        borderRadius: variant === 'uiux-sunny' ? '9999px' : 'var(--pf-radius-sm)',
                      }}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              )}
              {hero.signatureName && (variant === 'designer-amber' || variant === 'agency-yellow') && (
                <div className="pt-2">
                  <div
                    className="text-xl italic font-semibold"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-accent)' }}
                  >
                    {hero.signatureName}
                  </div>
                </div>
              )}
            </div>
            {imgSrc && variant !== 'dev-minimal' && (
              <div className="lg:col-span-5">
                <div
                  className="overflow-hidden aspect-[4/3]"
                  style={{
                    borderRadius: 'var(--pf-radius)',
                    border: '1px solid var(--pf-border)',
                    backgroundColor: 'var(--pf-surface)',
                  }}
                >
                  <img
                    src={imgSrc}
                    alt={hero.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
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

    return (
      <section id={`pf-sec-${section.id}`} data-section-id={section.id} style={sectionWrapperStyle}>
        <div className={`${containerClass} space-y-8`}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />

          {variant === 'agency-yellow' && currentService ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 flex flex-col">
                {resolved.services.map((srv, idx) => {
                  const active = idx === safeIdx;
                  return (
                    <button
                      key={srv.id || idx}
                      type="button"
                      onClick={() => setActiveServiceIdx(idx)}
                      className="w-full text-left py-4 px-3 flex items-center justify-between gap-4 cursor-pointer transition-colors"
                      style={{
                        borderTop: idx > 0 ? '1px solid var(--pf-border)' : undefined,
                        backgroundColor: active ? 'var(--pf-surface)' : 'transparent',
                        color: active ? 'var(--pf-text)' : 'var(--pf-muted)',
                      }}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-mono font-bold tabular-nums" style={{ color: active ? 'var(--pf-accent)' : 'var(--pf-muted)' }}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="font-bold text-base truncate" style={{ fontFamily: 'var(--pf-font-display)' }}>
                          {srv.title}
                        </span>
                      </span>
                      <ArrowRight size={15} style={{ color: active ? 'var(--pf-accent)' : 'var(--pf-muted)' }} />
                    </button>
                  );
                })}
              </div>
              <div
                className="lg:col-span-7 p-6 sm:p-8 space-y-4"
                style={{
                  backgroundColor: 'var(--pf-surface)',
                  border: '1px solid var(--pf-border)',
                  borderRadius: 'var(--pf-radius)',
                }}
              >
                <ServiceIcon icon={currentService.icon} size={24} />
                <h3 className="text-2xl font-bold" style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}>
                  {currentService.title}
                </h3>
                <p className="text-[15px] leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                  {currentService.description}
                </p>
                {(currentService.tags || []).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {currentService.tags.map((tag, ti) => (
                      <span
                        key={ti}
                        className="px-2.5 py-1 text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--pf-bg)',
                          border: '1px solid var(--pf-border)',
                          borderRadius: 'var(--pf-radius-sm)',
                          color: 'var(--pf-text)',
                        }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : variant === 'designer-amber' ? (
            <div className="border-y" style={{ borderColor: 'var(--pf-border)' }}>
              {resolved.services.map((srv, idx) => {
                const isOpen = idx === safeIdx;
                return (
                  <div
                    key={srv.id || idx}
                    style={{ borderTop: idx > 0 ? '1px solid var(--pf-border)' : undefined }}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveServiceIdx(isOpen ? -1 : idx)}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="flex items-baseline gap-4">
                        <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-lg sm:text-xl font-bold" style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}>
                          {srv.title}
                        </span>
                      </span>
                      <ChevronDown
                        size={18}
                        className={`shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        style={{ color: 'var(--pf-muted)' }}
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-5 pl-9 space-y-3 max-w-2xl">
                        <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                          {srv.description}
                        </p>
                        {(srv.tags || []).length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {srv.tags.map((tag, ti) => (
                              <span key={ti} className="text-xs font-mono" style={{ color: 'var(--pf-accent)' }}>
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : variant === 'dev-minimal' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {resolved.services.map((srv, idx) => (
                <div key={srv.id || idx} className="border-t pt-4 space-y-2" style={{ borderColor: 'var(--pf-border)' }}>
                  <div className="flex items-center gap-2 text-xs font-mono" style={{ color: 'var(--pf-accent)' }}>
                    <span>{String(idx + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="text-base font-bold" style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}>
                    {srv.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                    {srv.description}
                  </p>
                  {(srv.tags || []).length > 0 && (
                    <p className="text-xs font-mono" style={{ color: 'var(--pf-muted)' }}>
                      {srv.tags.join(' / ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {resolved.services.map((srv, idx) => (
                <article
                  key={srv.id || idx}
                  className="p-6 space-y-3"
                  style={{
                    backgroundColor: 'var(--pf-bg)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius)',
                  }}
                >
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--pf-accent) 12%, transparent)' }}
                  >
                    <ServiceIcon icon={srv.icon} size={21} />
                  </div>
                  <h3 className="text-lg font-bold" style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}>
                    {srv.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                    {srv.description}
                  </p>
                  {(srv.tags || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {srv.tags.map((tag, ti) => (
                        <span
                          key={ti}
                          className="px-2.5 py-0.5 text-[11px] font-medium rounded-full"
                          style={{
                            backgroundColor: 'var(--pf-surface)',
                            color: 'var(--pf-muted)',
                          }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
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
      <section id={`pf-sec-${section.id}`} data-section-id={section.id} style={sectionWrapperStyle}>
        <div className={`${containerClass} space-y-8`}>
          <div className="space-y-4">
            <SectionHeading
              variant={variant}
              title={section.title}
              subtitle={section.subtitle}
              editMode={editMode}
              onEdit={onEdit}
              sectionLabel={section.title}
            />
            {variant === 'uiux-sunny' && projectCategories.length > 2 && (
              <div className="flex flex-wrap gap-2">
                {projectCategories.map((cat) => {
                  const active = cat === selectedCategory;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-full cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--pf-accent)' : 'var(--pf-surface)',
                        color: active ? 'var(--pf-accent-fg)' : 'var(--pf-text)',
                        border: `1px solid ${active ? 'var(--pf-accent)' : 'var(--pf-border)'}`,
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
                borderRadius: 'var(--pf-radius)',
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
          ) : (
            <div className={`grid ${gridColsClass} gap-5`}>
              {filteredProjects.map((proj, idx) => {
                const imgUrl = proj.imageUrl;
                const category = proj.category || proj.role || 'Projet';
                const linkUrl = proj.linkUrl || '';
                return (
                  <article
                    key={proj.id || idx}
                    className={`group overflow-hidden flex flex-col cursor-pointer transition-transform hover:-translate-y-0.5 ${
                      tokens.projectLayout === 'bento' && idx === 0 && filteredProjects.length === 3 ? 'md:col-span-2' : ''
                    }`}
                    style={{
                      backgroundColor: variant === 'dev-minimal' ? 'transparent' : 'var(--pf-surface)',
                      border: '1px solid var(--pf-border)',
                      borderRadius: 'var(--pf-radius)',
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
                    {imgUrl && (
                      <div className="aspect-[16/10] overflow-hidden" style={{ backgroundColor: 'var(--pf-bg)' }}>
                        <img
                          src={imgUrl}
                          alt={proj.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                    )}
                    <div className="p-5 flex-1 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono" style={{ color: 'var(--pf-accent)' }}>
                        <span>{category}</span>
                        {proj.period && <span style={{ color: 'var(--pf-muted)' }}>{proj.period}</span>}
                      </div>
                      <h3
                        className="text-lg font-bold leading-snug"
                        style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                      >
                        {proj.title}
                      </h3>
                      {proj.description && (
                        <p className="text-sm leading-relaxed line-clamp-3 flex-1" style={{ color: 'var(--pf-muted)' }}>
                          {proj.description}
                        </p>
                      )}
                      <div className="pt-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold inline-flex items-center gap-1" style={{ color: 'var(--pf-text)' }}>
                          <span>Voir le détail</span>
                          <ArrowUpRight size={13} style={{ color: 'var(--pf-accent)' }} />
                        </span>
                        {proj.tags.length > 0 && (
                          <span className="text-[11px] truncate max-w-[55%]" style={{ color: 'var(--pf-muted)' }}>
                            {proj.tags.slice(0, 2).join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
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
      <section id={`pf-sec-${section.id}`} data-section-id={section.id} style={sectionWrapperStyle}>
        <div className={`${containerClass} space-y-8`}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          {variant === 'dev-minimal' ? (
            <div className="flex flex-wrap gap-x-4 gap-y-2.5 text-sm font-mono" style={{ color: 'var(--pf-text)' }}>
              {resolved.skills.map((sk, idx) => (
                <span key={sk.id || idx} className="inline-flex items-center gap-3">
                  <span>{sk.name}</span>
                  {idx < resolved.skills.length - 1 && <span style={{ color: 'var(--pf-accent)' }}>/</span>}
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
                      <span style={{ color: 'var(--pf-text)' }}>{sk.name}</span>
                      <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--pf-surface)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: 'var(--pf-accent)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {resolved.skills.map((sk, idx) => (
                <div
                  key={sk.id || idx}
                  className="p-4 space-y-2"
                  style={{
                    backgroundColor: 'var(--pf-surface)',
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius-sm)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate" style={{ color: 'var(--pf-text)' }}>
                      {sk.name}
                    </span>
                    <Check size={14} className="shrink-0" style={{ color: 'var(--pf-accent)' }} />
                  </div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((dot) => (
                      <span
                        key={dot}
                        className="h-1.5 flex-1 rounded-full"
                        style={{
                          backgroundColor:
                            dot <= (Number(sk.level) || 3) ? 'var(--pf-accent)' : 'var(--pf-border)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (section.type === 'experience') {
    if (resolved.experiences.length === 0 && !editMode) return null;
    return (
      <section id={`pf-sec-${section.id}`} data-section-id={section.id} style={sectionWrapperStyle}>
        <div className={`${containerClass} space-y-8`}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          <div
            className={variant === 'uiux-sunny' || variant === 'agency-yellow' ? 'space-y-4' : 'border-y'}
            style={{ borderColor: 'var(--pf-border)' }}
          >
            {resolved.experiences.map((exp, idx) => (
              <article
                key={exp.id || idx}
                className={
                  variant === 'uiux-sunny' || variant === 'agency-yellow'
                    ? 'p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8'
                    : 'py-5 flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-8'
                }
                style={
                  variant === 'uiux-sunny' || variant === 'agency-yellow'
                    ? {
                        backgroundColor: 'var(--pf-surface)',
                        border: '1px solid var(--pf-border)',
                        borderRadius: 'var(--pf-radius)',
                      }
                    : { borderTop: idx > 0 ? '1px solid var(--pf-border)' : undefined }
                }
              >
                <div className="sm:w-44 shrink-0 text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                  {exp.period}
                </div>
                <div className="space-y-1.5 flex-1">
                  <h3
                    className="text-base sm:text-lg font-bold leading-snug"
                    style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                  >
                    {exp.role}
                    {exp.company ? (
                      <span className="font-normal" style={{ color: 'var(--pf-muted)' }}>
                        {' '}· {exp.company}
                      </span>
                    ) : null}
                  </h3>
                  {exp.description && (
                    <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--pf-muted)' }}>
                      {exp.description}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (section.type === 'education') {
    if (resolved.education.length === 0 && !editMode) return null;
    return (
      <section id={`pf-sec-${section.id}`} data-section-id={section.id} style={sectionWrapperStyle}>
        <div className={`${containerClass} space-y-8`}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {resolved.education.map((edu, idx) => (
              <article
                key={edu.id || idx}
                className={variant === 'dev-minimal' ? 'border-t pt-4 space-y-1' : 'p-5 space-y-1.5'}
                style={
                  variant === 'dev-minimal'
                    ? { borderColor: 'var(--pf-border)' }
                    : {
                        backgroundColor: 'var(--pf-surface)',
                        border: '1px solid var(--pf-border)',
                        borderRadius: 'var(--pf-radius)',
                      }
                }
              >
                {edu.year && (
                  <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-accent)' }}>
                    {edu.year}
                  </div>
                )}
                <h3
                  className="text-base font-bold leading-snug"
                  style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}
                >
                  {edu.degree}
                </h3>
                {edu.school && <p className="text-sm" style={{ color: 'var(--pf-muted)' }}>{edu.school}</p>}
                {edu.details && <p className="text-xs leading-relaxed pt-1" style={{ color: 'var(--pf-muted)' }}>{edu.details}</p>}
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (section.type === 'team') {
    if (resolved.experts.length === 0 && !editMode) return null;
    return (
      <section id={`pf-sec-${section.id}`} data-section-id={section.id} style={sectionWrapperStyle}>
        <div className={`${containerClass} space-y-8`}>
          <SectionHeading
            variant={variant}
            title={section.title}
            subtitle={section.subtitle}
            editMode={editMode}
            onEdit={onEdit}
            sectionLabel={section.title}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {resolved.experts.map((exp, idx) => (
              <article
                key={exp.id || idx}
                className={variant === 'dev-minimal' ? 'border-t pt-4 space-y-2' : 'p-5 space-y-3'}
                style={
                  variant === 'dev-minimal'
                    ? { borderColor: 'var(--pf-border)' }
                    : {
                        backgroundColor: 'var(--pf-surface)',
                        border: '1px solid var(--pf-border)',
                        borderRadius: 'var(--pf-radius)',
                      }
                }
              >
                <div className="flex items-center gap-3">
                  {exp.img ? (
                    <img
                      src={exp.img}
                      alt={exp.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--pf-accent) 16%, transparent)',
                        color: 'var(--pf-accent)',
                      }}
                    >
                      {(exp.name || 'E').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold truncate" style={{ fontFamily: 'var(--pf-font-display)', color: 'var(--pf-text)' }}>
                      {exp.name}
                    </h3>
                    {exp.role && <p className="text-xs truncate" style={{ color: 'var(--pf-accent)' }}>{exp.role}</p>}
                  </div>
                </div>
                {exp.bio && <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>{exp.bio}</p>}
              </article>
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
    const activeItems =
      variant === 'agency-yellow' && total > 2
        ? [resolved.testimonials[safeTstIdx], resolved.testimonials[(safeTstIdx + 1) % total]]
        : resolved.testimonials;

    return (
      <section id={`pf-sec-${section.id}`} data-section-id={section.id} style={sectionWrapperStyle}>
        <div className={`${containerClass} space-y-8`}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <SectionHeading
              variant={variant}
              title={section.title}
              subtitle={section.subtitle}
              editMode={editMode}
              onEdit={onEdit}
              sectionLabel={section.title}
            />
            {variant === 'agency-yellow' && total > 2 && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-label="Témoignage précédent"
                  onClick={() => setTestimonialIdx((i) => (i - 1 + total) % total)}
                  className="w-9 h-9 flex items-center justify-center cursor-pointer"
                  style={{
                    border: '1px solid var(--pf-border)',
                    borderRadius: 'var(--pf-radius-sm)',
                    color: 'var(--pf-text)',
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Témoignage suivant"
                  onClick={() => setTestimonialIdx((i) => (i + 1) % total)}
                  className="w-9 h-9 flex items-center justify-center cursor-pointer"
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
            {activeItems.map((tst, idx) => (
              <blockquote
                key={tst.id || idx}
                className={variant === 'dev-minimal' ? 'border-l-2 pl-5 py-1 space-y-3' : 'p-6 space-y-4'}
                style={
                  variant === 'dev-minimal'
                    ? { borderColor: 'var(--pf-accent)' }
                    : {
                        backgroundColor: variant === 'agency-yellow' ? 'var(--pf-bg)' : 'var(--pf-surface)',
                        border: '1px solid var(--pf-border)',
                        borderRadius: 'var(--pf-radius)',
                      }
                }
              >
                <p className="text-sm sm:text-base leading-relaxed italic" style={{ color: 'var(--pf-text)' }}>
                  « {tst.quote} »
                </p>
                <footer className="text-xs" style={{ color: 'var(--pf-muted)' }}>
                  <span className="font-semibold" style={{ color: 'var(--pf-text)' }}>{tst.author}</span>
                  {(tst.role || tst.company) ? ` — ${[tst.role, tst.company].filter(Boolean).join(', ')}` : ''}
                </footer>
              </blockquote>
            ))}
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
      {orderedSections.map((section) =>
        isCoreSectionType(section.type) ? (
          <CoreSectionBlock
            key={section.id}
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
        ) : (
          <AnimatedPortfolioSection
            key={section.id}
            section={section}
            data={data}
            editMode={editMode}
            onSelectSection={onSelectSection}
            containerClassName={containerClass}
          />
        )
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

  const socialItems = [
    contact.linkedinUrl ? { label: 'LinkedIn', href: contact.linkedinUrl } : null,
    contact.githubUrl ? { label: 'GitHub', href: contact.githubUrl } : null,
    contact.behanceUrl ? { label: 'Behance', href: contact.behanceUrl } : null,
    contact.websiteUrl ? { label: 'Site web', href: contact.websiteUrl } : null,
  ].filter((x): x is { label: string; href: string } => Boolean(x));

  return (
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
            <h2
              className={variant === 'dev-minimal' ? 'text-2xl sm:text-3xl font-bold tracking-tight' : 'text-3xl sm:text-4xl font-bold tracking-tight leading-tight'}
              style={{
                fontFamily: 'var(--pf-font-display)',
                color: 'var(--pf-text)',
                textWrap: 'balance',
              }}
            >
              {hero.quoteText || 'Travaillons ensemble.'}
            </h2>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm" style={{ color: 'var(--pf-muted)' }}>
              {contact.email && (
                <a
                  href={`mailto:${contact.email}`}
                  onClick={() => runtime.onTrackEvent?.('email_click', contact.email)}
                  className="inline-flex items-center gap-2 hover:opacity-100 opacity-90 transition-opacity"
                  style={{ color: 'var(--pf-text)' }}
                >
                  <Mail size={15} style={{ color: 'var(--pf-accent)' }} />
                  <span>{contact.email}</span>
                </a>
              )}
              {contact.phone && (
                <a
                  href={`tel:${contact.phone}`}
                  onClick={() => runtime.onTrackEvent?.('phone_click', contact.phone)}
                  className="inline-flex items-center gap-2 hover:opacity-100 opacity-90 transition-opacity"
                  style={{ color: 'var(--pf-text)' }}
                >
                  <Phone size={15} style={{ color: 'var(--pf-accent)' }} />
                  <span>{contact.phone}</span>
                </a>
              )}
              {contact.location && (
                <span className="inline-flex items-center gap-2">
                  <MapPin size={15} style={{ color: 'var(--pf-accent)' }} />
                  <span>{contact.location}</span>
                </span>
              )}
            </div>

            {runtime.showContact !== false && (
              <div className="pt-2">
                <OnlineCvContactForm
                  slug={runtime.publicSlug}
                  source={runtime.trafficSource}
                  previewMode={Boolean(runtime.editMode) || !runtime.publicSlug}
                  roundedPill={variant === 'uiux-sunny'}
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
          <span>© {new Date().getFullYear()} {hero.fullName}</span>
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
      className="no-print w-full max-w-[210mm] mx-auto mt-6 mb-2 bg-white rounded-xl border border-[#DCE7F0] p-5 sm:p-7 space-y-5 shadow-md shadow-[#0B1F33]/5"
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
              {proj.imageUrl && (
                <div className="aspect-[16/10] bg-[#E7EFF8] overflow-hidden">
                  <img
                    src={proj.imageUrl}
                    alt={proj.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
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
