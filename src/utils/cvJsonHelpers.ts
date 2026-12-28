import {
  CVDocument,
  CVExperience,
  CVSectionKey,
  ImportedStructuredCvPayload,
} from '../types/wemantche';

const safeStr = (val: unknown): string =>
  typeof val === 'string' ? val.trim() : '';

const sanitizeExpList = (arr: unknown): Omit<CVExperience, 'id'>[] =>
  Array.isArray(arr)
    ? arr
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          role: safeStr(item.role),
          company: safeStr(item.company),
          location: safeStr(item.location),
          period: safeStr(item.period),
          description: safeStr(item.description),
        }))
        .filter((item) => item.role || item.company || item.description)
    : [];

const sanitizeStrList = (arr: unknown): string[] =>
  Array.isArray(arr) ? arr.map((s) => safeStr(s)).filter(Boolean) : [];

export function computeCvCompleteness(doc: CVDocument): number {
  const personal = doc?.personal;
  const checks = [
    Boolean(safeStr(personal?.fullName)),
    Boolean(safeStr(personal?.title)),
    Boolean(safeStr(personal?.email)),
    Boolean(safeStr(personal?.phone) || safeStr(personal?.location)),
    safeStr(personal?.summary).length >= 30,
    Array.isArray(doc?.experiences) && doc.experiences.length >= 1,
    Array.isArray(doc?.education) && doc.education.length >= 1,
    Array.isArray(doc?.skills) && doc.skills.length >= 3,
    Array.isArray(doc?.languages) && doc.languages.length >= 1,
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

/**
 * Converts a CVDocument into the clean, ID-free JSON schema shared by
 * the PDF/Word import agents and Studio CV IA.
 */
export function cvDocumentToStructuredJson(
  doc: CVDocument
): ImportedStructuredCvPayload {
  const personal = doc?.personal;
  return {
    docTitle: doc.docTitle || personal?.fullName || 'CV Wemantche',
    personal: {
      fullName: personal?.fullName || '',
      title: personal?.title || '',
      email: personal?.email || '',
      phone: personal?.phone || '',
      location: personal?.location || '',
      linkedin: personal?.linkedin || '',
      website: personal?.website || '',
      summary: personal?.summary || '',
    },
    experiences: doc.experiences.map(({ role, company, location, period, description }) => ({
      role: role || '',
      company: company || '',
      location: location || '',
      period: period || '',
      description: description || '',
    })),
    education: doc.education.map(({ degree, school, year, details }) => ({
      degree: degree || '',
      school: school || '',
      year: year || '',
      details: details || '',
    })),
    skills: doc.skills.map(({ name, level }) => ({
      name: name || '',
      level: Math.min(5, Math.max(1, Number(level) || 4)),
    })),
    languages: doc.languages.map(({ name, level }) => ({
      name: name || '',
      level: level || '',
    })),
    certifications: doc.certifications.map(({ title, issuer, year }) => ({
      title: title || '',
      issuer: issuer || '',
      year: year || '',
    })),
    projects: doc.projects.map(({ title, role, period, description }) => ({
      title: title || '',
      role: role || '',
      period: period || '',
      description: description || '',
    })),
    internships: doc.internships.map(({ role, company, location, period, description }) => ({
      role: role || '',
      company: company || '',
      location: location || '',
      period: period || '',
      description: description || '',
    })),
    volunteering: doc.volunteering.map(({ role, company, location, period, description }) => ({
      role: role || '',
      company: company || '',
      location: location || '',
      period: period || '',
      description: description || '',
    })),
    publications: [...doc.publications],
    achievements: [...doc.achievements],
    interests: [...doc.interests],
    references: doc.references || '',
  };
}

export type StructuredJsonValidationResult =
  | { ok: true; payload: ImportedStructuredCvPayload }
  | { ok: false; error: string };

/**
 * Validates and normalizes an arbitrary parsed JSON object into
 * ImportedStructuredCvPayload (strictly tolerant of optional empty rubrics).
 */
export function validateAndNormalizeStructuredJson(
  raw: unknown
): StructuredJsonValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      error: 'Le JSON doit être un objet contenant au minimum la clé "personal".',
    };
  }

  const parsed = raw as Record<string, unknown>;
  const personalRaw =
    parsed.personal && typeof parsed.personal === 'object' && !Array.isArray(parsed.personal)
      ? (parsed.personal as Record<string, unknown>)
      : null;

  if (!personalRaw) {
    return {
      ok: false,
      error: 'Clé "personal" manquante ou invalide dans le JSON.',
    };
  }

  const payload: ImportedStructuredCvPayload = {
    docTitle: safeStr(parsed.docTitle) || safeStr(personalRaw.fullName) || 'CV IA',
    personal: {
      fullName: safeStr(personalRaw.fullName),
      title: safeStr(personalRaw.title),
      email: safeStr(personalRaw.email),
      phone: safeStr(personalRaw.phone),
      location: safeStr(personalRaw.location),
      linkedin: safeStr(personalRaw.linkedin),
      website: safeStr(personalRaw.website),
      summary: safeStr(personalRaw.summary),
    },
    experiences: sanitizeExpList(parsed.experiences),
    education: Array.isArray(parsed.education)
      ? parsed.education
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            degree: safeStr(item.degree),
            school: safeStr(item.school),
            year: safeStr(item.year),
            details: safeStr(item.details),
          }))
          .filter((item) => item.degree || item.school)
      : [],
    skills: Array.isArray(parsed.skills)
      ? parsed.skills
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            name: safeStr(item.name),
            level: Math.min(5, Math.max(1, Math.round(Number(item.level) || 4))),
          }))
          .filter((item) => item.name)
      : [],
    languages: Array.isArray(parsed.languages)
      ? parsed.languages
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            name: safeStr(item.name),
            level: safeStr(item.level),
          }))
          .filter((item) => item.name)
      : [],
    certifications: Array.isArray(parsed.certifications)
      ? parsed.certifications
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            title: safeStr(item.title),
            issuer: safeStr(item.issuer),
            year: safeStr(item.year),
          }))
          .filter((item) => item.title || item.issuer)
      : [],
    projects: Array.isArray(parsed.projects)
      ? parsed.projects
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            title: safeStr(item.title),
            role: safeStr(item.role),
            period: safeStr(item.period),
            description: safeStr(item.description),
          }))
          .filter((item) => item.title || item.description)
      : [],
    internships: sanitizeExpList(parsed.internships),
    volunteering: sanitizeExpList(parsed.volunteering),
    publications: sanitizeStrList(parsed.publications),
    achievements: sanitizeStrList(parsed.achievements),
    interests: sanitizeStrList(parsed.interests),
    references: safeStr(parsed.references),
  };

  return { ok: true, payload };
}

