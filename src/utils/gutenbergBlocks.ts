import { CVDocument, PortfolioData } from '../types/wemantche';
import {
  GUTENBERG_PATTERN_CATALOG,
  GutenbergPatternCatalogItem,
  GutenbergPatternId,
} from '../data/gutenbergThemeJson';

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
  // Protège les commentaires HTML Gutenberg contre la séquence "--"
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

function findProjectImageUrl(
  projectId: string,
  data: PortfolioData
): string {
  const meta = data.projectMeta?.[projectId];
  if (meta?.imageUrl) return meta.imageUrl;
  if (meta?.imageId) {
    const found = (data.galleryImages || []).find((img) => img.id === meta.imageId);
    if (found?.url) return found.url;
  }
  return '';
}

/**
 * Construit les 6 motifs Gutenberg verrouillés (templateLock: "contentOnly")
 * à partir des données réelles du CV et du PortfolioData (compatible Studio AI & MCP).
 */
export function buildLockedPortfolioPatterns(
  cv: CVDocument,
  data: PortfolioData
): GutenbergPortfolioPattern[] {
  const fullName = cv.personal.fullName || cv.docTitle || 'Votre Nom';
  const roleTitle = cv.personal.title || 'Votre titre professionnel';
  const heroImageUrl =
    findGallerySlotUrl(data, 'hero') || cv.personal.photoDataUrl || '';
  const aboutImageUrl =
    findGallerySlotUrl(data, 'about') || heroImageUrl;
  const lockAttrs = {
    lock: { move: true, remove: true } as const,
    templateLock: 'contentOnly' as const,
  };

  const heroRoot: GutenbergBlockNode = {
    clientId: 'pat-hero-root',
    name: 'core/group',
    attributes: {
      anchor: 'en-tete',
      className: 'wemantche-locked-section',
      backgroundColor: 'surface',
      layout: { type: 'constrained', wideSize: '1160px' },
      ...lockAttrs,
    },
    innerBlocks: [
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
              {
                clientId: 'pat-hero-badge',
                name: 'core/paragraph',
                attributes: { fontSize: 'sm', textColor: 'accent' },
                content: data.availabilityText || data.badgeLabel || 'Disponible',
              },
              {
                clientId: 'pat-hero-title',
                name: 'core/heading',
                level: 1,
                attributes: { fontSize: '2xl' },
                content: data.headline || `${fullName} — ${roleTitle}`,
              },
              {
                clientId: 'pat-hero-sub',
                name: 'core/paragraph',
                attributes: { fontSize: 'lg', textColor: 'muted' },
                content: data.subheadline || cv.personal.summary || '',
              },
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
    ],
  };

  const aboutRoot: GutenbergBlockNode = {
    clientId: 'pat-about-root',
    name: 'core/group',
    attributes: {
      anchor: 'a-propos',
      className: 'wemantche-locked-section',
      backgroundColor: 'canvas',
      layout: { type: 'constrained', wideSize: '1160px' },
      ...lockAttrs,
    },
    innerBlocks: [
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
              {
                clientId: 'pat-about-heading',
                name: 'core/heading',
                level: 2,
                attributes: { fontSize: 'xl' },
                content: 'À propos',
              },
              {
                clientId: 'pat-about-summary',
                name: 'core/paragraph',
                attributes: {},
                content: cv.personal.summary || '',
              },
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
    ],
  };

  const skillsRoot: GutenbergBlockNode = {
    clientId: 'pat-skills-root',
    name: 'core/group',
    attributes: {
      anchor: 'competences',
      className: 'wemantche-locked-section',
      backgroundColor: 'surface',
      layout: { type: 'constrained', wideSize: '1160px' },
      ...lockAttrs,
    },
    innerBlocks: [
      {
        clientId: 'pat-skills-heading',
        name: 'core/heading',
        level: 2,
        attributes: { fontSize: 'xl' },
        content: 'Compétences',
      },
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
    ],
  };

  const experiencesRoot: GutenbergBlockNode = {
    clientId: 'pat-exp-root',
    name: 'core/group',
    attributes: {
      anchor: 'experiences',
      className: 'wemantche-locked-section',
      backgroundColor: 'canvas',
      layout: { type: 'constrained', wideSize: '1160px' },
      ...lockAttrs,
    },
    innerBlocks: [
      {
        clientId: 'pat-exp-heading',
        name: 'core/heading',
        level: 2,
        attributes: { fontSize: 'xl' },
        content: 'Expériences',
      },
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
                  {
                    clientId: `pat-exp-period-${exp.id}`,
                    name: 'core/paragraph',
                    attributes: { fontSize: 'sm', textColor: 'muted' },
                    content: exp.period || '',
                  },
                ],
              },
              {
                clientId: `pat-exp-body-col-${exp.id}`,
                name: 'core/column',
                attributes: { width: '72%' },
                innerBlocks: [
                  {
                    clientId: `pat-exp-title-${exp.id}`,
                    name: 'core/heading',
                    level: 3,
                    attributes: { fontSize: 'lg' },
                    content: [exp.role, exp.company].filter(Boolean).join(' · '),
                  },
                  {
                    clientId: `pat-exp-desc-${exp.id}`,
                    name: 'core/paragraph',
                    attributes: {},
                    content: exp.description || '',
                  },
                ],
              },
            ],
          },
        ],
      })),
    ],
  };

  const projectsRoot: GutenbergBlockNode = {
    clientId: 'pat-projects-root',
    name: 'core/group',
    attributes: {
      anchor: 'projets',
      className: 'wemantche-locked-section',
      backgroundColor: 'surface',
      layout: { type: 'constrained', wideSize: '1160px' },
      ...lockAttrs,
    },
    innerBlocks: [
      {
        clientId: 'pat-projects-heading',
        name: 'core/heading',
        level: 2,
        attributes: { fontSize: 'xl' },
        content: 'Projets sélectionnés',
      },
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
              {
                clientId: `pat-proj-cat-${project.id}`,
                name: 'core/paragraph',
                attributes: { fontSize: 'xs', textColor: 'accent' },
                content: category,
              },
              {
                clientId: `pat-proj-title-${project.id}`,
                name: 'core/heading',
                level: 3,
                attributes: { fontSize: 'lg' },
                content: title,
              },
              {
                clientId: `pat-proj-desc-${project.id}`,
                name: 'core/paragraph',
                attributes: { fontSize: 'sm', textColor: 'muted' },
                content: description,
              },
            ],
          };
        }),
      },
    ],
  };

  const contactLine = [
    cv.personal.email ? `E-mail : ${cv.personal.email}` : '',
    cv.personal.phone ? `Tél. : ${cv.personal.phone}` : '',
    cv.personal.location ? `Ville : ${cv.personal.location}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const contactRoot: GutenbergBlockNode = {
    clientId: 'pat-contact-root',
    name: 'core/group',
    attributes: {
      anchor: 'contact',
      className: 'wemantche-locked-section',
      backgroundColor: 'ink',
      textColor: 'surface',
      layout: { type: 'constrained', wideSize: '1160px' },
      ...lockAttrs,
    },
    innerBlocks: [
      {
        clientId: 'pat-contact-heading',
        name: 'core/heading',
        level: 2,
        attributes: { fontSize: 'xl', textColor: 'surface' },
        content: 'Discutons de votre projet',
      },
      {
        clientId: 'pat-contact-line',
        name: 'core/paragraph',
        attributes: { fontSize: 'base' },
        content: contactLine || 'Ajoutez vos coordonnées dans ce bloc.',
      },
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
  };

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

export function serializePatternToGutenbergHtml(
  pattern: GutenbergPortfolioPattern
): string {
  return serializeBlockToGutenbergHtml(pattern.root);
}

export function serializePortfolioToGutenbergHtml(
  cv: CVDocument,
  data: PortfolioData
): string {
  return buildLockedPortfolioPatterns(cv, data)
    .map(serializePatternToGutenbergHtml)
    .join('\n\n');
}

export function isContentOnlyLocked(pattern: GutenbergPortfolioPattern): boolean {
  return (
    pattern.templateLock === 'contentOnly' &&
    pattern.root.attributes.templateLock === 'contentOnly' &&
    pattern.root.attributes.lock?.move === true &&
    pattern.root.attributes.lock?.remove === true
  );
}
