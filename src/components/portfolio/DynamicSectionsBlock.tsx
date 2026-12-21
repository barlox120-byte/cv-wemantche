import React, { useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Pencil } from 'lucide-react';
import {
  PortfolioAwardItem,
  PortfolioCustomData,
  PortfolioData,
  PortfolioFaqItem,
  PortfolioPricingItem,
  PortfolioSection,
} from '../../types/wemantche';
import { safeExternalUrl } from '../../utils/portfolioHelpers';

interface DynamicSectionsBlockProps {
  sections: PortfolioSection[];
  data: PortfolioData;
  editMode?: boolean;
  onSelectSection?: (sectionId: string) => void;
  containerClassName?: string;
}

function SectionEditButton({
  sectionId,
  label,
  editMode,
  onSelectSection,
}: {
  sectionId: string;
  label: string;
  editMode?: boolean;
  onSelectSection?: (id: string) => void;
}) {
  if (!editMode || !onSelectSection) return null;
  return (
    <button
      type="button"
      onClick={() => onSelectSection(sectionId)}
      className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
      style={{
        backgroundColor: 'var(--pf-accent)',
        color: 'var(--pf-accent-fg)',
      }}
      aria-label={`Modifier la section ${label}`}
    >
      <Pencil size={12} />
      <span>Modifier</span>
    </button>
  );
}

