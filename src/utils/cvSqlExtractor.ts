import type { ImportedStructuredCvPayload } from '../types/wemantche.ts';

export type SqlExtractionMode = 'sql-insert' | 'json' | 'text-rules';

export interface SqlExtractionResult {
  structuredCv: ImportedStructuredCvPayload;
  filledSections: string[];
  mode: SqlExtractionMode;
  detectedTables: string[];
  sqlPreview: string;
  warnings: string[];
}

const MAX_INPUT_CHARS = 200_000;

function safeStr(val: unknown): string {
  if (typeof val === 'string') return val.replace(/\u0000/g, '').trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return '';
}

function emptyPayload(docTitle = 'CV importé (SQL sans IA)'): ImportedStructuredCvPayload {
  return {
    docTitle,
    personal: {
      fullName: '',
      title: '',
      email: '',
      phone: '',
      location: '',
      linkedin: '',
      website: '',
      summary: '',
    },
    experiences: [],
    education: [],
    skills: [],
    languages: [],
    certifications: [],
    projects: [],
    internships: [],
    volunteering: [],
    publications: [],
    achievements: [],
    interests: [],
    references: '',
  };
}

export function computeFilledSections(payload: ImportedStructuredCvPayload): string[] {
  const filled: string[] = [];
  if (payload.personal.fullName || payload.personal.summary) filled.push('profile');
  if (payload.experiences.length) filled.push('experiences');
  if (payload.education.length) filled.push('education');
  if (payload.skills.length) filled.push('skills');
  if (payload.languages.length) filled.push('languages');
  if (payload.certifications.length) filled.push('certifications');
  if (payload.projects.length) filled.push('projects');
  if (payload.internships.length) filled.push('internships');
  if (payload.volunteering.length) filled.push('volunteering');
  if (payload.publications.length) filled.push('publications');
  if (payload.achievements.length) filled.push('achievements');
  if (payload.interests.length) filled.push('interests');
  if (payload.references.trim()) filled.push('references');
  return filled;
}

export function normalizeStructuredCv(
  parsed: unknown,
  fallbackTitle = 'CV importé (SQL sans IA)'
): ImportedStructuredCvPayload {
  const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  const personalRaw =
    obj.personal && typeof obj.personal === 'object'
      ? (obj.personal as Record<string, unknown>)
      : {};

  const mapExp = (arr: unknown) =>
    Array.isArray(arr)
      ? arr
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            role: safeStr(item.role || item.title || item.position || item.poste),
            company: safeStr(item.company || item.organization || item.employer || item.entreprise),
            location: safeStr(item.location || item.city || item.lieu || item.ville),
            period: safeStr(item.period || item.dates || item.periode || item.duration),
            description: safeStr(item.description || item.summary || item.missions || item.details),
          }))
          .filter((item) => item.role || item.company || item.description)
      : [];

  const mapStrList = (arr: unknown) =>
    Array.isArray(arr) ? arr.map((s) => safeStr(s)).filter(Boolean) : [];

  const fullName = safeStr(
    personalRaw.fullName ||
      personalRaw.full_name ||
      personalRaw.name ||
      obj.fullName ||
      obj.full_name
  );

  return {
    docTitle:
      safeStr(obj.docTitle || obj.doc_title) ||
      (fullName ? `CV — ${fullName}` : fallbackTitle),
    personal: {
      fullName,
      title: safeStr(personalRaw.title || personalRaw.headline || personalRaw.poste || obj.title),
      email: safeStr(personalRaw.email || obj.email),
      phone: safeStr(personalRaw.phone || personalRaw.telephone || personalRaw.tel || obj.phone),
      location: safeStr(
        personalRaw.location || personalRaw.city || personalRaw.address || personalRaw.ville || obj.location
      ),
      linkedin: safeStr(personalRaw.linkedin || obj.linkedin),
      website: safeStr(personalRaw.website || personalRaw.portfolio || obj.website),
      summary: safeStr(
        personalRaw.summary || personalRaw.bio || personalRaw.about || personalRaw.profil || obj.summary
      ),
    },
    experiences: mapExp(obj.experiences),
    education: Array.isArray(obj.education)
      ? obj.education
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            degree: safeStr(item.degree || item.diploma || item.title || item.diplome),
            school: safeStr(item.school || item.institution || item.university || item.ecole),
            year: safeStr(item.year || item.period || item.dates || item.annee),
            details: safeStr(item.details || item.description || item.mention),
          }))
          .filter((item) => item.degree || item.school)
      : [],
    skills: Array.isArray(obj.skills)
      ? obj.skills
          .map((item) => {
            if (typeof item === 'string') {
              const name = safeStr(item);
              return name ? { name, level: 4 } : null;
            }
            if (item && typeof item === 'object') {
              const rec = item as Record<string, unknown>;
              const name = safeStr(rec.name || rec.skill || rec.label || rec.competence);
              if (!name) return null;
              const level = Math.min(5, Math.max(1, Math.round(Number(rec.level) || 4)));
              return { name, level };
            }
            return null;
          })
          .filter((x): x is { name: string; level: number } => Boolean(x))
      : [],
    languages: Array.isArray(obj.languages)
      ? obj.languages
          .map((item) => {
            if (typeof item === 'string') {
              const name = safeStr(item);
              return name ? { name, level: '' } : null;
            }
            if (item && typeof item === 'object') {
              const rec = item as Record<string, unknown>;
              const name = safeStr(rec.name || rec.language || rec.langue);
              if (!name) return null;
              return { name, level: safeStr(rec.level || rec.proficiency || rec.niveau) };
            }
            return null;
          })
          .filter((x): x is { name: string; level: string } => Boolean(x))
      : [],
    certifications: Array.isArray(obj.certifications)
      ? obj.certifications
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            title: safeStr(item.title || item.name || item.titre),
            issuer: safeStr(item.issuer || item.organization || item.organisme),
            year: safeStr(item.year || item.date || item.annee),
          }))
          .filter((item) => item.title || item.issuer)
      : [],
    projects: Array.isArray(obj.projects)
      ? obj.projects
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            title: safeStr(item.title || item.name || item.titre),
            role: safeStr(item.role || item.poste),
            period: safeStr(item.period || item.dates || item.year),
            description: safeStr(item.description || item.summary),
          }))
          .filter((item) => item.title || item.description)
      : [],
    internships: mapExp(obj.internships),
    volunteering: mapExp(obj.volunteering),
    publications: mapStrList(obj.publications),
    achievements: mapStrList(obj.achievements),
    interests: mapStrList(obj.interests),
    references: safeStr(obj.references || obj.referencesText || obj.references_text),
  };
}

