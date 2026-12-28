import {
  CVDocument,
  PortfolioAwardItem,
  PortfolioData,
  PortfolioFaqItem,
  PortfolioPricingItem,
  PortfolioSection,
} from '../types/wemantche';
import {
  GUTENBERG_PATTERN_CATALOG,
  GutenbergPatternCatalogItem,
  GutenbergPatternId,
} from '../data/gutenbergThemeJson';
import { getOrderedRenderableSections } from './portfolioUnified';

export interface GutenbergBlockLock {
  move: boolean;
  remove: boolean;
}

export interface GutenbergBlockNode {
  clientId: string;
  name:
    | 'core/group'
    | 'core/columns'
    | 'core/column'
    | 'core/heading'
    | 'core/paragraph'
    | 'core/quote'
    | 'core/list'
    | 'core/list-item'
    | 'core/image'
    | 'core/gallery'
    | 'core/buttons'
    | 'core/button';
  attributes: Record<string, unknown> & {
    lock?: GutenbergBlockLock;
    templateLock?: 'contentOnly' | 'all' | 'insert';
  };
  content?: string;
  url?: string;
  alt?: string;
  level?: 1 | 2 | 3 | 4;
  innerBlocks?: GutenbergBlockNode[];
}

export interface GutenbergPortfolioPattern extends GutenbergPatternCatalogItem {
  root: GutenbergBlockNode;
}

export function escapeGutenbergHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeGutenbergUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return trimmed;
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return '#';
}

function serializeBlockAttributes(attrs: Record<string, unknown>): string {
  const entries = Object.entries(attrs).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return '';
  const cleanObj = Object.fromEntries(entries);
  const json = JSON.stringify(cleanObj)
    .replace(/--/g, '\\u002d\\u002d')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
  return ` ${json}`;
}

function findGallerySlotUrl(data: PortfolioData, slot: 'hero' | 'about'): string {
  const found = (data.galleryImages || []).find((img) => img.slot === slot && img.url);
  return found?.url || '';
}

function findProjectImageUrl(projectId: string, data: PortfolioData): string {
  const meta = data.projectMeta?.[projectId];
  if (meta?.imageUrl) return meta.imageUrl;
  if (meta?.imageId) {
    const found = (data.galleryImages || []).find((img) => img.id === meta.imageId);
    if (found?.url) return found.url;
  }
  return '';
}

const LOCKED_CONTENT_ONLY = {
  lock: { move: true, remove: true } as const,
  templateLock: 'contentOnly' as const,
};

function makeLockedSectionGroup(
  id: string,
  anchor: string,
  bgSlug: string,
  innerBlocks: GutenbergBlockNode[],
  extraAttrs: Record<string, unknown> = {}
): GutenbergBlockNode {
  return {
    clientId: `gb-${id}`,
    name: 'core/group',
    attributes: {
      anchor,
      className: 'wemantche-locked-section',
      backgroundColor: bgSlug,
      layout: { type: 'constrained', wideSize: '1160px' },
      ...LOCKED_CONTENT_ONLY,
      ...extraAttrs,
    },
    innerBlocks,
  };
}

function headingNode(
  id: string,
  content: string,
  level: 1 | 2 | 3 | 4 = 2,
  fontSize?: string
): GutenbergBlockNode {
  return {
    clientId: `gb-h-${id}`,
    name: 'core/heading',
    level,
    attributes: fontSize ? { fontSize } : {},
    content,
  };
}

function paragraphNode(
  id: string,
  content: string,
  attrs: Record<string, unknown> = {}
): GutenbergBlockNode {
  return {
    clientId: `gb-p-${id}`,
    name: 'core/paragraph',
    attributes: attrs,
    content,
  };
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((item) => String(item ?? '').trim()).filter(Boolean)
    : [];
}

function toObjectArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    : [];
}

/**
 * Construit les 6 motifs Gutenberg verrouillés de base (templateLock: "contentOnly").
 */
