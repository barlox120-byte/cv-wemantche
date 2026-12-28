import type { CVDocument } from '../types/wemantche';

export const safeTrim = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

export const safeLen = (value: unknown): number =>
  Array.isArray(value) ? value.length : 0;

export const CV_COMPLETENESS_TOTAL_CHECKS = 9;

export function getCvCompletenessDetails(doc?: CVDocument | null): {
  pct: number;
  passed: number;
  total: number;
} {
  if (!doc) {
    return { pct: 0, passed: 0, total: CV_COMPLETENESS_TOTAL_CHECKS };
  }
  const personal = doc.personal;
  const checks = [
    Boolean(safeTrim(personal?.fullName)),
    Boolean(safeTrim(personal?.title)),
    Boolean(safeTrim(personal?.email)),
    Boolean(safeTrim(personal?.phone) || safeTrim(personal?.location)),
    safeTrim(personal?.summary).length >= 30,
    safeLen(doc.experiences) >= 1,
    safeLen(doc.education) >= 1,
    safeLen(doc.skills) >= 3,
    safeLen(doc.languages) >= 1,
  ];
  const passed = checks.filter(Boolean).length;
  const pct = Math.round((passed / checks.length) * 100);
  return { pct, passed, total: checks.length };
}

export function computeCvCompleteness(doc?: CVDocument | null): number {
  return getCvCompletenessDetails(doc).pct;
}