function escapeSqlLiteral(value: string): string {
  return `'${value.replace(/\u0000/g, '').replace(/'/g, "''")}'`;
}

/**
 * Generates a read-only PostgreSQL INSERT preview for the extracted CV.
 * Strictly for display/download — never executed dynamically.
 */
export function generateCvInsertSql(payload: ImportedStructuredCvPayload): string {
  const safeId = `cv_sql_${payload.personal.fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24) || 'import'}`;
  const docTitle = payload.docTitle || 'CV importé (SQL sans IA)';
  const jsonCol = (val: unknown) => `${escapeSqlLiteral(JSON.stringify(val))}::jsonb`;

  return [
    '-- Aperçu SQL PostgreSQL généré sans IA (aucune exécution directe)',
    'INSERT INTO cv_documents (',
    '  id, doc_title, template_id, personal, experiences, education,',
    '  skills, languages, certifications, projects, internships,',
    '  volunteering, publications, achievements, interests, references_text',
    ') VALUES (',
    `  ${escapeSqlLiteral(safeId)},`,
    `  ${escapeSqlLiteral(docTitle)},`,
    `  ${escapeSqlLiteral('mathew-gold')},`,
    `  ${jsonCol(payload.personal)},`,
    `  ${jsonCol(payload.experiences)},`,
    `  ${jsonCol(payload.education)},`,
    `  ${jsonCol(payload.skills)},`,
    `  ${jsonCol(payload.languages)},`,
    `  ${jsonCol(payload.certifications)},`,
    `  ${jsonCol(payload.projects)},`,
    `  ${jsonCol(payload.internships)},`,
    `  ${jsonCol(payload.volunteering)},`,
    `  ${jsonCol(payload.publications)},`,
    `  ${jsonCol(payload.achievements)},`,
    `  ${jsonCol(payload.interests)},`,
    `  ${escapeSqlLiteral(payload.references || '')}`,
    ');',
  ].join('\n');
}

/* ────────────────────── Pure SQL INSERT Lexer (Zero Execution) ────────────────────── */

function stripSqlComments(sql: string): string {
  let out = '';
  let i = 0;
  let inSingle = false;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (inSingle) {
      out += ch;
      if (ch === '\\' && next !== undefined) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'" && next === "'") {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i += 1;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function parseSqlValueToken(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed || /^null$/i.test(trimmed)) return null;
  if (/^true$/i.test(trimmed)) return true;
  if (/^false$/i.test(trimmed)) return false;

  // Strip PostgreSQL type casts like ::jsonb, ::text, ::integer
  const withoutCast = trimmed.replace(/::[a-zA-Z0-9_.\s[\]]+$/, '').trim();

  // Single-quoted string (with optional E'...' prefix)
  const quoteMatch = withoutCast.match(/^(?:[eE])?'([\s\S]*)'$/);
  if (quoteMatch) {
    const inner = quoteMatch[1]
      .replace(/''/g, "'")
      .replace(/\\'/g, "'")
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\\/g, '\\');
    // Attempt JSON parse if it looks like a JSON array/object
    const t = inner.trim();
    if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
      try {
        return JSON.parse(t);
      } catch {
        return inner;
      }
    }
    return inner;
  }

  if (/^-?\d+(\.\d+)?$/.test(withoutCast)) {
    return Number(withoutCast);
  }
  return withoutCast;
}

function splitTopLevelSql(input: string): string[] {
  const parts: string[] = [];
  let buf = '';
  let depth = 0;
  let inSingle = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];
    if (inSingle) {
      buf += ch;
      if (ch === '\\' && next !== undefined) {
        buf += next;
        i += 1;
        continue;
      }
      if (ch === "'" && next === "'") {
        buf += next;
        i += 1;
        continue;
      }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      buf += ch;
      continue;
    }
    if (ch === '(') {
      depth += 1;
      buf += ch;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      buf += ch;
      continue;
    }
    if (ch === ',' && depth === 0) {
      parts.push(buf.trim());
      buf = '';
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) parts.push(buf.trim());
  return parts;
}

