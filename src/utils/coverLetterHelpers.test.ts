import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLetterPreset,
  buildDefaultCoverLetter,
  computeLetterMetrics,
  formatLetterCityDate,
  formatLetterPlainText,
  syncSenderFromCv,
} from './coverLetterHelpers.ts';
import type { CVDocument } from '../types/wemantche.ts';

const sampleCv: CVDocument = {
  id: 'cv-test-1',
  docTitle: 'CV Ingénieur',
  templateId: 'jonathan-navy',
  accentOverride: '#1D4ED8',
  updatedAt: '2026-01-01T00:00:00.000Z',
  personal: {
    fullName: 'Amina Diallo',
    title: 'Directrice Technique Full-Stack',
    email: 'amina@exemple.bj',
    phone: '+229 97 00 11 22',
    location: 'Cotonou, Bénin',
    linkedin: 'linkedin.com/in/aminadiallo',
    website: '',
    summary: 'Experte architecture web et encadrement technique.',
  },
  experiences: [
    {
      id: 'exp-1',
      role: 'Lead Architecte Web',
      company: 'AfriTech',
      location: 'Cotonou',
      period: '2022 – Présent',
      description: 'Pilotage de 8 ingénieurs.',
    },
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'Master Génie Logiciel',
      school: 'UAC IFRI',
      year: '2018',
    },
  ],
  skills: [
    { id: 'sk-1', name: 'TypeScript', level: 5 },
    { id: 'sk-2', name: 'PostgreSQL', level: 4 },
  ],
  languages: [{ id: 'l-1', name: 'Français', level: 'C2' }],
  certifications: [],
  projects: [],
  internships: [],
  volunteering: [],
  publications: [],
  achievements: [],
  interests: [],
  references: '',
  sectionOrder: ['profile', 'experiences', 'education', 'skills', 'languages'],
  hiddenSections: [],
};

test('formatLetterCityDate formats French city and date including 1er', () => {
  const firstOfMonth = new Date(2026, 2, 1); // March 1, 2026
  assert.equal(formatLetterCityDate('Cotonou / Bénin', firstOfMonth), 'Cotonou, le 1er mars 2026');

  const regularDay = new Date(2026, 11, 18); // Dec 18, 2026
  assert.equal(formatLetterCityDate('', regularDay), 'Le 18 décembre 2026');
});

test('buildDefaultCoverLetter pre-fills sender, template and CV experience context', () => {
  const letter = buildDefaultCoverLetter(sampleCv, {
    id: 'lm-1',
    company: 'Banque Atlantique',
    role: 'Responsable Architecture SI',
    now: new Date(2026, 11, 18),
  });

  assert.equal(letter.id, 'lm-1');
  assert.equal(letter.linkedCvId, 'cv-test-1');
  assert.equal(letter.templateId, 'jonathan-navy');
  assert.equal(letter.accentOverride, '#1D4ED8');
  assert.equal(letter.sender.fullName, 'Amina Diallo');
  assert.equal(letter.recipient.company, 'Banque Atlantique');
  assert.equal(letter.meta.objectLine, 'Candidature au poste de Responsable Architecture SI');
  assert.match(letter.content.valuePitch, /Lead Architecte Web chez AfriTech/);
  assert.match(letter.content.companyFit, /TypeScript, PostgreSQL/);
});

test('syncSenderFromCv updates coordinates and style while keeping recipient and body intact', () => {
  const letter = buildDefaultCoverLetter(sampleCv, { company: 'Sèmè City', role: 'CTO' });
  const modifiedCv: CVDocument = {
    ...sampleCv,
    templateId: 'mathew-gold',
    accentOverride: '#C59B27',
    personal: {
      ...sampleCv.personal,
      fullName: 'Amina Diallo-Kone',
      phone: '+229 90 99 88 77',
    },
  };

  const synced = syncSenderFromCv(letter, modifiedCv);
  assert.equal(synced.sender.fullName, 'Amina Diallo-Kone');
  assert.equal(synced.sender.phone, '+229 90 99 88 77');
  assert.equal(synced.templateId, 'mathew-gold');
  assert.equal(synced.recipient.company, 'Sèmè City');
  assert.equal(synced.content.hook, letter.content.hook);
});

test('applyLetterPreset switches structure and updates object line accurately', () => {
  const base = buildDefaultCoverLetter(sampleCv, {
    company: 'MTN Bénin',
    role: 'Architecte Cloud',
  });

  const spontaneous = applyLetterPreset(base, 'candidature-spontanee', sampleCv);
  assert.equal(spontaneous.tone, 'percutant');
  assert.match(spontaneous.meta.objectLine, /Candidature spontanée — Architecte Cloud/);
  assert.match(spontaneous.content.hook, /MTN Bénin/);

  const junior = applyLetterPreset(base, 'stage-premier-emploi', sampleCv);
  assert.equal(junior.tone, 'academique');
  assert.match(junior.content.valuePitch, /Master Génie Logiciel/);
});

test('computeLetterMetrics and formatLetterPlainText produce accurate diagnostics and exportable text', () => {
  const letter = buildDefaultCoverLetter(sampleCv, { company: 'Sobebra', role: 'Lead Dev' });
  const metrics = computeLetterMetrics(letter);
  assert.equal(metrics.pct, 100);
  assert.ok(metrics.wordCount > 80);
  assert.equal(metrics.fitsSingleA4, true);

  const plain = formatLetterPlainText(letter);
  assert.match(plain, /Amina Diallo/);
  assert.match(plain, /Objet : Candidature au poste de Lead Dev/);
  assert.match(plain, /Madame, Monsieur,/);
});