export function buildLockedPortfolioPatterns(
  cv: CVDocument,
  data: PortfolioData
): GutenbergPortfolioPattern[] {
  const fullName = cv.personal.fullName || cv.docTitle || 'Votre Nom';
  const roleTitle = cv.personal.title || 'Votre titre professionnel';
  const heroImageUrl = findGallerySlotUrl(data, 'hero') || cv.personal.photoDataUrl || '';
  const aboutImageUrl = findGallerySlotUrl(data, 'about') || heroImageUrl;

  const heroRoot = makeLockedSectionGroup('pat-hero-root', 'en-tete', 'surface', [
    {
      clientId: 'pat-hero-cols',
      name: 'core/columns',
      attributes: { verticalAlignment: 'center' },
      innerBlocks: [
        {
          clientId: 'pat-hero-col-text',
          name: 'core/column',
          attributes: { width: '62%' },
          innerBlocks: [
            paragraphNode('hero-badge', data.availabilityText || data.badgeLabel || 'Disponible', {
              fontSize: 'sm',
              textColor: 'accent',
            }),
            headingNode('hero-title', data.headline || `${fullName} — ${roleTitle}`, 1, '2xl'),
            paragraphNode('hero-sub', data.subheadline || cv.personal.summary || '', {
              fontSize: 'lg',
              textColor: 'muted',
            }),
            {
              clientId: 'pat-hero-btns',
              name: 'core/buttons',
              attributes: {},
              innerBlocks: [
                {
                  clientId: 'pat-hero-cta-1',
                  name: 'core/button',
                  attributes: {},
                  content: data.ctaPrimaryLabel || 'Voir mes projets',
                  url: '#projets',
                },
                {
                  clientId: 'pat-hero-cta-2',
                  name: 'core/button',
                  attributes: { className: 'is-style-outline' },
                  content: data.ctaSecondaryLabel || 'Me contacter',
                  url: '#contact',
                },
              ],
            },
          ],
        },
        {
          clientId: 'pat-hero-col-media',
          name: 'core/column',
          attributes: { width: '38%' },
          innerBlocks: [
            {
              clientId: 'pat-hero-image',
              name: 'core/image',
              attributes: { sizeSlug: 'large' },
              url: heroImageUrl,
              alt: `Portrait de ${fullName}`,
            },
          ],
        },
      ],
    },
  ]);

  const aboutRoot = makeLockedSectionGroup('pat-about-root', 'a-propos', 'canvas', [
    {
      clientId: 'pat-about-cols',
      name: 'core/columns',
      attributes: { verticalAlignment: 'center' },
      innerBlocks: [
        {
          clientId: 'pat-about-col-img',
          name: 'core/column',
          attributes: { width: '42%' },
          innerBlocks: [
            {
              clientId: 'pat-about-image',
              name: 'core/image',
              attributes: { sizeSlug: 'large' },
              url: aboutImageUrl,
              alt: `Présentation de ${fullName}`,
            },
          ],
        },
        {
          clientId: 'pat-about-col-text',
          name: 'core/column',
          attributes: { width: '58%' },
          innerBlocks: [
            headingNode('about-title', 'À propos', 2, 'xl'),
            paragraphNode('about-summary', cv.personal.summary || ''),
            {
              clientId: 'pat-about-quote',
              name: 'core/quote',
              attributes: {},
              content: data.quoteText || '',
            },
          ],
        },
      ],
    },
  ]);

  const skillsRoot = makeLockedSectionGroup('pat-skills-root', 'competences', 'surface', [
    headingNode('skills-title', 'Compétences', 2, 'xl'),
    {
      clientId: 'pat-skills-list',
      name: 'core/list',
      attributes: { className: 'wemantche-skill-list' },
      innerBlocks: (cv.skills || []).map((skill) => ({
        clientId: `pat-skill-${skill.id}`,
        name: 'core/list-item',
        attributes: {},
        content: skill.name,
      })),
    },
  ]);

  const experiencesRoot = makeLockedSectionGroup('pat-exp-root', 'experiences', 'canvas', [
    headingNode('exp-title', 'Expériences', 2, 'xl'),
    ...(cv.experiences || []).map((exp): GutenbergBlockNode => ({
      clientId: `pat-exp-${exp.id}`,
      name: 'core/group',
      attributes: { className: 'wemantche-timeline-item', layout: { type: 'default' } },
      innerBlocks: [
        {
          clientId: `pat-exp-cols-${exp.id}`,
          name: 'core/columns',
          attributes: {},
          innerBlocks: [
            {
              clientId: `pat-exp-period-col-${exp.id}`,
              name: 'core/column',
              attributes: { width: '28%' },
              innerBlocks: [
                paragraphNode(`exp-period-${exp.id}`, exp.period || '', {
                  fontSize: 'sm',
                  textColor: 'muted',
                }),
              ],
            },
            {
              clientId: `pat-exp-body-col-${exp.id}`,
              name: 'core/column',
              attributes: { width: '72%' },
              innerBlocks: [
                headingNode(
                  `exp-h-${exp.id}`,
                  [exp.role, exp.company].filter(Boolean).join(' · '),
                  3,
                  'lg'
                ),
                paragraphNode(`exp-d-${exp.id}`, exp.description || ''),
              ],
            },
          ],
        },
      ],
    })),
  ]);

  const projectsRoot = makeLockedSectionGroup('pat-projects-root', 'projets', 'surface', [
    headingNode('proj-title', 'Projets sélectionnés', 2, 'xl'),
    {
      clientId: 'pat-projects-cols',
      name: 'core/columns',
      attributes: {},
      innerBlocks: (cv.projects || []).slice(0, 6).map((project): GutenbergBlockNode => {
        const meta = data.projectMeta?.[project.id];
        const title = meta?.title || project.title || 'Projet';
        const category = meta?.category || project.role || 'Réalisation';
        const description = meta?.description || project.description || '';
        const imageUrl = findProjectImageUrl(project.id, data);
        return {
          clientId: `pat-proj-${project.id}`,
          name: 'core/column',
          attributes: { className: 'wemantche-project-card' },
          innerBlocks: [
            {
              clientId: `pat-proj-img-${project.id}`,
              name: 'core/image',
              attributes: { sizeSlug: 'large' },
              url: imageUrl,
              alt: `Aperçu de ${title}`,
            },
            paragraphNode(`proj-cat-${project.id}`, category, {
              fontSize: 'xs',
              textColor: 'accent',
            }),
            headingNode(`proj-h-${project.id}`, title, 3, 'lg'),
            paragraphNode(`proj-d-${project.id}`, description, {
              fontSize: 'sm',
              textColor: 'muted',
            }),
          ],
        };
      }),
    },
  ]);

  const contactLine = [
    cv.personal.email ? `E-mail : ${cv.personal.email}` : '',
    cv.personal.phone ? `Tél. : ${cv.personal.phone}` : '',
    cv.personal.location ? `Ville : ${cv.personal.location}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const contactRoot = makeLockedSectionGroup(
    'pat-contact-root',
    'contact',
    'ink',
    [
      headingNode('contact-title', 'Discutons de votre projet', 2, 'xl'),
      paragraphNode(
        'contact-line',
        contactLine || 'Ajoutez vos coordonnées dans ce bloc.',
        { fontSize: 'base' }
      ),
      {
        clientId: 'pat-contact-btns',
        name: 'core/buttons',
        attributes: {},
        innerBlocks: [
          {
            clientId: 'pat-contact-btn',
            name: 'core/button',
            attributes: {},
            content: 'Envoyer un e-mail',
            url: cv.personal.email ? `mailto:${cv.personal.email}` : '#contact',
          },
        ],
      },
    ],
    { textColor: 'surface' }
  );

  const roots: Record<GutenbergPatternId, GutenbergBlockNode> = {
    hero: heroRoot,
    about: aboutRoot,
    skills: skillsRoot,
    experiences: experiencesRoot,
    projects: projectsRoot,
    contact: contactRoot,
  };

  return GUTENBERG_PATTERN_CATALOG.map((item) => ({
    ...item,
    root: roots[item.id],
  }));
}

/**
 * Construit un bloc Gutenberg verrouillé (contentOnly) pour n'importe lequel
 * des 23 types de sections dynamiques du portfolio.
 */
export function buildGutenbergNodeForSection(
  section: PortfolioSection,
  cv: CVDocument,
  data: PortfolioData
): GutenbergBlockNode {
  const sData = section.data || {};
  const inner: GutenbergBlockNode[] = [
    headingNode(`sec-${section.id}`, section.title || section.type, 2, 'xl'),
  ];
  if (section.subtitle) {
    inner.push(
      paragraphNode(`sec-sub-${section.id}`, section.subtitle, {
        fontSize: 'base',
        textColor: 'muted',
      })
    );
  }

  switch (section.type) {
    case 'about':
      inner.push(
        paragraphNode(
          `about-${section.id}`,
          String(sData.body || cv.personal.summary || '')
        )
      );
      if (data.quoteText) {
        inner.push({
          clientId: `gb-q-${section.id}`,
          name: 'core/quote',
          attributes: {},
          content: data.quoteText,
        });
      }
      break;
    case 'stats':
    case 'metrics': {
      const items = (data.stats || []).length > 0 ? data.stats : toObjectArray(sData.items);
      inner.push({
        clientId: `gb-stats-${section.id}`,
        name: 'core/columns',
        attributes: {},
        innerBlocks: items.slice(0, 4).map((raw, i) => {
          const item = raw as unknown as Record<string, unknown>;
          return {
            clientId: `gb-stat-${section.id}-${i}`,
            name: 'core/column',
            attributes: {},
            innerBlocks: [
              headingNode(
                `st-v-${section.id}-${i}`,
                String(item.value || '0'),
                3,
                'xl'
              ),
              paragraphNode(
                `st-l-${section.id}-${i}`,
                String(item.label || ''),
                { fontSize: 'sm', textColor: 'muted' }
              ),
            ],
          };
        }),
      });
      break;
    }
    case 'services': {
      const items = data.services || [];
      inner.push({
        clientId: `gb-srv-${section.id}`,
        name: 'core/columns',
        attributes: {},
        innerBlocks: items.slice(0, 4).map((srv) => ({
          clientId: `gb-srv-c-${srv.id}`,
          name: 'core/column',
          attributes: {},
          innerBlocks: [
            headingNode(`srv-h-${srv.id}`, srv.title, 3, 'lg'),
            paragraphNode(`srv-p-${srv.id}`, srv.description, {
              fontSize: 'sm',
              textColor: 'muted',
            }),
          ],
        })),
      });
      break;
    }
    case 'projects': {
      const projects = (cv.projects || []).slice(0, 6);
      inner.push({
        clientId: `gb-proj-${section.id}`,
        name: 'core/columns',
        attributes: {},
        innerBlocks: projects.map((project) => {
          const meta = data.projectMeta?.[project.id];
          const title = meta?.title || project.title;
          const desc = meta?.description || project.description;
          const cat = meta?.category || project.role || 'Projet';
          return {
            clientId: `gb-pj-${project.id}`,
            name: 'core/column',
            attributes: { className: 'wemantche-project-card' },
            innerBlocks: [
              {
                clientId: `gb-pj-img-${project.id}`,
                name: 'core/image',
                attributes: { sizeSlug: 'large' },
                url: findProjectImageUrl(project.id, data),
                alt: title,
              },
              paragraphNode(`pj-cat-${project.id}`, cat, { fontSize: 'xs', textColor: 'accent' }),
              headingNode(`pj-h-${project.id}`, title, 3, 'lg'),
              paragraphNode(`pj-p-${project.id}`, desc, { fontSize: 'sm', textColor: 'muted' }),
            ],
          };
        }),
      });
      break;
    }
    case 'experience': {
      for (const exp of cv.experiences || []) {
        inner.push(
          headingNode(
            `exp-h-${section.id}-${exp.id}`,
            `${exp.role}${exp.company ? ` · ${exp.company}` : ''}`,
            3,
            'lg'
          )
        );
        if (exp.period) {
          inner.push(
            paragraphNode(`exp-per-${exp.id}`, exp.period, {
              fontSize: 'sm',
              textColor: 'muted',
            })
          );
        }
        if (exp.description) {
          inner.push(paragraphNode(`exp-d-${exp.id}`, exp.description));
        }
      }
      break;
    }
    case 'skills': {
      inner.push({
        clientId: `gb-sk-${section.id}`,
        name: 'core/list',
        attributes: { className: 'wemantche-skill-list' },
        innerBlocks: (cv.skills || []).map((sk) => ({
          clientId: `gb-ski-${sk.id}`,
          name: 'core/list-item',
          attributes: {},
          content: sk.name,
        })),
      });
      break;
    }
    case 'education': {
      for (const edu of cv.education || []) {
        inner.push(
          headingNode(
            `edu-h-${edu.id}`,
            `${edu.degree}${edu.school ? ` · ${edu.school}` : ''}`,
            3,
            'lg'
          )
        );
        inner.push(
          paragraphNode(`edu-y-${edu.id}`, [edu.year, edu.details].filter(Boolean).join(' — '), {
            fontSize: 'sm',
            textColor: 'muted',
          })
        );
      }
      break;
    }
    case 'testimonials': {
      for (const t of data.testimonials || []) {
        inner.push({
          clientId: `gb-test-${t.id}`,
          name: 'core/quote',
          attributes: {},
          content: `${t.quote} — ${t.author}${t.role ? `, ${t.role}` : ''}`,
        });
      }
      break;
    }
    case 'team': {
      for (const exp of data.experts || []) {
        inner.push(headingNode(`tm-h-${exp.id}`, `${exp.name} · ${exp.role}`, 3, 'lg'));
        if (exp.bio) inner.push(paragraphNode(`tm-b-${exp.id}`, exp.bio));
      }
      break;
    }
    case 'faq': {
      const items = (Array.isArray(sData.items) ? sData.items : []) as PortfolioFaqItem[];
      for (const item of items) {
        if (!item?.question) continue;
        inner.push(headingNode(`faq-q-${item.id}`, item.question, 3, 'lg'));
        inner.push(paragraphNode(`faq-a-${item.id}`, item.answer || ''));
      }
      break;
    }
    case 'awards': {
      const items = (Array.isArray(sData.items) ? sData.items : []) as PortfolioAwardItem[];
      for (const item of items) {
        if (!item?.title) continue;
        inner.push(
          headingNode(
            `aw-h-${item.id}`,
            `${item.title}${item.year ? ` (${item.year})` : ''}`,
            3,
            'lg'
          )
        );
        inner.push(
          paragraphNode(
            `aw-p-${item.id}`,
            [item.issuer, item.description].filter(Boolean).join(' — '),
            { fontSize: 'sm', textColor: 'muted' }
          )
        );
      }
      break;
    }
    case 'pricing': {
      const items = (Array.isArray(sData.items) ? sData.items : []) as PortfolioPricingItem[];
      inner.push({
        clientId: `gb-prc-${section.id}`,
        name: 'core/columns',
        attributes: {},
        innerBlocks: items.slice(0, 4).map((item) => ({
          clientId: `gb-prc-i-${item.id}`,
          name: 'core/column',
          attributes: {},
          innerBlocks: [
            headingNode(`prc-h-${item.id}`, `${item.name} · ${item.price}`, 3, 'lg'),
            paragraphNode(`prc-d-${item.id}`, item.description || '', {
              fontSize: 'sm',
              textColor: 'muted',
            }),
          ],
        })),
      });
      break;
    }
    case 'quote': {
      inner.push({
        clientId: `gb-qt-${section.id}`,
        name: 'core/quote',
        attributes: {},
        content: String(sData.body || data.quoteText || section.subtitle || ''),
      });
      break;
    }
    case 'cta': {
      if (sData.body) {
        inner.push(paragraphNode(`cta-b-${section.id}`, String(sData.body)));
      }
      if (sData.ctaLabel) {
        inner.push({
          clientId: `gb-cta-btns-${section.id}`,
          name: 'core/buttons',
          attributes: {},
          innerBlocks: [
            {
              clientId: `gb-cta-btn-${section.id}`,
              name: 'core/button',
              attributes: {},
              content: String(sData.ctaLabel),
              url: String(sData.ctaUrl || '#contact'),
            },
          ],
        });
      }
      break;
    }
    case 'gallery': {
      const urls = (data.galleryImages || []).slice(0, 6);
      inner.push({
        clientId: `gb-gal-${section.id}`,
        name: 'core/columns',
        attributes: {},
        innerBlocks: urls.map((img) => ({
          clientId: `gb-gal-i-${img.id}`,
          name: 'core/column',
          attributes: {},
          innerBlocks: [
            {
              clientId: `gb-gal-img-${img.id}`,
              name: 'core/image',
              attributes: { sizeSlug: 'large' },
              url: img.url,
              alt: img.label || 'Image galerie',
            },
          ],
        })),
      });
      break;
    }
    case 'marquee': {
      const badges = toStringArray(sData.badges);
      const list = badges.length > 0 ? badges : data.valuesTicker || [];
      inner.push({
        clientId: `gb-mq-${section.id}`,
        name: 'core/list',
        attributes: { className: 'wemantche-skill-list' },
        innerBlocks: list.map((txt, idx) => ({
          clientId: `gb-mq-i-${section.id}-${idx}`,
          name: 'core/list-item',
          attributes: {},
          content: txt,
        })),
      });
      break;
    }
    default: {
      if (sData.body) {
        inner.push(paragraphNode(`body-${section.id}`, String(sData.body)));
      }
      const bullets = toStringArray(sData.bullets);
      if (bullets.length > 0) {
        inner.push({
          clientId: `gb-bul-${section.id}`,
          name: 'core/list',
          attributes: {},
          innerBlocks: bullets.map((b, i) => ({
            clientId: `gb-bul-i-${section.id}-${i}`,
            name: 'core/list-item',
            attributes: {},
            content: b,
          })),
        });
      }
      const items = toObjectArray(sData.items);
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        const label = String(it.title || it.name || it.label || it.question || '');
        const text = String(it.description || it.body || it.answer || it.value || '');
        if (label) inner.push(headingNode(`it-h-${section.id}-${i}`, label, 3, 'lg'));
        if (text) inner.push(paragraphNode(`it-p-${section.id}-${i}`, text));
      }
      if (sData.videoUrl) {
        inner.push(
          paragraphNode(`vid-${section.id}`, `Vidéo : ${safeGutenbergUrl(String(sData.videoUrl))}`, {
            fontSize: 'sm',
            textColor: 'muted',
          })
        );
      }
      break;
    }
  }

  return makeLockedSectionGroup(section.id, section.id, 'surface', inner, {
    sectionType: section.type,
  });
}

/**
 * Sérialise un bloc AST en balisage Gutenberg natif WordPress (commentaires <!-- wp:... -->).
 * Toutes les valeurs textuelles et URLs sont échappées pour éviter toute injection XSS.
 */
export function serializeBlockToGutenbergHtml(node: GutenbergBlockNode): string {
  const shortName = node.name.startsWith('core/') ? node.name.slice(5) : node.name;
  const attrsJson = serializeBlockAttributes(node.attributes);
  const children = (node.innerBlocks || []).map(serializeBlockToGutenbergHtml).join('\n');

  switch (node.name) {
    case 'core/heading': {
      const level = node.level || 2;
      const cls = node.attributes.fontSize
        ? `wp-block-heading has-${escapeGutenbergHtml(String(node.attributes.fontSize))}-font-size`
        : 'wp-block-heading';
      return `<!-- wp:heading${serializeBlockAttributes({ ...node.attributes, level })} -->\n<h${level} class="${cls}">${escapeGutenbergHtml(node.content || '')}</h${level}>\n<!-- /wp:heading -->`;
    }
    case 'core/paragraph': {
      const classes: string[] = [];
      if (node.attributes.textColor) {
        classes.push(`has-${escapeGutenbergHtml(String(node.attributes.textColor))}-color`, 'has-text-color');
      }
      if (node.attributes.fontSize) {
        classes.push(`has-${escapeGutenbergHtml(String(node.attributes.fontSize))}-font-size`);
      }
      const classAttr = classes.length > 0 ? ` class="${classes.join(' ')}"` : '';
      return `<!-- wp:paragraph${attrsJson} -->\n<p${classAttr}>${escapeGutenbergHtml(node.content || '')}</p>\n<!-- /wp:paragraph -->`;
    }
    case 'core/quote': {
      return `<!-- wp:quote${attrsJson} -->\n<blockquote class="wp-block-quote"><p>${escapeGutenbergHtml(node.content || '')}</p></blockquote>\n<!-- /wp:quote -->`;
    }
    case 'core/list': {
      const extraClass = node.attributes.className
        ? ` ${escapeGutenbergHtml(String(node.attributes.className))}`
        : '';
      return `<!-- wp:list${attrsJson} -->\n<ul class="wp-block-list${extraClass}">\n${children}\n</ul>\n<!-- /wp:list -->`;
    }
    case 'core/list-item': {
      return `<!-- wp:list-item --><li>${escapeGutenbergHtml(node.content || '')}</li><!-- /wp:list-item -->`;
    }
    case 'core/image': {
      const src = escapeGutenbergHtml(safeGutenbergUrl(node.url));
      const alt = escapeGutenbergHtml(node.alt || '');
      return `<!-- wp:image${attrsJson} -->\n<figure class="wp-block-image size-large"><img src="${src}" alt="${alt}"/></figure>\n<!-- /wp:image -->`;
    }
    case 'core/gallery': {
      return `<!-- wp:gallery${attrsJson} -->\n<figure class="wp-block-gallery has-nested-images columns-default is-cropped">\n${children}\n</figure>\n<!-- /wp:gallery -->`;
    }
    case 'core/buttons': {
      return `<!-- wp:buttons${attrsJson} -->\n<div class="wp-block-buttons">\n${children}\n</div>\n<!-- /wp:buttons -->`;
    }
    case 'core/button': {
      const href = escapeGutenbergHtml(safeGutenbergUrl(node.url));
      const extraClass = node.attributes.className
        ? ` ${escapeGutenbergHtml(String(node.attributes.className))}`
        : '';
      return `<!-- wp:button${attrsJson} -->\n<div class="wp-block-button${extraClass}"><a class="wp-block-button__link wp-element-button" href="${href}">${escapeGutenbergHtml(node.content || '')}</a></div>\n<!-- /wp:button -->`;
    }
    case 'core/columns': {
      return `<!-- wp:columns${attrsJson} -->\n<div class="wp-block-columns">\n${children}\n</div>\n<!-- /wp:columns -->`;
    }
    case 'core/column': {
      const widthStyle =
        typeof node.attributes.width === 'string'
          ? ` style="flex-basis:${escapeGutenbergHtml(node.attributes.width)}"`
          : '';
      const extraClass = node.attributes.className
        ? ` ${escapeGutenbergHtml(String(node.attributes.className))}`
        : '';
      return `<!-- wp:column${attrsJson} -->\n<div class="wp-block-column${extraClass}"${widthStyle}>\n${children}\n</div>\n<!-- /wp:column -->`;
    }
    case 'core/group':
    default: {
      const idAttr =
        typeof node.attributes.anchor === 'string'
          ? ` id="${escapeGutenbergHtml(node.attributes.anchor)}"`
          : '';
      const classes = ['wp-block-group'];
      if (typeof node.attributes.className === 'string' && node.attributes.className) {
        classes.push(escapeGutenbergHtml(node.attributes.className));
      }
      if (typeof node.attributes.backgroundColor === 'string') {
        classes.push(`has-${escapeGutenbergHtml(node.attributes.backgroundColor)}-background-color`, 'has-background');
      }
      if (typeof node.attributes.textColor === 'string') {
        classes.push(`has-${escapeGutenbergHtml(node.attributes.textColor)}-color`, 'has-text-color');
      }
      return `<!-- wp:${shortName}${attrsJson} -->\n<div${idAttr} class="${classes.join(' ')}">\n${children}\n</div>\n<!-- /wp:${shortName} -->`;
    }
  }
}

export function serializeSectionToGutenbergHtml(
  section: PortfolioSection,
  cv: CVDocument,
  data: PortfolioData
): string {
  const baseNode = buildGutenbergNodeForSection(section, cv, data);
  const rawBlocks = Array.isArray(section.data?.blocks)
    ? (section.data.blocks as Array<import('../types/wemantche').PortfolioSectionBlock>)
    : [];
  if (rawBlocks.length > 0) {
    const extraNodes: GutenbergBlockNode[] = [];
    rawBlocks.forEach((blk, idx) => {
      const cid = `${section.id}-blk-${idx}`;
      if (blk.kind === 'heading' && blk.title) {
        extraNodes.push({
          clientId: cid,
          name: 'core/heading',
          level: 3,
          content: blk.title,
          attributes: {},
        });
      } else if ((blk.kind === 'text' || blk.kind === 'callout') && blk.body) {
        extraNodes.push({
          clientId: cid,
          name: 'core/paragraph',
          content: blk.body,
          attributes: {},
        });
      } else if (blk.kind === 'quote' && blk.body) {
        extraNodes.push({
          clientId: cid,
          name: 'core/quote',
          content: blk.body,
          attributes: {},
        });
      } else if ((blk.kind === 'checklist' || blk.kind === 'badges') && Array.isArray(blk.values)) {
        extraNodes.push({
          clientId: cid,
          name: 'core/list',
          attributes: {},
          innerBlocks: blk.values.filter(Boolean).map((v, vi) => ({
            clientId: `${cid}-li-${vi}`,
            name: 'core/list-item',
            content: v,
            attributes: {},
          })),
        });
      } else if (blk.kind === 'image' && blk.imageUrl) {
        extraNodes.push({
          clientId: cid,
          name: 'core/image',
          url: blk.imageUrl,
          alt: blk.imageAlt || blk.title || '',
          attributes: {},
        });
      } else if (blk.kind === 'gallery' && Array.isArray(blk.images) && blk.images.length > 0) {
        extraNodes.push({
          clientId: cid,
          name: 'core/gallery',
          attributes: { columns: blk.columns || 3 },
          innerBlocks: blk.images.filter((im) => im.url).map((im, gi) => ({
            clientId: `${cid}-img-${gi}`,
            name: 'core/image',
            url: im.url,
            alt: im.alt || im.caption || '',
            attributes: {},
          })),
        });
      } else if (blk.kind === 'buttons' && Array.isArray(blk.buttons) && blk.buttons.length > 0) {
        extraNodes.push({
          clientId: cid,
          name: 'core/buttons',
          attributes: {},
          innerBlocks: blk.buttons.map((btn, bi) => ({
            clientId: `${cid}-btn-${bi}`,
            name: 'core/button',
            content: btn.label,
            url: btn.url,
            attributes: {},
          })),
        });
      }
    });
    if (extraNodes.length > 0) {
      baseNode.innerBlocks = [...(baseNode.innerBlocks || []), ...extraNodes];
    }
  }
  return serializeBlockToGutenbergHtml(baseNode);
}

export function serializePatternToGutenbergHtml(
  pattern: GutenbergPortfolioPattern
): string {
  return serializeBlockToGutenbergHtml(pattern.root);
}

/**
 * Exporte l'intégralité du portfolio actif au format Gutenberg WordPress :
 * En-tête (Héro) + toutes les sections actives ordonnées (23 types supportés) + Contact.
 */
export function serializePortfolioToGutenbergHtml(
  cv: CVDocument,
  data: PortfolioData
): string {
  const basePatterns = buildLockedPortfolioPatterns(cv, data);
  const hero = basePatterns.find((p) => p.id === 'hero');
  const contact = basePatterns.find((p) => p.id === 'contact');
  const orderedSections = getOrderedRenderableSections(data);

  const chunks: string[] = [];
  if (hero) chunks.push(serializePatternToGutenbergHtml(hero));

  if (orderedSections.length > 0) {
    for (const sec of orderedSections) {
      chunks.push(serializeSectionToGutenbergHtml(sec, cv, data));
    }
  } else {
    for (const pat of basePatterns) {
      if (pat.id !== 'hero' && pat.id !== 'contact') {
        chunks.push(serializePatternToGutenbergHtml(pat));
      }
    }
  }

  if (contact) chunks.push(serializePatternToGutenbergHtml(contact));
  return chunks.join('\n\n');
}

export function isContentOnlyLocked(pattern: GutenbergPortfolioPattern): boolean {
  return (
    pattern.templateLock === 'contentOnly' &&
    pattern.root.attributes.templateLock === 'contentOnly' &&
    pattern.root.attributes.lock?.move === true &&
    pattern.root.attributes.lock?.remove === true
  );
}