function extractSqlTupleRows(valuesSegment: string): unknown[][] {
  const rows: unknown[][] = [];
  let i = 0;
  while (i < valuesSegment.length) {
    while (i < valuesSegment.length && valuesSegment[i] !== '(') {
      if (valuesSegment[i] === ';') return rows;
      i += 1;
    }
    if (i >= valuesSegment.length) break;

    // Consume balanced (...) respecting SQL single quotes
    i += 1;
    const start = i;
    let depth = 1;
    let inSingle = false;
    while (i < valuesSegment.length && depth > 0) {
      const ch = valuesSegment[i];
      const next = valuesSegment[i + 1];
      if (inSingle) {
        if (ch === '\\' && next !== undefined) {
          i += 2;
          continue;
        }
        if (ch === "'" && next === "'") {
          i += 2;
          continue;
        }
        if (ch === "'") inSingle = false;
        i += 1;
        continue;
      }
      if (ch === "'") {
        inSingle = true;
        i += 1;
        continue;
      }
      if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
      i += 1;
    }
    const tupleBody = valuesSegment.slice(start, i - 1);
    rows.push(splitTopLevelSql(tupleBody).map(parseSqlValueToken));
  }
  return rows;
}

interface ParsedSqlInsert {
  table: string;
  columns: string[];
  rows: Record<string, unknown>[];
}

