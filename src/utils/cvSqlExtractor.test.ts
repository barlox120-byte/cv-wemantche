import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractCvFromJsonText,
  extractCvFromPlainText,
  extractCvFromSqlText,
  extractCvWithoutAi,
  generateCvInsertSql,
} from './cvSqlExtractor.ts';

test('extractCvFromPlainText parses French CV sections without AI', () => {
  const sample = `
    Amina Dossou
    Chef de Projet Digital
    Cotonou, Bénin
    amina.dossou@example.com
    +229 97 12 34 56
    https://linkedin.com/in/amina-dossou

    PROFIL
    Professionnelle agile avec 6 ans d'expérience en gestion de produits numériques.

    EXPÉRIENCES PROFESSIONNELLES
    Chef de Projet Digital – Wemantche Tech | 2022 – Présent
    - Pilotage de 12 lancements web et mobile
    - Coordination d'une équipe de 8 personnes

    Chargée Marketing Digital – Studio Cotonou | 2019 – 2022
    - Croissance organique de +140%

    FORMATION
    Master Management Digital – Université d'Abomey-Calavi (2019)
    Licence Informatique – EPAC (2017)

    COMPÉTENCES
    Gestion de projet (Expert), SQL, Figma, React, Excel (Avancé)

    LANGUES
    Français (Natif), Anglais (C1)

    CERTIFICATIONS
    PMP – PMI (2023)

    CENTRES D'INTÉRÊT
    Photographie, Lecture, Course à pied
  `;

  const res = extractCvFromPlainText(sample, 'amina.txt');
  assert.equal(res.mode, 'text-rules');
  assert.equal(res.structuredCv.personal.fullName, 'Amina Dossou');
  assert.equal(res.structuredCv.personal.title, 'Chef de Projet Digital');
  assert.equal(res.structuredCv.personal.email, 'amina.dossou@example.com');
  assert.equal(res.structuredCv.personal.phone, '+229 97 12 34 56');
  assert.equal(res.structuredCv.personal.linkedin, 'https://linkedin.com/in/amina-dossou');
  assert.ok(res.structuredCv.personal.summary.includes('6 ans'));
  assert.equal(res.structuredCv.experiences.length, 2);
  assert.equal(res.structuredCv.experiences[0].role, 'Chef de Projet Digital');
  assert.equal(res.structuredCv.education.length, 2);
  assert.ok(res.structuredCv.skills.some((s) => s.name.toLowerCase() === 'sql'));
  assert.equal(res.structuredCv.languages.length, 2);
  assert.equal(res.structuredCv.certifications.length, 1);
  assert.equal(res.structuredCv.interests.length, 3);
});

test('extractCvFromSqlText parses native cv_documents INSERT statement safely', () => {
  const sql = `
    -- Export CV
    INSERT INTO cv_documents (
      id, doc_title, personal, experiences, skills, languages
    ) VALUES (
      'cv_1',
      'CV — Jean Kofi',
      '{"fullName":"Jean Kofi","title":"Développeur Full-Stack","email":"jean@kofi.dev","phone":"+229 96 00 11 22"}'::jsonb,
      '[{"role":"Lead Dev","company":"FinTech BJ","period":"2021 - 2025","description":"API Node.js & PostgreSQL"}]'::jsonb,
      '[{"name":"PostgreSQL","level":5},{"name":"TypeScript","level":5}]'::jsonb,
      '[{"name":"Français","level":"Natif"}]'::jsonb
    );
  `;

  const res = extractCvFromSqlText(sql);
  assert.equal(res.mode, 'sql-insert');
  assert.deepEqual(res.detectedTables, ['cv_documents']);
  assert.equal(res.structuredCv.personal.fullName, 'Jean Kofi');
  assert.equal(res.structuredCv.experiences.length, 1);
  assert.equal(res.structuredCv.skills.length, 2);
  assert.equal(res.structuredCv.languages[0].name, 'Français');
});

test('extractCvFromSqlText parses multi-table relational SQL and ignores destructive statements', () => {
  const sql = `
    DROP TABLE cv_documents;
    INSERT INTO candidates (first_name, last_name, title, email, city)
    VALUES ('Brice', 'O''Connor', 'Analyste Data', 'brice@example.org', 'Dakar');

    INSERT INTO experiences (role, company, start_date, end_date, description) VALUES
      ('Data Analyst', 'Orange SN', '2022', '2025', 'Tableaux de bord SQL'),
      ('Assistant BI', 'Sonatel', '2020', '2022', 'Reporting mensuel');

    INSERT INTO skills (name, level) VALUES ('SQL', 5), ('Python', 4);
    INSERT INTO education (degree, school, year) VALUES ('Master Data Science', 'UCAD', '2020');
  `;

  const res = extractCvWithoutAi(sql, 'dump.sql');
  assert.equal(res.mode, 'sql-insert');
  assert.equal(res.structuredCv.personal.fullName, "Brice O'Connor");
  assert.equal(res.structuredCv.personal.location, 'Dakar');
  assert.equal(res.structuredCv.experiences.length, 2);
  assert.equal(res.structuredCv.skills.length, 2);
  assert.equal(res.structuredCv.education.length, 1);
});

test('extractCvFromJsonText and generateCvInsertSql round-trip cleanly', () => {
  const json = JSON.stringify({
    personal: {
      fullName: "Marc L'Hôte",
      title: 'Architecte SQL',
      email: 'marc@example.com',
    },
    skills: ['PostgreSQL', 'Drizzle ORM'],
  });
  const res = extractCvFromJsonText(json);
  assert.equal(res.mode, 'json');
  assert.equal(res.structuredCv.skills.length, 2);

  const generated = generateCvInsertSql(res.structuredCv);
  assert.ok(generated.includes("Marc L''Hôte"));
  const roundTrip = extractCvFromSqlText(generated);
  assert.equal(roundTrip.structuredCv.personal.fullName, "Marc L'Hôte");
  assert.equal(roundTrip.structuredCv.skills.length, 2);
});
