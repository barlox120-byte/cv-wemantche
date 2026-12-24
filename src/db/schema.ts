import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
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
    isSuspended: boolean('is_suspended').notNull().default(false),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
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

export const fedapayPayments = pgTable(
  'fedapay_payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    fedapayTxId: text('fedapay_tx_id').notNull(),
    packId: text('pack_id').notNull(),
    credits: integer('credits').notNull(),
    amountXof: integer('amount_xof').notNull(),
    currency: text('currency').notNull().default('XOF'),
    status: text('status').notNull().default('pending'),
    paymentMode: text('payment_mode'),
    checkoutUrl: text('checkout_url'),
    creditedTxId: text('credited_tx_id'),
    failureReason: text('failure_reason'),
    rawMetadata: jsonb('raw_metadata').$type<Record<string, unknown>>().notNull().default({}),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('fedapay_payments_tx_id_unique_idx').on(table.fedapayTxId),
    index('fedapay_payments_user_created_idx').on(table.userId, table.createdAt),
    index('fedapay_payments_status_idx').on(table.status),
  ]
);

export const aiUsageLogs = pgTable(
  'ai_usage_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    actionType: text('action_type').notNull(),
    studio: text('studio').notNull().default('Studio'),
    creditsSpent: integer('credits_spent').notNull().default(0),
    label: text('label').notNull(),
    cvId: text('cv_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('ai_usage_logs_user_created_idx').on(table.userId, table.createdAt)]
);

export const onlineCvs = pgTable(
  'online_cvs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    cvId: text('cv_id')
      .references(() => cvDocuments.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    isPublic: boolean('is_public').notNull().default(true),
    showContact: boolean('show_contact').notNull().default(true),
    allowPdfDownload: boolean('allow_pdf_download').notNull().default(true),
    isOpenToWork: boolean('is_open_to_work').notNull().default(false),
    availabilityStatus: text('availability_status')
      .$type<'immediate' | 'under_1_month' | 'listening' | 'mission'>()
      .notNull()
      .default('immediate'),
    preferredWorkModes: jsonb('preferred_work_modes')
      .$type<Array<'onsite' | 'hybrid' | 'remote'>>()
      .notNull()
      .default([]),
    experienceYears: integer('experience_years'),
    targetSector: text('target_sector'),
    salaryExpectation: text('salary_expectation'),
    snapshot: jsonb('snapshot').$type<CVDocument>().notNull(),
    viewsCount: integer('views_count').notNull().default(0),
    lastViewedAt: timestamp('last_viewed_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('online_cvs_slug_unique_idx').on(table.slug),
    uniqueIndex('online_cvs_cv_id_unique_idx').on(table.cvId),
    index('online_cvs_user_updated_idx').on(table.userId, table.updatedAt),
    index('online_cvs_directory_idx').on(table.isPublic, table.isOpenToWork, table.updatedAt),
  ]
);

export const onlineCvViews = pgTable(
  'online_cv_views',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    onlineCvId: uuid('online_cv_id')
      .references(() => onlineCvs.id, { onDelete: 'cascade' })
      .notNull(),
    referrer: text('referrer'),
    source: text('source').notNull().default('direct'),
    deviceType: text('device_type').notNull().default('desktop'),
    viewedAt: timestamp('viewed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('online_cv_views_cv_viewed_idx').on(table.onlineCvId, table.viewedAt)]
);

export const onlineCvMessages = pgTable(
  'online_cv_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    onlineCvId: uuid('online_cv_id')
      .references(() => onlineCvs.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    senderName: text('sender_name').notNull(),
    senderEmail: text('sender_email').notNull(),
    company: text('company'),
    subject: text('subject'),
    message: text('message').notNull(),
    isRead: boolean('is_read').notNull().default(false),
    ipHash: text('ip_hash'),
    source: text('source').notNull().default('web'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('online_cv_messages_user_created_idx').on(table.userId, table.createdAt),
    index('online_cv_messages_cv_created_idx').on(table.onlineCvId, table.createdAt),
  ]
);

export const onlineCvEvents = pgTable(
  'online_cv_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    onlineCvId: uuid('online_cv_id')
      .references(() => onlineCvs.id, { onDelete: 'cascade' })
      .notNull(),
    eventType: text('event_type').notNull(),
    targetLabel: text('target_label'),
    source: text('source').notNull().default('direct'),
    deviceType: text('device_type').notNull().default('desktop'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('online_cv_events_cv_created_idx').on(table.onlineCvId, table.createdAt)]
);

export type McpTokenScope =
  | 'suite:read'
  | 'suite:write'
  | 'portfolio:read'
  | 'portfolio:write';

export const mcpApiTokens = pgTable(
  'mcp_api_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    tokenPrefix: text('token_prefix').notNull(),
    tokenHash: text('token_hash').notNull(),
    scopes: jsonb('scopes')
      .$type<McpTokenScope[]>()
      .notNull()
      .default(['suite:read', 'suite:write', 'portfolio:read', 'portfolio:write']),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('mcp_api_tokens_hash_unique_idx').on(table.tokenHash),
    index('mcp_api_tokens_user_created_idx').on(table.userId, table.createdAt),
    index('mcp_api_tokens_expires_idx').on(table.expiresAt),
  ]
);

export const mcpOauthUsedJtis = pgTable(
  'mcp_oauth_used_jtis',
  {
    jtiHash: text('jti_hash').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('mcp_oauth_used_jtis_expires_idx').on(table.expiresAt)]
);

export const portfolioRevisions = pgTable(
  'portfolio_revisions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    onlineCvId: uuid('online_cv_id')
      .references(() => onlineCvs.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    tokenId: uuid('token_id').references(() => mcpApiTokens.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    summary: text('summary').notNull(),
    previousSnapshot: jsonb('previous_snapshot').$type<CVDocument>().notNull(),
    previousMeta: jsonb('previous_meta')
      .$type<{
        slug: string;
        title: string;
        isPublic: boolean;
        showContact: boolean;
        allowPdfDownload: boolean;
      }>()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('portfolio_revisions_user_created_idx').on(table.userId, table.createdAt),
    index('portfolio_revisions_online_cv_created_idx').on(table.onlineCvId, table.createdAt),
  ]
);

export const usersRelations = relations(users, ({ many }) => ({
  cvDocuments: many(cvDocuments),
  coverLetters: many(coverLetters),
  creditTransactions: many(creditTransactions),
  jobApplications: many(jobApplications),
  atsAnalyses: many(atsAnalyses),
  fedapayPayments: many(fedapayPayments),
  aiUsageLogs: many(aiUsageLogs),
  onlineCvs: many(onlineCvs),
  mcpApiTokens: many(mcpApiTokens),
  portfolioRevisions: many(portfolioRevisions),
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

export const adminAuditLogs = pgTable(
  'admin_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminUserId: uuid('admin_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('admin_audit_logs_created_idx').on(table.createdAt),
    index('admin_audit_logs_admin_idx').on(table.adminUserId, table.createdAt),
  ]
);

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type EmailOtpCodeRow = typeof emailOtpCodes.$inferSelect;
export type CvDocumentRow = typeof cvDocuments.$inferSelect;
export type NewCvDocumentRow = typeof cvDocuments.$inferInsert;
export type CoverLetterRow = typeof coverLetters.$inferSelect;
export type CreditTransactionRow = typeof creditTransactions.$inferSelect;
export type JobApplicationRow = typeof jobApplications.$inferSelect;
export type AtsAnalysisRow = typeof atsAnalyses.$inferSelect;
export type FedapayPaymentRow = typeof fedapayPayments.$inferSelect;
export type AiUsageLogRow = typeof aiUsageLogs.$inferSelect;
export type OnlineCvRow = typeof onlineCvs.$inferSelect;
export type OnlineCvViewRow = typeof onlineCvViews.$inferSelect;
export type OnlineCvMessageRow = typeof onlineCvMessages.$inferSelect;
export type OnlineCvEventRow = typeof onlineCvEvents.$inferSelect;
export type McpApiTokenRow = typeof mcpApiTokens.$inferSelect;
export type PortfolioRevisionRow = typeof portfolioRevisions.$inferSelect;
export const cvTemplatePrices = pgTable('cv_template_prices', {
  templateId: text('template_id').primaryKey(),
  priceCredits: integer('price_credits').notNull().default(0),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const userUnlockedTemplates = pgTable(
  'user_unlocked_templates',
  {
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    templateId: text('template_id').notNull(),
    priceCredits: integer('price_credits').notNull().default(0),
    transactionId: text('transaction_id'),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.templateId] }),
    index('user_unlocked_templates_user_idx').on(table.userId, table.unlockedAt),
  ]
);

export const aiActionPrices = pgTable('ai_action_prices', {
  actionKey: text('action_key').primaryKey(),
  priceCredits: integer('price_credits').notNull().default(0),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const subscriptionPlans = pgTable('subscription_plans', {
  planKey: text('plan_key').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  priceXof: integer('price_xof').notNull().default(0),
  durationDays: integer('duration_days').notNull().default(30),
  includesAi: boolean('includes_ai').notNull().default(false),
  includesOnlineCv: boolean('includes_online_cv').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const userSubscriptions = pgTable(
  'user_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    planKey: text('plan_key')
      .references(() => subscriptionPlans.planKey)
      .notNull(),
    status: text('status').$type<'active' | 'expired' | 'revoked'>().notNull().default('active'),
    priceXof: integer('price_xof').notNull().default(0),
    startsAt: timestamp('starts_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    fedapayTxId: text('fedapay_tx_id'),
    grantedBy: uuid('granted_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('user_subscriptions_user_idx').on(table.userId, table.expiresAt),
    index('user_subscriptions_status_expires_idx').on(table.status, table.expiresAt),
  ]
);

export const userCvDownloadQuotas = pgTable(
  'user_cv_download_quotas',
  {
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    templateId: text('template_id').notNull(),
    downloadsCount: integer('downloads_count').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.templateId] }),
    index('user_cv_download_quotas_user_idx').on(table.userId),
  ]
);

export type AdminAuditLogRow = typeof adminAuditLogs.$inferSelect;
export type CvTemplatePriceRow = typeof cvTemplatePrices.$inferSelect;
export type UserUnlockedTemplateRow = typeof userUnlockedTemplates.$inferSelect;
export type AiActionPriceRow = typeof aiActionPrices.$inferSelect;
export type SubscriptionPlanRow = typeof subscriptionPlans.$inferSelect;
export type UserSubscriptionRow = typeof userSubscriptions.$inferSelect;
export type UserCvDownloadQuotaRow = typeof userCvDownloadQuotas.$inferSelect;