function parseSqlInserts(sqlText: string): ParsedSqlInsert[] {
  const cleaned = stripSqlComments(sqlText.slice(0, MAX_INPUT_CHARS));
  const results: ParsedSqlInsert[] = [];
  const headerRe =
    /INSERT\s+(?:IGNORE\s+|OR\s+REPLACE\s+)?INTO\s+[`"]?(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)[`"]?\s*\(([^)]+)\)\s*VALUES\s*/gi;

  let match: RegExpExecArray | null;
  while ((match = headerRe.exec(cleaned)) !== null) {
    const table = match[1].toLowerCase();
    const columns = match[2]
      .split(',')
      .map((c) => c.replace(/[`"\s]/g, '').toLowerCase())
      .filter(Boolean);

    // Slice until statement-ending semicolon outside quotes
    const valStart = headerRe.lastIndex;
    let i = valStart;
    let inSingle = false;
    while (i < cleaned.length) {
      const ch = cleaned[i];
      const next = cleaned[i + 1];
      if (inSingle) {
        if (ch === '\\' && next !== undefined) {
          i += 2;
          continue;
        }
        if (ch === "'" && next === "'") {
          i += 2;
          continue;
        }
        if (ch === "'") inSingle = false;
        i += 1;
        continue;
      }
      if (ch === "'") {
        inSingle = true;
        i += 1;
        continue;
      }
      if (ch === ';') break;
      i += 1;
    }
    const valuesSegment = cleaned.slice(valStart, i);
    const tupleRows = extractSqlTupleRows(valuesSegment);
    const rowObjs = tupleRows.map((vals) => {
      const record: Record<string, unknown> = {};
      columns.forEach((col, idx) => {
        record[col] = idx < vals.length ? vals[idx] : null;
      });
      return record;
    });
    if (rowObjs.length > 0) {
      results.push({ table, columns, rows: rowObjs });
    }
    headerRe.lastIndex = Math.min(cleaned.length, i + 1);
  }
  return results;
}

function getField(row: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
      return row[key];
    }
  }
  return '';
}

function parseMaybeJsonArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return trimmed
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function looksLikeSql(text: string): boolean {
  return /\bINSERT\s+(?:IGNORE\s+|OR\s+REPLACE\s+)?INTO\s+[`"]?[a-zA-Z0-9_.]+[`"]?\s*\([^)]+\)\s*VALUES\s*\(/i.test(
    text
  );
}

export function extractCvFromSqlText(sqlText: string): SqlExtractionResult {
  const inserts = parseSqlInserts(sqlText);
  const warnings: string[] = [];
  const detectedTables = Array.from(new Set(inserts.map((ins) => ins.table)));

  if (inserts.length === 0) {
    return {
      structuredCv: emptyPayload(),
      filledSections: [],
      mode: 'sql-insert',
      detectedTables: [],
      sqlPreview: generateCvInsertSql(emptyPayload()),
      warnings: [
        'Aucune instruction INSERT INTO (...) VALUES (...) exploitable détectée dans le contenu SQL.',
      ],
    };
  }

  // Case 1: Native Wemantche cv_documents table
  const cvDocInsert = inserts.find(
    (ins) => ins.table === 'cv_documents' || ins.table === 'cvs' || ins.table === 'resumes'
  );
  if (cvDocInsert) {
    const row = cvDocInsert.rows[0];
    const personalVal =
      row.personal && typeof row.personal === 'object' ? row.personal : row;
    const normalized = normalizeStructuredCv({
      docTitle: getField(row, ['doc_title', 'doctitle', 'title', 'label']),
      personal: personalVal,
      experiences: parseMaybeJsonArray(getField(row, ['experiences', 'experience'])),
      education: parseMaybeJsonArray(getField(row, ['education', 'formations'])),
      skills: parseMaybeJsonArray(getField(row, ['skills', 'competences'])),
      languages: parseMaybeJsonArray(getField(row, ['languages', 'langues'])),
      certifications: parseMaybeJsonArray(getField(row, ['certifications'])),
      projects: parseMaybeJsonArray(getField(row, ['projects', 'projets'])),
      internships: parseMaybeJsonArray(getField(row, ['internships', 'stages'])),
      volunteering: parseMaybeJsonArray(getField(row, ['volunteering', 'benevolat'])),
      publications: parseMaybeJsonArray(getField(row, ['publications'])),
      achievements: parseMaybeJsonArray(getField(row, ['achievements', 'realisations'])),
      interests: parseMaybeJsonArray(getField(row, ['interests', 'loisirs'])),
      references: safeStr(getField(row, ['references_text', 'references', 'referencestext'])),
    });
    if (cvDocInsert.rows.length > 1) {
      warnings.push(
        `${cvDocInsert.rows.length} lignes trouvées dans « ${cvDocInsert.table} » : seule la première a été importée.`
      );
    }
    return {
      structuredCv: normalized,
      filledSections: computeFilledSections(normalized),
      mode: 'sql-insert',
      detectedTables,
      sqlPreview: generateCvInsertSql(normalized),
      warnings,
    };
  }

  // Case 2: Generic relational tables (candidates, experiences, education, skills, languages, etc.)
  const payload = emptyPayload();

  for (const ins of inserts) {
    const t = ins.table;
    if (/^(candidates?|candidats?|profiles?|profils?|users?|utilisateurs?|personnes?|persons?|contacts?)$/.test(t)) {
      const r = ins.rows[0];
      const first = safeStr(getField(r, ['first_name', 'firstname', 'prenom']));
      const last = safeStr(getField(r, ['last_name', 'lastname', 'nom']));
      payload.personal.fullName =
        safeStr(getField(r, ['full_name', 'fullname', 'name', 'nom_complet'])) ||
        [first, last].filter(Boolean).join(' ');
      payload.personal.title = safeStr(
        getField(r, ['title', 'headline', 'poste', 'job_title', 'role', 'titre'])
      );
      payload.personal.email = safeStr(getField(r, ['email', 'mail', 'courriel']));
      payload.personal.phone = safeStr(getField(r, ['phone', 'telephone', 'tel', 'mobile']));
      payload.personal.location = safeStr(
        getField(r, ['location', 'city', 'ville', 'address', 'adresse', 'country', 'pays'])
      );
      payload.personal.linkedin = safeStr(getField(r, ['linkedin', 'linkedin_url']));
      payload.personal.website = safeStr(
        getField(r, ['website', 'portfolio', 'url', 'site_web'])
      );
      payload.personal.summary = safeStr(
        getField(r, ['summary', 'bio', 'about', 'profil', 'resume', 'description'])
      );
      if (payload.personal.fullName) {
        payload.docTitle = `CV — ${payload.personal.fullName}`;
      }
    } else if (/^(experiences?|jobs?|emplois?|work_experiences?|parcours)$/.test(t)) {
      for (const r of ins.rows) {
        const exp = {
          role: safeStr(getField(r, ['role', 'title', 'position', 'poste', 'job_title'])),
          company: safeStr(getField(r, ['company', 'entreprise', 'employer', 'organization', 'societe'])),
          location: safeStr(getField(r, ['location', 'city', 'ville', 'lieu'])),
          period:
            safeStr(getField(r, ['period', 'periode', 'dates'])) ||
            [safeStr(getField(r, ['start_date', 'debut'])), safeStr(getField(r, ['end_date', 'fin']))]
              .filter(Boolean)
              .join(' – '),
          description: safeStr(getField(r, ['description', 'missions', 'details', 'summary'])),
        };
        if (exp.role || exp.company || exp.description) payload.experiences.push(exp);
      }
    } else if (/^(internships?|stages?)$/.test(t)) {
      for (const r of ins.rows) {
        const item = {
          role: safeStr(getField(r, ['role', 'title', 'poste'])),
          company: safeStr(getField(r, ['company', 'entreprise', 'organization'])),
          location: safeStr(getField(r, ['location', 'city', 'ville'])),
          period: safeStr(getField(r, ['period', 'periode', 'dates'])),
          description: safeStr(getField(r, ['description', 'missions', 'details'])),
        };
        if (item.role || item.company || item.description) payload.internships.push(item);
      }
    } else if (/^(volunteering|benevolat|associations?)$/.test(t)) {
      for (const r of ins.rows) {
        const item = {
          role: safeStr(getField(r, ['role', 'title', 'poste'])),
          company: safeStr(getField(r, ['company', 'organization', 'association'])),
          location: safeStr(getField(r, ['location', 'city', 'ville'])),
          period: safeStr(getField(r, ['period', 'periode', 'dates'])),
          description: safeStr(getField(r, ['description', 'missions', 'details'])),
        };
        if (item.role || item.company || item.description) payload.volunteering.push(item);
      }
    } else if (/^(educations?|formations?|diplomes?|degrees?|schools?)$/.test(t)) {
      for (const r of ins.rows) {
        const edu = {
          degree: safeStr(getField(r, ['degree', 'diploma', 'diplome', 'title', 'titre'])),
          school: safeStr(getField(r, ['school', 'ecole', 'university', 'universite', 'institution'])),
          year: safeStr(getField(r, ['year', 'annee', 'period', 'dates', 'end_year'])),
          details: safeStr(getField(r, ['details', 'description', 'mention', 'field'])),
        };
        if (edu.degree || edu.school) payload.education.push(edu);
      }
    } else if (/^(skills?|competences?|technologies?|tech_stack)$/.test(t)) {
      for (const r of ins.rows) {
        const name = safeStr(getField(r, ['name', 'skill', 'label', 'competence', 'nom', 'title']));
        if (!name) continue;
        const levelNum = Number(getField(r, ['level', 'niveau', 'rating', 'score']));
        const level = Number.isFinite(levelNum) && levelNum > 0
          ? Math.min(5, Math.max(1, Math.round(levelNum > 5 ? levelNum / 20 : levelNum)))
          : 4;
        payload.skills.push({ name, level });
      }
    } else if (/^(languages?|langues?)$/.test(t)) {
      for (const r of ins.rows) {
        const name = safeStr(getField(r, ['name', 'language', 'langue', 'nom']));
        if (!name) continue;
        payload.languages.push({
          name,
          level: safeStr(getField(r, ['level', 'niveau', 'proficiency'])),
        });
      }
    } else if (/^(certifications?|certificates?|certificats?)$/.test(t)) {
      for (const r of ins.rows) {
        const cert = {
          title: safeStr(getField(r, ['title', 'name', 'titre', 'nom'])),
          issuer: safeStr(getField(r, ['issuer', 'organisme', 'organization', 'provider'])),
          year: safeStr(getField(r, ['year', 'annee', 'date'])),
        };
        if (cert.title || cert.issuer) payload.certifications.push(cert);
      }
    } else if (/^(projects?|projets?)$/.test(t)) {
      for (const r of ins.rows) {
        const proj = {
          title: safeStr(getField(r, ['title', 'name', 'titre', 'nom'])),
          role: safeStr(getField(r, ['role', 'poste'])),
          period: safeStr(getField(r, ['period', 'periode', 'dates', 'year'])),
          description: safeStr(getField(r, ['description', 'summary', 'details'])),
        };
        if (proj.title || proj.description) payload.projects.push(proj);
      }
    } else if (/^(publications?)$/.test(t)) {
      for (const r of ins.rows) {
        const val = safeStr(getField(r, ['title', 'name', 'text', 'label', 'publication']));
        if (val) payload.publications.push(val);
      }
    } else if (/^(achievements?|realisations?|awards?|prix)$/.test(t)) {
      for (const r of ins.rows) {
        const val = safeStr(getField(r, ['title', 'name', 'text', 'description', 'label']));
        if (val) payload.achievements.push(val);
      }
    } else if (/^(interests?|loisirs?|hobbies?|centres_interet)$/.test(t)) {
      for (const r of ins.rows) {
        const val = safeStr(getField(r, ['name', 'label', 'interest', 'hobby', 'nom']));
        if (val) payload.interests.push(val);
      }
    }
  }

  return {
    structuredCv: payload,
    filledSections: computeFilledSections(payload),
    mode: 'sql-insert',
    detectedTables,
    sqlPreview: generateCvInsertSql(payload),
    warnings,
  };
}

export function extractCvFromJsonText(jsonText: string): SqlExtractionResult {
  const parsed = JSON.parse(jsonText.slice(0, MAX_INPUT_CHARS));
  const candidate =
    parsed && typeof parsed === 'object' && 'structuredCv' in (parsed as Record<string, unknown>)
      ? (parsed as Record<string, unknown>).structuredCv
      : parsed;
  const normalized = normalizeStructuredCv(candidate);
  return {
    structuredCv: normalized,
    filledSections: computeFilledSections(normalized),
    mode: 'json',
    detectedTables: ['cv_documents (json)'],
    sqlPreview: generateCvInsertSql(normalized),
    warnings: [],
  };
}

/* ────────────────────── Deterministic FR/EN Plain-Text CV Parser (Zero AI) ────────────────────── */

type SectionId =
  | 'header'
  | 'profile'
  | 'experiences'
  | 'education'
  | 'skills'
  | 'languages'
  | 'certifications'
  | 'projects'
  | 'internships'
  | 'volunteering'
  | 'publications'
  | 'achievements'
  | 'interests'
  | 'references';

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const SECTION_HEADING_PATTERNS: Array<{ id: SectionId; re: RegExp }> = [
  {
    id: 'profile',
    re: /^(profil|a propos|resume|resume professionnel|presentation|objectif|objectif professionnel|summary|about|about me|profile|professional summary)$/,
  },
  {
    id: 'experiences',
    re: /^(experiences?|experience professionnelle|experiences professionnelles|parcours|parcours professionnel|work experience|professional experience|employment|career history)$/,
  },
  {
    id: 'internships',
    re: /^(stages?|internships?)$/,
  },
  {
    id: 'volunteering',
    re: /^(benevolat|engagements?|engagement associatif|activites associatives|volunteering|volunteer experience)$/,
  },
  {
    id: 'education',
    re: /^(formation|formations|education|etudes|diplomes?|parcours academique|academic background)$/,
  },
  {
    id: 'skills',
    re: /^(competences?|competences techniques|competences cles|savoir[- ]faire|outils|technologies|stack|skills|technical skills|core competencies)$/,
  },
  {
    id: 'languages',
    re: /^(langues?|languages?)$/,
  },
  {
    id: 'certifications',
    re: /^(certifications?|certificats?|certificates?|licenses?|accreditations?)$/,
  },
  {
    id: 'projects',
    re: /^(projets?|projets cles|projets realises|portfolio|projects?|key projects)$/,
  },
  {
    id: 'publications',
    re: /^(publications?|articles?|papers?)$/,
  },
  {
    id: 'achievements',
    re: /^(realisations?|distinctions?|prix|recompenses?|achievements?|awards?|honors?)$/,
  },
  {
    id: 'interests',
    re: /^(centres d'?interet|loisirs?|hobbies?|interets?|interests?)$/,
  },
  {
    id: 'references',
    re: /^(references?|recommandations?)$/,
  },
];

function detectSectionHeading(line: string): SectionId | null {
  const clean = stripAccents(line)
    .replace(/^#+\s*/, '')
    .replace(/[:\-–—_•*]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!clean || clean.length > 48) return null;
  for (const entry of SECTION_HEADING_PATTERNS) {
    if (entry.re.test(clean)) return entry.id;
  }
  return null;
}

const DATE_RANGE_RE =
  /((?:(?:janv?\.?|fevr?\.?|fév\.?|mars|avr\.?|mai|juin|juil\.?|aout|août|sept?\.?|oct\.?|nov\.?|dec\.?|déc\.?|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+)?(?:\d{2}\/)?(?:19|20)\d{2})\s*(?:[-–—àa/]|to)\s*((?:(?:janv?\.?|fevr?\.?|fév\.?|mars|avr\.?|mai|juin|juil\.?|aout|août|sept?\.?|oct\.?|nov\.?|dec\.?|déc\.?|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+)?(?:\d{2}\/)?(?:19|20)\d{2}|present|présent|aujourd'hui|actuel(?:lement)?|current|now|en cours)/i;

const SINGLE_YEAR_RE = /\b((?:19|20)\d{2})\b/;
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){3,5}\d{2,4}/;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/[^\s,;)]*)?/i;

function isBulletLine(line: string): boolean {
  return /^([•\-–—*▪◦·]|(\d+\.))\s+/.test(line.trim());
}

function stripBullet(line: string): string {
  return line.trim().replace(/^([•\-–—*▪◦·]|(\d+\.))\s+/, '').trim();
}

function parseExperienceBlock(lines: string[]): ImportedStructuredCvPayload['experiences'] {
  const entries: ImportedStructuredCvPayload['experiences'] = [];
  let current: {
    role: string;
    company: string;
    location: string;
    period: string;
    bullets: string[];
  } | null = null;

  const flush = () => {
    if (!current) return;
    const desc = current.bullets.join('\n').trim();
    if (current.role || current.company || desc) {
      entries.push({
        role: current.role,
        company: current.company,
        location: current.location,
        period: current.period,
        description: desc,
      });
    }
    current = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (isBulletLine(line)) {
      if (!current) {
        current = { role: '', company: '', location: '', period: '', bullets: [] };
      }
      current.bullets.push(stripBullet(line));
      continue;
    }

    const rangeMatch = line.match(DATE_RANGE_RE);
    const hasSince = /\bdepuis\s+(?:19|20)\d{2}\b/i.test(line);
    const startsNew = Boolean(rangeMatch || hasSince || !current);

    if (startsNew) {
      if (current && (current.role || current.company || current.bullets.length > 0)) {
        // If current only had a title and this line looks like "Company — Period", merge it
        if (!current.company && !current.period && current.bullets.length === 0 && (rangeMatch || hasSince)) {
          const period = rangeMatch
            ? rangeMatch[0].trim()
            : (line.match(/\bdepuis\s+(?:19|20)\d{2}\b/i)?.[0] || '');
          const rest = line.replace(period, '').replace(/[()|,–—-]+$/g, '').replace(/^[()|,–—-]+/g, '').trim();
          const compParts = rest.split(/\s*[|,·]\s*|\s+[–—-]\s+/).filter(Boolean);
          current.company = compParts[0] || '';
          current.location = compParts[1] || '';
          current.period = period;
          continue;
        }
        flush();
      }
      const period = rangeMatch
        ? rangeMatch[0].trim()
        : (line.match(/\bdepuis\s+(?:19|20)\d{2}\b/i)?.[0] || '');
      const cleanLine = period
        ? line.replace(period, '').replace(/\(\s*\)/g, '').trim()
        : line;
      const parts = cleanLine
        .split(/\s*[|·]\s*|\s+[–—-]\s+|\s+@\s+|\s+chez\s+/i)
        .map((p) => p.replace(/^[-–—|,]+|[-–—|,]+$/g, '').trim())
        .filter(Boolean);

      current = {
        role: parts[0] || '',
        company: parts[1] || '',
        location: parts[2] || '',
        period,
        bullets: [],
      };
    } else if (current) {
      if (!current.company && current.bullets.length === 0 && line.length <= 70) {
        const subParts = line.split(/\s*[|,·]\s*|\s+[–—-]\s+/).filter(Boolean);
        current.company = subParts[0] || '';
        if (subParts[1] && !current.location) current.location = subParts[1];
      } else {
        current.bullets.push(line);
      }
    }
  }

  flush();
  return entries;
}

function parseEducationBlock(lines: string[]): ImportedStructuredCvPayload['education'] {
  const entries: ImportedStructuredCvPayload['education'] = [];
  let current: { degree: string; school: string; year: string; details: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    if (current.degree || current.school) {
      entries.push({
        degree: current.degree,
        school: current.school,
        year: current.year,
        details: current.details.join(' · ').trim(),
      });
    }
    current = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (isBulletLine(line)) {
      if (current) current.details.push(stripBullet(line));
      continue;
    }

    const rangeMatch = line.match(DATE_RANGE_RE);
    const yearMatch = rangeMatch || line.match(SINGLE_YEAR_RE);

    if (!current || (yearMatch && current.degree && current.school)) {
      if (current && current.degree && current.school) flush();
      const year = yearMatch ? yearMatch[0].trim() : '';
      const cleanLine = year
        ? line.replace(year, '').replace(/\(\s*\)/g, '').trim()
        : line;
      const parts = cleanLine
        .split(/\s*[|·]\s*|\s+[–—-]\s+/)
        .map((p) => p.replace(/^[-–—|,]+|[-–—|,]+$/g, '').trim())
        .filter(Boolean);
      current = {
        degree: parts[0] || '',
        school: parts[1] || '',
        year,
        details: parts.slice(2),
      };
    } else if (!current.school) {
      const year = yearMatch ? yearMatch[0].trim() : '';
      const cleanLine = year ? line.replace(year, '').replace(/\(\s*\)/g, '').trim() : line;
      current.school = cleanLine.replace(/^[-–—|,]+|[-–—|,]+$/g, '').trim();
      if (year && !current.year) current.year = year;
    } else {
      current.details.push(line);
    }
  }
  flush();
  return entries;
}

function inferSkillLevel(text: string): number {
  const lower = stripAccents(text).toLowerCase();
  const pct = lower.match(/(\d{1,3})\s*%/);
  if (pct) {
    const n = Math.min(100, Math.max(0, Number(pct[1])));
    return Math.min(5, Math.max(1, Math.round(n / 20)));
  }
  if (/expert|maitrise|senior/.test(lower)) return 5;
  if (/avance|confirme|solide/.test(lower)) return 4;
  if (/intermediaire|pratique|operationnel/.test(lower)) return 3;
  if (/debutant|notions|base/.test(lower)) return 2;
  return 4;
}

function parseSkillsBlock(lines: string[]): ImportedStructuredCvPayload['skills'] {
  const seen = new Set<string>();
  const skills: ImportedStructuredCvPayload['skills'] = [];
  for (const raw of lines) {
    const cleaned = raw.replace(/^[•\-–—*▪◦·]\s*/, '').replace(/^[^:]{2,28}:\s*/, '').trim();
    const tokens = cleaned
      .split(/[,;|•·/]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2 && t.length <= 50);
    for (const token of tokens) {
      const level = inferSkillLevel(token);
      const name = token
        .replace(/\(\s*\d{1,3}\s*%\s*\)/g, '')
        .replace(/\s*[-–—:]\s*(expert|avanc[ée]|interm[ée]diaire|d[ée]butant|notions|ma[îi]trise).*$/i, '')
        .trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      skills.push({ name, level });
      if (skills.length >= 40) return skills;
    }
  }
  return skills;
}

function parseLanguagesBlock(lines: string[]): ImportedStructuredCvPayload['languages'] {
  const results: ImportedStructuredCvPayload['languages'] = [];
  for (const raw of lines) {
    const parts = raw
      .replace(/^[•\-–—*▪◦·]\s*/, '')
      .split(/[,;|•·]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      const m = part.match(/^([^(:\-–—]+?)(?:\s*[:\-–—(]\s*([^)]+?)\s*\)?)?$/);
      if (!m) continue;
      const name = m[1].trim();
      const level = (m[2] || '').trim();
      if (name && name.length <= 32) {
        results.push({ name, level });
      }
    }
  }
  return results;
}

function parseCertificationsBlock(lines: string[]): ImportedStructuredCvPayload['certifications'] {
  const out: ImportedStructuredCvPayload['certifications'] = [];
  for (const raw of lines) {
    const line = stripBullet(raw);
    if (!line) continue;
    const year = line.match(SINGLE_YEAR_RE)?.[1] || '';
    const clean = year ? line.replace(year, '').replace(/\(\s*\)/g, '').trim() : line;
    const parts = clean.split(/\s*[|·]\s*|\s+[–—-]\s+/).map((p) => p.trim()).filter(Boolean);
    out.push({
      title: parts[0] || clean,
      issuer: parts[1] || '',
      year,
    });
  }
  return out;
}

function parseProjectsBlock(lines: string[]): ImportedStructuredCvPayload['projects'] {
  const out: ImportedStructuredCvPayload['projects'] = [];
  for (const raw of lines) {
    const line = stripBullet(raw);
    if (!line) continue;
    const range = line.match(DATE_RANGE_RE)?.[0] || line.match(SINGLE_YEAR_RE)?.[1] || '';
    const clean = range ? line.replace(range, '').replace(/\(\s*\)/g, '').trim() : line;
    const parts = clean.split(/\s*[:|]\s*|\s+[–—-]\s+/).map((p) => p.trim()).filter(Boolean);
    out.push({
      title: parts[0] || clean,
      role: '',
      period: range,
      description: parts.slice(1).join(' — '),
    });
  }
  return out;
}

export function extractCvFromPlainText(rawText: string, fileName = ''): SqlExtractionResult {
  const normalizedInput = rawText.slice(0, MAX_INPUT_CHARS).replace(/\r\n/g, '\n');
  const lines = normalizedInput
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const payload = emptyPayload(
    fileName ? `CV — ${fileName.replace(/\.[^.]+$/, '')}` : 'CV importé (SQL sans IA)'
  );

  // Extract contact details anywhere in header / top lines (fallback full text for email/phone/linkedin)
  const emailMatch = normalizedInput.match(EMAIL_RE);
  if (emailMatch) payload.personal.email = emailMatch[0];

  const linkedinMatch = normalizedInput.match(LINKEDIN_RE);
  if (linkedinMatch) {
    payload.personal.linkedin = linkedinMatch[0].startsWith('http')
      ? linkedinMatch[0]
      : `https://${linkedinMatch[0]}`;
  }

  // Group lines into sections
  const buckets = new Map<SectionId, string[]>();
  let currentSection: SectionId = 'header';
  for (const line of lines) {
    const heading = detectSectionHeading(line);
    if (heading) {
      currentSection = heading;
      if (!buckets.has(heading)) buckets.set(heading, []);
      continue;
    }
    const list = buckets.get(currentSection) || [];
    list.push(line);
    buckets.set(currentSection, list);
  }

  // Header analysis: name, title, phone, location, website
  const headerLines = buckets.get('header') || [];
  const headerText = headerLines.join('\n');
  const phoneMatch = (headerText || normalizedInput).match(PHONE_RE);
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15) {
      payload.personal.phone = phoneMatch[0].trim();
    }
  }

  for (const candidate of headerLines) {
    const urlMatch = candidate.match(URL_RE);
    if (
      urlMatch &&
      !/linkedin\.com/i.test(urlMatch[0]) &&
      !candidate.includes('@') &&
      !payload.personal.website
    ) {
      payload.personal.website = urlMatch[0].startsWith('http')
        ? urlMatch[0]
        : `https://${urlMatch[0]}`;
    }
  }

  const identityCandidates = headerLines.filter(
    (l) =>
      !EMAIL_RE.test(l) &&
      !LINKEDIN_RE.test(l) &&
      !((l.match(/\d/g) || []).length >= 7) &&
      l.length >= 3 &&
      l.length <= 75
  );
  if (identityCandidates[0]) {
    payload.personal.fullName = identityCandidates[0];
    payload.docTitle = `CV — ${identityCandidates[0]}`;
  }
  if (identityCandidates[1]) {
    payload.personal.title = identityCandidates[1];
  }
  if (identityCandidates[2]) {
    payload.personal.location = identityCandidates[2];
  }

  // Map sections
  const profileLines = buckets.get('profile') || [];
  if (profileLines.length > 0) {
    payload.personal.summary = profileLines.join(' ').trim();
  }
  payload.experiences = parseExperienceBlock(buckets.get('experiences') || []);
  payload.internships = parseExperienceBlock(buckets.get('internships') || []);
  payload.volunteering = parseExperienceBlock(buckets.get('volunteering') || []);
  payload.education = parseEducationBlock(buckets.get('education') || []);
  payload.skills = parseSkillsBlock(buckets.get('skills') || []);
  payload.languages = parseLanguagesBlock(buckets.get('languages') || []);
  payload.certifications = parseCertificationsBlock(buckets.get('certifications') || []);
  payload.projects = parseProjectsBlock(buckets.get('projects') || []);
  payload.publications = (buckets.get('publications') || []).map(stripBullet).filter(Boolean);
  payload.achievements = (buckets.get('achievements') || []).map(stripBullet).filter(Boolean);
  payload.interests = (buckets.get('interests') || [])
    .flatMap((l) => stripBullet(l).split(/[,;|•·]+/).map((s) => s.trim()))
    .filter(Boolean);
  payload.references = (buckets.get('references') || []).join('\n').trim();

  const warnings: string[] = [];
  if (!payload.personal.fullName && payload.experiences.length === 0 && payload.skills.length === 0) {
    warnings.push(
      'Peu de rubriques standard détectées automatiquement. Vérifiez les champs ci-dessous avant de créer le CV.'
    );
  }

  return {
    structuredCv: payload,
    filledSections: computeFilledSections(payload),
    mode: 'text-rules',
    detectedTables: ['cv_documents (text-rules)'],
    sqlPreview: generateCvInsertSql(payload),
    warnings,
  };
}

export function extractCvWithoutAi(
  rawText: string,
  fileName = ''
): SqlExtractionResult {
  const trimmed = rawText.trim();
  const lowerName = fileName.toLowerCase();

  if (lowerName.endsWith('.json') || (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
    try {
      return extractCvFromJsonText(trimmed);
    } catch {
      // Fall through to SQL/text detection
    }
  }

  if (lowerName.endsWith('.sql') || looksLikeSql(trimmed)) {
    return extractCvFromSqlText(trimmed);
  }

  return extractCvFromPlainText(trimmed, fileName);
}
