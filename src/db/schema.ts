import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type {
  CVCertification,
  CVDocument,
  CVEducation,
  CVExperience,
  CVLanguage,
  CVProject,
  CVSectionKey,
  CVSkill,
  CoverLetterDocument,
  CoverLetterStyle,
  CoverLetterTone,
  CreditTransaction,
  JobApplicationStatus,
} from '../types/wemantche.ts';

export type AtsResultPayload = {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missingKeywords: string[];
  recommendations: string[];
};

export type EmailOtpPurpose = 'signup' | 'reset';

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    username: text('username'),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    role: text('role').$type<'utilisateur' | 'administrateur'>().notNull().default('utilisateur'),
    favoriteTemplateIds: jsonb('favorite_template_ids')
      .$type<string[]>()
      .notNull()
      .default(['mathew-gold', 'jonathan-navy', 'crimson-tabs']),
    activeCvId: text('active_cv_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('users_email_unique_idx').on(table.email),
    uniqueIndex('users_username_unique_idx').on(table.username),
  ]
);

export const emailOtpCodes = pgTable(
  'email_otp_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    purpose: text('purpose').$type<EmailOtpPurpose>().notNull().default('signup'),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('email_otp_lookup_idx').on(table.email, table.purpose, table.createdAt),
  ]
);

export const cvDocuments = pgTable(
  'cv_documents',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    docTitle: text('doc_title').notNull(),
    templateId: text('template_id').notNull(),
    accentOverride: text('accent_override'),
    personal: jsonb('personal').$type<CVDocument['personal']>().notNull(),
    experiences: jsonb('experiences').$type<CVExperience[]>().notNull().default([]),
    education: jsonb('education').$type<CVEducation[]>().notNull().default([]),
    skills: jsonb('skills').$type<CVSkill[]>().notNull().default([]),
    languages: jsonb('languages').$type<CVLanguage[]>().notNull().default([]),
    certifications: jsonb('certifications').$type<CVCertification[]>().notNull().default([]),
    projects: jsonb('projects').$type<CVProject[]>().notNull().default([]),
    internships: jsonb('internships').$type<CVExperience[]>().notNull().default([]),
    volunteering: jsonb('volunteering').$type<CVExperience[]>().notNull().default([]),
    publications: jsonb('publications').$type<string[]>().notNull().default([]),
    achievements: jsonb('achievements').$type<string[]>().notNull().default([]),
    interests: jsonb('interests').$type<string[]>().notNull().default([]),
    referencesText: text('references_text').notNull().default(''),
    sectionOrder: jsonb('section_order').$type<CVSectionKey[]>().notNull(),
    hiddenSections: jsonb('hidden_sections').$type<CVSectionKey[]>().notNull().default([]),
    searchText: text('search_text').notNull().default(''),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('cv_docs_user_updated_idx').on(table.userId, table.updatedAt),
    index('cv_docs_personal_gin_idx').using('gin', table.personal),
    index('cv_docs_skills_gin_idx').using('gin', table.skills),
    index('cv_docs_fts_gin_idx').using(
      'gin',
      sql`to_tsvector('french', coalesce(${table.docTitle}, '') || ' ' || coalesce(${table.searchText}, ''))`
    ),
  ]
);

export const creditTransactions = pgTable(
  'credit_transactions',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    type: text('type').$type<CreditTransaction['type']>().notNull(),
    amount: integer('amount').notNull(),
    label: text('label').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('credit_tx_user_created_idx').on(table.userId, table.createdAt)]
);

export const jobApplications = pgTable(
  'job_applications',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    cvId: text('cv_id').notNull(),
    company: text('company').notNull(),
    role: text('role').notNull(),
    location: text('location'),
    salary: text('salary'),
    status: text('status').$type<JobApplicationStatus>().notNull().default('todo'),
    appliedAt: text('applied_at').notNull(),
    jobUrl: text('job_url'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('job_apps_user_status_idx').on(table.userId, table.status),
    index('job_apps_fts_gin_idx').using(
      'gin',
      sql`to_tsvector('french', coalesce(${table.company}, '') || ' ' || coalesce(${table.role}, '') || ' ' || coalesce(${table.notes}, ''))`
    ),
  ]
);

export const atsAnalyses = pgTable(
  'ats_analyses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    cvId: text('cv_id').notNull(),
    atsScore: integer('ats_score').notNull(),
    jobExcerpt: text('job_excerpt').notNull(),
    result: jsonb('result').$type<AtsResultPayload>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('ats_analyses_user_created_idx').on(table.userId, table.createdAt)]
);

export const coverLetters = pgTable(
  'cover_letters',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    docTitle: text('doc_title').notNull(),
    linkedCvId: text('linked_cv_id').notNull().default(''),
    templateId: text('template_id').notNull().default('mathew-gold'),
    accentOverride: text('accent_override'),
    layoutStyle: text('layout_style').$type<CoverLetterStyle>().notNull().default('assorti-cv'),
    tone: text('tone').$type<CoverLetterTone>().notNull().default('moderne'),
    sender: jsonb('sender').$type<CoverLetterDocument['sender']>().notNull(),
    recipient: jsonb('recipient').$type<CoverLetterDocument['recipient']>().notNull(),
    meta: jsonb('meta').$type<CoverLetterDocument['meta']>().notNull(),
    content: jsonb('content').$type<CoverLetterDocument['content']>().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('cover_letters_user_updated_idx').on(table.userId, table.updatedAt)]
);

export const usersRelations = relations(users, ({ many }) => ({
  cvDocuments: many(cvDocuments),
  coverLetters: many(coverLetters),
  creditTransactions: many(creditTransactions),
  jobApplications: many(jobApplications),
  atsAnalyses: many(atsAnalyses),
}));

export const cvDocumentsRelations = relations(cvDocuments, ({ one }) => ({
  owner: one(users, {
    fields: [cvDocuments.userId],
    references: [users.id],
  }),
}));

export const coverLettersRelations = relations(coverLetters, ({ one }) => ({
  owner: one(users, {
    fields: [coverLetters.userId],
    references: [users.id],
  }),
}));

export const creditTransactionsRelations = relations(creditTransactions, ({ one }) => ({
  owner: one(users, {
    fields: [creditTransactions.userId],
    references: [users.id],
  }),
}));

export const jobApplicationsRelations = relations(jobApplications, ({ one }) => ({
  owner: one(users, {
    fields: [jobApplications.userId],
    references: [users.id],
  }),
}));

export const atsAnalysesRelations = relations(atsAnalyses, ({ one }) => ({
  owner: one(users, {
    fields: [atsAnalyses.userId],
    references: [users.id],
  }),
}));

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type EmailOtpCodeRow = typeof emailOtpCodes.$inferSelect;
export type CvDocumentRow = typeof cvDocuments.$inferSelect;
export type NewCvDocumentRow = typeof cvDocuments.$inferInsert;
export type CoverLetterRow = typeof coverLetters.$inferSelect;
export type CreditTransactionRow = typeof creditTransactions.$inferSelect;
export type JobApplicationRow = typeof jobApplications.$inferSelect;
export type AtsAnalysisRow = typeof atsAnalyses.$inferSelect;