function FaqAccordion({ items }: { items: PortfolioFaqItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  if (items.length === 0) return null;
  return (
    <div
      className="divide-y"
      style={{ borderColor: 'var(--pf-border)' }}
    >
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.id || idx} className="py-1" style={{ borderColor: 'var(--pf-border)' }}>
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
            >
              <span
                className="text-base font-semibold leading-snug group-hover:opacity-80 transition-opacity"
                style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
              >
                {item.question}
              </span>
              <ChevronDown
                size={18}
                className={`shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                style={{ color: 'var(--pf-muted)' }}
              />
            </button>
            {isOpen && (
              <p
                className="pb-5 text-sm leading-relaxed max-w-3xl"
                style={{ color: 'var(--pf-muted)' }}
              >
                {item.answer}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function DynamicSectionsBlock({
  sections,
  data,
  editMode,
  onSelectSection,
  containerClassName = 'max-w-6xl mx-auto px-5 sm:px-8',
}: DynamicSectionsBlockProps) {
  const visible = sections.filter((s) => s.enabled);
  if (visible.length === 0) return null;

  return (
    <div className="w-full">
      {visible.map((section) => {
        const items = Array.isArray(section.data.items)
          ? (section.data.items as Array<Record<string, unknown>>)
          : [];

        return (
          <section
            key={section.id}
            id={`pf-sec-${section.id}`}
            data-section-id={section.id}
            style={{
              paddingBlock: 'var(--pf-section-py)',
              borderTop: '1px solid var(--pf-border)',
            }}
          >
            <div className={`${containerClassName} space-y-8`}>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <h2
                    className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight"
                    style={{
                      color: 'var(--pf-text)',
                      fontFamily: 'var(--pf-font-display)',
                      textWrap: 'balance',
                    }}
                  >
                    {section.title}
                  </h2>
                  {section.subtitle && (
                    <p
                      className="text-sm sm:text-[15px] leading-relaxed"
                      style={{ color: 'var(--pf-muted)' }}
                    >
                      {section.subtitle}
                    </p>
                  )}
                </div>
                <SectionEditButton
                  sectionId={section.id}
                  label={section.title}
                  editMode={editMode}
                  onSelectSection={onSelectSection}
                />
              </div>

              {section.type === 'education' && (
                <div
                  className="divide-y"
                  style={{ borderColor: 'var(--pf-border)' }}
                >
                  {items.map((ed, idx) => (
                    <div
                      key={String(ed.id || idx)}
                      className="py-5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 items-baseline"
                      style={{ borderColor: 'var(--pf-border)' }}
                    >
                      <div
                        className="md:col-span-3 text-xs font-mono tabular-nums"
                        style={{ color: 'var(--pf-muted)' }}
                      >
                        {String(ed.year || '')}
                      </div>
                      <div className="md:col-span-9 space-y-1">
                        <div
                          className="text-base font-semibold"
                          style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                        >
                          {String(ed.degree || 'Formation')}
                        </div>
                        <div className="text-sm" style={{ color: 'var(--pf-muted)' }}>
                          {String(ed.school || '')}
                        </div>
                        {ed.details ? (
                          <p className="text-sm leading-relaxed pt-1" style={{ color: 'var(--pf-muted)' }}>
                            {String(ed.details)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {section.type === 'faq' && (
                <FaqAccordion items={items as unknown as PortfolioFaqItem[]} />
              )}

              {section.type === 'awards' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {(items as unknown as PortfolioAwardItem[]).map((awd, idx) => (
                    <article
                      key={awd.id || idx}
                      className="p-6 flex flex-col gap-2"
                      style={{
                        backgroundColor: 'var(--pf-surface)',
                        border: '1px solid var(--pf-border)',
                        borderRadius: 'var(--pf-radius)',
                      }}
                    >
                      <div
                        className="text-xs font-mono tabular-nums"
                        style={{ color: 'var(--pf-muted)' }}
                      >
                        {awd.year}
                        {awd.issuer ? ` · ${awd.issuer}` : ''}
                      </div>
                      <h3
                        className="text-base font-semibold leading-snug"
                        style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                      >
                        {awd.title}
                      </h3>
                      {awd.description && (
                        <p className="text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                          {awd.description}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}

              {section.type === 'pricing' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                  {(items as unknown as PortfolioPricingItem[]).map((plan, idx) => (
                    <article
                      key={plan.id || idx}
                      className="p-6 sm:p-7 flex flex-col gap-5"
                      style={{
                        backgroundColor: 'var(--pf-surface)',
                        border: plan.highlighted
                          ? '1px solid var(--pf-accent)'
                          : '1px solid var(--pf-border)',
                        borderRadius: 'var(--pf-radius)',
                      }}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3
                            className="text-lg font-bold"
                            style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                          >
                            {plan.name}
                          </h3>
                          {plan.highlighted && (
                            <span
                              className="text-xs font-semibold"
                              style={{ color: 'var(--pf-accent)' }}
                            >
                              Recommandé
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span
                            className="text-2xl font-bold font-mono tabular-nums"
                            style={{ color: 'var(--pf-text)' }}
                          >
                            {plan.price}
                          </span>
                          {plan.period && (
                            <span className="text-xs" style={{ color: 'var(--pf-muted)' }}>
                              / {plan.period}
                            </span>
                          )}
                        </div>
                        <p className="text-sm leading-relaxed pt-1" style={{ color: 'var(--pf-muted)' }}>
                          {plan.description}
                        </p>
                      </div>

                      {Array.isArray(plan.features) && plan.features.length > 0 && (
                        <ul className="space-y-2.5 text-sm flex-1" style={{ color: 'var(--pf-text)' }}>
                          {plan.features.map((feat, fi) => (
                            <li key={fi} className="flex items-start gap-2.5">
                              <Check
                                size={15}
                                className="shrink-0 mt-0.5"
                                style={{ color: 'var(--pf-accent)' }}
                              />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {plan.ctaLabel && (
                        <a
                          href="#pf-contact"
                          className="h-10 px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 whitespace-nowrap"
                          style={{
                            borderRadius: 'var(--pf-radius-sm)',
                            backgroundColor: plan.highlighted ? 'var(--pf-accent)' : 'transparent',
                            color: plan.highlighted ? 'var(--pf-accent-fg)' : 'var(--pf-text)',
                            border: plan.highlighted ? 'none' : '1px solid var(--pf-border)',
                          }}
                        >
                          <span>{plan.ctaLabel}</span>
                          <ArrowUpRight size={14} />
                        </a>
                      )}
                    </article>
                  ))}
                </div>
              )}

              {(section.type === 'custom' ||
                section.type === 'about' ||
                section.type === 'stats' ||
                section.type === 'services' ||
                section.type === 'projects' ||
                section.type === 'experience' ||
                section.type === 'skills' ||
                section.type === 'team' ||
                section.type === 'testimonials') && (() => {
                const custom = section.data as PortfolioCustomData;
                const ctaUrl = safeExternalUrl(custom.ctaUrl);
                const imgObj = custom.imageId
                  ? data.galleryImages.find((g) => g.id === custom.imageId)
                  : null;
                return (
                  <div className="space-y-6">
                    {imgObj && (
                      <div
                        className="overflow-hidden max-w-3xl aspect-[16/9]"
                        style={{
                          borderRadius: 'var(--pf-radius)',
                          border: '1px solid var(--pf-border)',
                        }}
                      >
                        <img
                          src={imgObj.url}
                          alt={imgObj.label || section.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    {custom.body && (
                      <p
                        className="text-[15px] leading-relaxed max-w-3xl whitespace-pre-line"
                        style={{ color: 'var(--pf-muted)' }}
                      >
                        {custom.body}
                      </p>
                    )}
                    {Array.isArray(custom.bullets) && custom.bullets.length > 0 && (
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl">
                        {custom.bullets.map((b, bi) => (
                          <li
                            key={bi}
                            className="flex items-start gap-2.5 text-sm"
                            style={{ color: 'var(--pf-text)' }}
                          >
                            <Check
                              size={15}
                              className="shrink-0 mt-0.5"
                              style={{ color: 'var(--pf-accent)' }}
                            />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {Array.isArray(custom.items) && custom.items.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {custom.items.map((item, ii) => {
                          const raw = item as Record<string, unknown>;
                          const title = String(raw.title || raw.name || raw.role || raw.author || raw.value || `Élément ${ii + 1}`);
                          const subtitle = String(raw.subtitle || raw.company || raw.issuer || raw.category || raw.period || raw.label || '');
                          const desc = String(raw.description || raw.bio || raw.quote || raw.answer || '');
                          return (
                            <article
                              key={String(raw.id || ii)}
                              className="p-5 space-y-2"
                              style={{
                                backgroundColor: 'var(--pf-surface)',
                                border: '1px solid var(--pf-border)',
                                borderRadius: 'var(--pf-radius)',
                              }}
                            >
                              {subtitle && (
                                <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--pf-muted)' }}>
                                  {subtitle}
                                </div>
                              )}
                              <h3
                                className="text-base font-semibold leading-snug"
                                style={{ color: 'var(--pf-text)', fontFamily: 'var(--pf-font-display)' }}
                              >
                                {title}
                              </h3>
                              {desc && (
                                <p className="text-sm leading-relaxed" style={{ color: 'var(--pf-muted)' }}>
                                  {desc}
                                </p>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                    {custom.ctaLabel && ctaUrl && (
                      <a
                        href={ctaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-10 px-5 text-xs font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: 'var(--pf-accent)',
                          color: 'var(--pf-accent-fg)',
                          borderRadius: 'var(--pf-radius-sm)',
                        }}
                      >
                        <span>{custom.ctaLabel}</span>
                        <ArrowUpRight size={14} />
                      </a>
                    )}
                  </div>
                );
              })()}
            </div>
          </section>
        );
      })}
    </div>
  );
}