export function parseStructuredJsonString(
  jsonText: string
): StructuredJsonValidationResult {
  try {
    const parsed = JSON.parse(jsonText);
    return validateAndNormalizeStructuredJson(parsed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'syntaxe invalide';
    return {
      ok: false,
      error: `JSON invalide : ${msg}`,
    };
  }
}

/**
 * Applies a validated ImportedStructuredCvPayload onto an existing CVDocument,
 * preserving templateId, accentOverride, photoDataUrl, and document ID.
 */
export function applyStructuredJsonToCv(
  prev: CVDocument,
  payload: ImportedStructuredCvPayload
): CVDocument {
  const stamp = Date.now().toString(36);
  const uid = (prefix: string, idx: number) => `${prefix}_${stamp}_${idx}`;

  const populatedSections: CVSectionKey[] = [];
  if (payload.personal.summary.trim()) populatedSections.push('profile');
  if (payload.experiences.length > 0) populatedSections.push('experiences');
  if (payload.education.length > 0) populatedSections.push('education');
  if (payload.skills.length > 0) populatedSections.push('skills');
  if (payload.languages.length > 0) populatedSections.push('languages');
  if (payload.certifications.length > 0) populatedSections.push('certifications');
  if (payload.projects.length > 0) populatedSections.push('projects');
  if (payload.internships.length > 0) populatedSections.push('internships');
  if (payload.volunteering.length > 0) populatedSections.push('volunteering');
  if (payload.achievements.length > 0) populatedSections.push('achievements');
  if (payload.publications.length > 0) populatedSections.push('publications');
  if (payload.interests.length > 0) populatedSections.push('interests');
  if (payload.references.trim()) populatedSections.push('references');

  const mergedOrder: CVSectionKey[] = [...prev.sectionOrder];
  for (const key of populatedSections) {
    if (!mergedOrder.includes(key)) {
      mergedOrder.push(key);
    }
  }
  const hiddenSections = prev.hiddenSections.filter(
    (key) => !populatedSections.includes(key)
  );

  return {
    ...prev,
    docTitle: payload.docTitle || prev.docTitle,
    updatedAt: new Date().toISOString(),
    personal: {
      ...prev.personal,
      fullName: payload.personal.fullName,
      title: payload.personal.title,
      email: payload.personal.email,
      phone: payload.personal.phone,
      location: payload.personal.location,
      linkedin: payload.personal.linkedin,
      website: payload.personal.website,
      summary: payload.personal.summary,
    },
    experiences: payload.experiences.map((item, idx) => ({ ...item, id: uid('exp', idx) })),
    education: payload.education.map((item, idx) => ({ ...item, id: uid('edu', idx) })),
    skills: payload.skills.map((item, idx) => ({ ...item, id: uid('sk', idx) })),
    languages: payload.languages.map((item, idx) => ({ ...item, id: uid('lang', idx) })),
    certifications: payload.certifications.map((item, idx) => ({ ...item, id: uid('cert', idx) })),
    projects: payload.projects.map((item, idx) => ({ ...item, id: uid('proj', idx) })),
    internships: payload.internships.map((item, idx) => ({ ...item, id: uid('intern', idx) })),
    volunteering: payload.volunteering.map((item, idx) => ({ ...item, id: uid('vol', idx) })),
    publications: [...payload.publications],
    achievements: [...payload.achievements],
    interests: [...payload.interests],
    references: payload.references,
    sectionOrder: mergedOrder,
    hiddenSections,
  };
}
