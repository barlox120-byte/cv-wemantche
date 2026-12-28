import crypto from 'crypto';
import { and, desc, eq, gte, ilike, isNull, or, sql } from 'drizzle-orm';
import type { WemantcheDatabase } from './index.ts';
import {
  aiUsageLogs,
  atsAnalyses,
  coverLetters,
  creditTransactions,
  cvDocuments,
  emailOtpCodes,
  fedapayPayments,
  jobApplications,
  mcpApiTokens,
  onlineCvEvents,
  onlineCvMessages,
  onlineCvViews,
  onlineCvs,
  portfolioRevisions,
  userCvDownloadQuotas,
  users,
  type AtsResultPayload,
  type CoverLetterRow,
  type CvDocumentRow,
  type EmailOtpPurpose,
  type FedapayPaymentRow,
  type JobApplicationRow,
  type McpApiTokenRow,
  type OnlineCvRow,
} from './schema.ts';
import type {
  CVDocument,
  CoverLetterDocument,
  CreditTransaction,
  FedapayPaymentRecord,
  JobApplication,
  JobApplicationStatus,
  McpTokenRecord,
  McpTokenScope,
  OnlineCvAnalytics,
  OnlineCvEventType,
  OnlineCvMessageRecord,
  OnlineCVRecord,
  PortfolioRevisionDetailRecord,
  PortfolioRevisionRecord,
  PublicOnlineCVPayload,
  TalentAvailabilityStatus,
  TalentDirectoryResponse,
  TalentWorkMode,
  UserAccount,
} from '../types/wemantche.ts';
import {
  buildPublicTalentProfile,
  matchesTalentFilters,
  normalizeAvailabilityStatus,
  normalizeExperienceYears,
  normalizeWorkModes,
  sanitizeOptionalText,
  sortTalentProfiles,
  type TalentFilterParams,
} from '../utils/talentDirectory.ts';
import { classifyTrafficSource } from '../utils/portfolioNavbar.ts';
import {
  MAX_DOWNLOADS_PER_TEMPLATE,
  MAX_TOTAL_CV_DOWNLOADS,
  canDownloadWithQuota,
  type CvDownloadQuotaMap,
  type CvDownloadQuotaStatus,
} from '../utils/cvDownloadQuotas.ts';

export class InsufficientCreditsError extends Error {
  constructor(message = 'Solde de crédits insuffisant.') {
    super(message);
    this.name = 'InsufficientCreditsError';
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class OtpError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'OtpError';
    this.statusCode = statusCode;
  }
}

function buildCvSearchText(doc: CVDocument): string {
  const parts: string[] = [
    doc.docTitle,
    doc.personal.fullName,
    doc.personal.title,
    doc.personal.location,
    doc.personal.summary,
    ...doc.skills.map((s) => s.name),
    ...doc.experiences.map((e) => `${e.role} ${e.company} ${e.description}`),
    ...doc.education.map((ed) => `${ed.degree} ${ed.school}`),
    ...doc.certifications.map((c) => `${c.title} ${c.issuer}`),
    ...doc.projects.map((p) => `${p.title} ${p.description}`),
  ];
  return parts
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join(' ')
    .slice(0, 12000);
}

export function mapRowToCvDocument(row: CvDocumentRow): CVDocument {
  return {
    id: row.id,
    docTitle: row.docTitle,
    templateId: row.templateId,
    accentOverride: row.accentOverride ?? undefined,
    updatedAt: row.updatedAt.toISOString(),
    personal: row.personal,
    experiences: row.experiences,
    education: row.education,
    skills: row.skills,
    languages: row.languages,
    certifications: row.certifications,
    projects: row.projects,
    internships: row.internships,
    volunteering: row.volunteering,
    publications: row.publications,
    achievements: row.achievements,
    interests: row.interests,
    references: row.referencesText,
    sectionOrder: row.sectionOrder,
    hiddenSections: row.hiddenSections,
  };
}

export function mapRowToApplication(row: JobApplicationRow): JobApplication {
  return {
    id: row.id,
    cvId: row.cvId,
    company: row.company,
    role: row.role,
    location: row.location ?? undefined,
    salary: row.salary ?? undefined,
    status: row.status,
    appliedAt: row.appliedAt,
    jobUrl: row.jobUrl ?? undefined,
    notes: row.notes ?? undefined,
  };
}

export function mapRowToCoverLetter(row: CoverLetterRow): CoverLetterDocument {
  return {
    id: row.id,
    docTitle: row.docTitle,
    linkedCvId: row.linkedCvId,
    templateId: row.templateId,
    accentOverride: row.accentOverride ?? undefined,
    layoutStyle: row.layoutStyle,
    tone: row.tone,
    updatedAt: row.updatedAt.toISOString(),
    sender: row.sender,
    recipient: row.recipient,
    meta: row.meta,
    content: row.content,
  };
}

export async function registerUserWithWelcomeCredits(
  db: WemantcheDatabase,
  input: {
    email: string;
    username?: string;
    fullName: string;
    passwordHash: string;
    initialCv?: CVDocument;
  }
): Promise<{
  user: UserAccount;
  welcomeTransaction: CreditTransaction;
  initialCv?: CVDocument;
}> {
  try {
    return await db.transaction(async (tx) => {
      const normalizedEmail = input.email.trim().toLowerCase();
      const normalizedUsername = input.username?.trim() || null;

      const existingEmail = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (existingEmail.length > 0) {
        throw new ConflictError('Un compte existe déjà avec cette adresse e-mail.');
      }

      if (normalizedUsername) {
        const existingUsername = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.username, normalizedUsername))
          .limit(1);

        if (existingUsername.length > 0) {
          throw new ConflictError('Cet identifiant est déjà utilisé par un autre compte.');
        }
      }

      const [created] = await tx
        .insert(users)
        .values({
          email: normalizedEmail,
          username: normalizedUsername,
          fullName: input.fullName.trim(),
          passwordHash: input.passwordHash,
          emailVerified: true,
          role: 'utilisateur',
          activeCvId: null,
        })
        .returning();

      const txId = `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const [welcomeTxRow] = await tx
        .insert(creditTransactions)
        .values({
          id: txId,
          userId: created.id,
          type: 'credit.signup',
          amount: 50,
          label: 'Crédits de bienvenue (inscription)',
          balanceAfter: 50,
        })
        .returning();

      let savedInitialCv: CVDocument | undefined;

      if (input.initialCv) {
        const scopedCvId = `cv_${created.id.slice(0, 8)}_${Date.now().toString(36)}`;
        const cvToSave: CVDocument = {
          ...input.initialCv,
          id: scopedCvId,
        };

        const [cvRow] = await tx
          .insert(cvDocuments)
          .values({
            id: cvToSave.id,
            userId: created.id,
            docTitle: cvToSave.docTitle,
            templateId: cvToSave.templateId,
            accentOverride: cvToSave.accentOverride ?? null,
            personal: cvToSave.personal,
            experiences: cvToSave.experiences,
            education: cvToSave.education,
            skills: cvToSave.skills,
            languages: cvToSave.languages,
            certifications: cvToSave.certifications,
            projects: cvToSave.projects,
            internships: cvToSave.internships,
            volunteering: cvToSave.volunteering,
            publications: cvToSave.publications,
            achievements: cvToSave.achievements,
            interests: cvToSave.interests,
            referencesText: cvToSave.references || '',
            sectionOrder: cvToSave.sectionOrder,
            hiddenSections: cvToSave.hiddenSections,
            searchText: buildCvSearchText(cvToSave),
          })
          .returning();

        await tx
          .update(users)
          .set({ activeCvId: cvRow.id })
          .where(eq(users.id, created.id));

        savedInitialCv = mapRowToCvDocument(cvRow);
      }

      return {
        user: {
          id: created.id,
          fullName: created.fullName,
          email: created.email,
          role: created.role,
          createdAt: created.createdAt.toISOString(),
        },
        welcomeTransaction: {
          id: welcomeTxRow.id,
          type: welcomeTxRow.type,
          amount: welcomeTxRow.amount,
          label: welcomeTxRow.label,
          createdAt: welcomeTxRow.createdAt.toISOString(),
          balanceAfter: welcomeTxRow.balanceAfter,
        },
        initialCv: savedInitialCv,
      };
    });
  } catch (error: any) {
    if (error instanceof ConflictError) throw error;
    if (error?.code === '23505') {
      throw new ConflictError('Un compte utilise déjà cet e-mail ou cet identifiant.');
    }
    console.error('Database user registration error:', error);
    throw new Error('Impossible de créer le compte en base de données.', { cause: error });
  }
}

export async function findUserByEmail(db: WemantcheDatabase, email: string) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database user lookup error:', error);
    throw new Error('Erreur lors de la lecture du compte utilisateur.', { cause: error });
  }
}

export async function findUserById(db: WemantcheDatabase, userId: string) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database user lookup by id error:', error);
    throw new Error('Erreur lors de la lecture du compte utilisateur.', { cause: error });
  }
}

export async function checkRegistrationAvailability(
  db: WemantcheDatabase,
  email: string,
  username?: string
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUsername = username?.trim() || null;

  const existingEmail = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existingEmail.length > 0) {
    throw new ConflictError('Un compte existe déjà avec cette adresse e-mail.');
  }

  if (normalizedUsername) {
    const existingUsername = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, normalizedUsername))
      .limit(1);

    if (existingUsername.length > 0) {
      throw new ConflictError('Cet identifiant est déjà utilisé par un autre compte.');
    }
  }
}

export async function createEmailOtpRecord(
  db: WemantcheDatabase,
  input: {
    email: string;
    purpose: EmailOtpPurpose;
    codeHash: string;
    ttlMinutes?: number;
    cooldownSeconds?: number;
  }
): Promise<void> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const ttlMinutes = input.ttlMinutes ?? 10;
  const cooldownSeconds = input.cooldownSeconds ?? 45;

  const outcome = await db.transaction(async (tx) => {
    const latestRows = await tx
      .select()
      .from(emailOtpCodes)
      .where(
        and(
          eq(emailOtpCodes.email, normalizedEmail),
          eq(emailOtpCodes.purpose, input.purpose),
          isNull(emailOtpCodes.consumedAt)
        )
      )
      .orderBy(desc(emailOtpCodes.createdAt))
      .limit(1);

    const latest = latestRows[0];
    if (latest) {
      const elapsedMs = Date.now() - latest.createdAt.getTime();
      const cooldownMs = cooldownSeconds * 1000;
      if (elapsedMs < cooldownMs) {
        const remaining = Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000));
        return {
          ok: false as const,
          message: `Veuillez patienter ${remaining} s avant de demander un nouveau code.`,
          statusCode: 429,
        };
      }
    }

    const now = new Date();
    await tx
      .update(emailOtpCodes)
      .set({ consumedAt: now })
      .where(
        and(
          eq(emailOtpCodes.email, normalizedEmail),
          eq(emailOtpCodes.purpose, input.purpose),
          isNull(emailOtpCodes.consumedAt)
        )
      );

    await tx.insert(emailOtpCodes).values({
      email: normalizedEmail,
      purpose: input.purpose,
      codeHash: input.codeHash,
      attempts: 0,
      expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
    });

    return { ok: true as const };
  });

  if (!outcome.ok) {
    throw new OtpError(outcome.message, outcome.statusCode);
  }
}

export async function verifyAndConsumeEmailOtp(
  db: WemantcheDatabase,
  input: {
    email: string;
    purpose: EmailOtpPurpose;
    verifyCodeFn: (expectedHash: string) => boolean;
    maxAttempts?: number;
  }
): Promise<void> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const maxAttempts = input.maxAttempts ?? 5;

  const outcome = await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(emailOtpCodes)
      .where(
        and(
          eq(emailOtpCodes.email, normalizedEmail),
          eq(emailOtpCodes.purpose, input.purpose),
          isNull(emailOtpCodes.consumedAt)
        )
      )
      .orderBy(desc(emailOtpCodes.createdAt))
      .limit(1);

    const record = rows[0];
    if (!record) {
      return {
        ok: false as const,
        message: 'Aucun code de confirmation actif. Demandez un nouveau code.',
        statusCode: 400,
      };
    }

    const now = new Date();
    if (record.expiresAt.getTime() <= now.getTime()) {
      await tx
        .update(emailOtpCodes)
        .set({ consumedAt: now })
        .where(eq(emailOtpCodes.id, record.id));
      return {
        ok: false as const,
        message: 'Ce code a expiré. Veuillez demander un nouveau code.',
        statusCode: 400,
      };
    }

    if (record.attempts >= maxAttempts) {
      await tx
        .update(emailOtpCodes)
        .set({ consumedAt: now })
        .where(eq(emailOtpCodes.id, record.id));
      return {
        ok: false as const,
        message: 'Trop de tentatives erronées. Veuillez demander un nouveau code.',
        statusCode: 429,
      };
    }

    const isMatch = input.verifyCodeFn(record.codeHash);
    if (!isMatch) {
      const nextAttempts = record.attempts + 1;
      await tx
        .update(emailOtpCodes)
        .set({
          attempts: nextAttempts,
          consumedAt: nextAttempts >= maxAttempts ? now : null,
        })
        .where(eq(emailOtpCodes.id, record.id));

      const remainingAttempts = Math.max(0, maxAttempts - nextAttempts);
      return {
        ok: false as const,
        message:
          remainingAttempts > 0
            ? `Code incorrect (${remainingAttempts} tentative${remainingAttempts > 1 ? 's' : ''} restante${remainingAttempts > 1 ? 's' : ''}).`
            : 'Trop de tentatives erronées. Veuillez demander un nouveau code.',
        statusCode: remainingAttempts > 0 ? 400 : 429,
      };
    }

    await tx
      .update(emailOtpCodes)
      .set({ consumedAt: now })
      .where(eq(emailOtpCodes.id, record.id));

    return { ok: true as const };
  });

  if (!outcome.ok) {
    throw new OtpError(outcome.message, outcome.statusCode);
  }
}

export async function resetUserPasswordByEmail(
  db: WemantcheDatabase,
  email: string,
  newPasswordHash: string
) {
  const normalizedEmail = email.trim().toLowerCase();
  const [updated] = await db
    .update(users)
    .set({
      passwordHash: newPasswordHash,
      emailVerified: true,
      updatedAt: new Date(),
    })
    .where(eq(users.email, normalizedEmail))
    .returning();
  return updated ?? null;
}

export async function getWorkspaceForUser(db: WemantcheDatabase, userId: string) {
  try {
    const [userRow] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        favoriteTemplateIds: users.favoriteTemplateIds,
        activeCvId: users.activeCvId,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!userRow) return null;

    const [cvRows, letterRows, txRows, appRows] = await Promise.all([
      db
        .select()
        .from(cvDocuments)
        .where(eq(cvDocuments.userId, userId))
        .orderBy(desc(cvDocuments.updatedAt)),
      db
        .select()
        .from(coverLetters)
        .where(eq(coverLetters.userId, userId))
        .orderBy(desc(coverLetters.updatedAt)),
      db
        .select()
        .from(creditTransactions)
        .where(eq(creditTransactions.userId, userId))
        .orderBy(desc(creditTransactions.createdAt))
        .limit(100),
      db
        .select()
        .from(jobApplications)
        .where(eq(jobApplications.userId, userId))
        .orderBy(desc(jobApplications.createdAt)),
    ]);

    return {
      user: {
        id: userRow.id,
        fullName: userRow.fullName,
        email: userRow.email,
        role: userRow.role,
        createdAt: userRow.createdAt.toISOString(),
      } satisfies UserAccount,
      favoriteTemplateIds: userRow.favoriteTemplateIds,
      activeCvId: userRow.activeCvId,
      cvList: cvRows.map(mapRowToCvDocument),
      coverLetters: letterRows.map(mapRowToCoverLetter),
      transactions: txRows.map((tx) => ({
        id: tx.id,
        type: tx.type,
        amount: tx.amount,
        label: tx.label,
        createdAt: tx.createdAt.toISOString(),
        balanceAfter: tx.balanceAfter,
      })) satisfies CreditTransaction[],
      applications: appRows.map(mapRowToApplication),
    };
  } catch (error) {
    console.error('Database workspace fetch error:', error);
    throw new Error('Erreur lors du chargement de votre espace.', { cause: error });
  }
}

export async function upsertCvDocument(
  db: WemantcheDatabase,
  userId: string,
  doc: CVDocument
): Promise<CVDocument> {
  try {
    const searchText = buildCvSearchText(doc);
    const now = new Date();

    const [saved] = await db.transaction(async (tx) => {
      const existing = await tx
        .select({ userId: cvDocuments.userId })
        .from(cvDocuments)
        .where(eq(cvDocuments.id, doc.id))
        .limit(1);

      if (existing.length > 0 && existing[0].userId !== userId) {
        throw new ConflictError('Accès non autorisé à ce document CV.');
      }

      const [row] = await tx
        .insert(cvDocuments)
        .values({
          id: doc.id,
          userId,
          docTitle: doc.docTitle,
          templateId: doc.templateId,
          accentOverride: doc.accentOverride ?? null,
          personal: doc.personal,
          experiences: doc.experiences,
          education: doc.education,
          skills: doc.skills,
          languages: doc.languages,
          certifications: doc.certifications,
          projects: doc.projects,
          internships: doc.internships,
          volunteering: doc.volunteering,
          publications: doc.publications,
          achievements: doc.achievements,
          interests: doc.interests,
          referencesText: doc.references || '',
          sectionOrder: doc.sectionOrder,
          hiddenSections: doc.hiddenSections,
          searchText,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: cvDocuments.id,
          set: {
            docTitle: doc.docTitle,
            templateId: doc.templateId,
            accentOverride: doc.accentOverride ?? null,
            personal: doc.personal,
            experiences: doc.experiences,
            education: doc.education,
            skills: doc.skills,
            languages: doc.languages,
            certifications: doc.certifications,
            projects: doc.projects,
            internships: doc.internships,
            volunteering: doc.volunteering,
            publications: doc.publications,
            achievements: doc.achievements,
            interests: doc.interests,
            referencesText: doc.references || '',
            sectionOrder: doc.sectionOrder,
            hiddenSections: doc.hiddenSections,
            searchText,
            updatedAt: now,
          },
        })
        .returning();

      await tx
        .update(users)
        .set({ activeCvId: doc.id, updatedAt: now })
        .where(eq(users.id, userId));

      return [row];
    });

    return mapRowToCvDocument(saved);
  } catch (error) {
    if (error instanceof ConflictError) throw error;
    console.error('Database CV upsert error:', error);
    throw new Error('Impossible d’enregistrer le document CV.', { cause: error });
  }
}

export async function deleteCvDocument(
  db: WemantcheDatabase,
  userId: string,
  cvId: string
): Promise<boolean> {
  try {
    const deleted = await db
      .delete(cvDocuments)
      .where(and(eq(cvDocuments.id, cvId), eq(cvDocuments.userId, userId)))
      .returning({ id: cvDocuments.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database CV delete error:', error);
    throw new Error('Impossible de supprimer le document CV.', { cause: error });
  }
}

/**
 * Recherche PostgreSQL native (FTS tsvector français + filtre JSONB @> sur skills)
 */
export async function searchUserCvs(
  db: WemantcheDatabase,
  userId: string,
  query: string,
  skillName?: string
): Promise<CVDocument[]> {
  try {
    const cleanQuery = query.trim();
    const cleanSkill = skillName?.trim();

    const ftsVector = sql`to_tsvector('french', coalesce(${cvDocuments.docTitle}, '') || ' ' || coalesce(${cvDocuments.searchText}, ''))`;
    const tsQuery = sql`websearch_to_tsquery('french', ${cleanQuery})`;

    const conditions = [eq(cvDocuments.userId, userId)];

    if (cleanQuery) {
      conditions.push(
        or(
          sql`${ftsVector} @@ ${tsQuery}`,
          ilike(cvDocuments.docTitle, `%${cleanQuery}%`),
          ilike(cvDocuments.searchText, `%${cleanQuery}%`)
        )!
      );
    }

    if (cleanSkill) {
      const skillJson = JSON.stringify([{ name: cleanSkill }]);
      conditions.push(sql`${cvDocuments.skills} @> ${skillJson}::jsonb`);
    }

    const rows = await db
      .select()
      .from(cvDocuments)
      .where(and(...conditions))
      .orderBy(
        cleanQuery
          ? desc(sql`ts_rank(${ftsVector}, ${tsQuery})`)
          : desc(cvDocuments.updatedAt)
      )
      .limit(50);

    return rows.map(mapRowToCvDocument);
  } catch (error) {
    console.error('Database CV search error:', error);
    throw new Error('Erreur lors de la recherche de CV.', { cause: error });
  }
}

/**
 * Mouvement transactionnel de crédits avec verrou FOR UPDATE sur la ligne utilisateur
 */
export async function recordCreditMovement(
  db: WemantcheDatabase,
  input: {
    userId: string;
    type: CreditTransaction['type'];
    amount: number;
    label: string;
    customId?: string;
  }
): Promise<{ transaction: CreditTransaction; balanceAfter: number; alreadyCredited?: boolean }> {
  try {
    return await db.transaction(async (tx) => {
      // Verrou pessimiste PostgreSQL pour sérialiser les écritures de solde concurrentes
      await tx.execute(sql`SELECT id FROM users WHERE id = ${input.userId}::uuid FOR UPDATE`);

      if (input.customId) {
        const [existing] = await tx
          .select()
          .from(creditTransactions)
          .where(eq(creditTransactions.id, input.customId))
          .limit(1);
        if (existing) {
          const [balRow] = await tx
            .select({
              total: sql<number>`coalesce(sum(${creditTransactions.amount}), 0)::int`,
            })
            .from(creditTransactions)
            .where(eq(creditTransactions.userId, input.userId));
          return {
            transaction: {
              id: existing.id,
              type: existing.type,
              amount: existing.amount,
              label: existing.label,
              createdAt: existing.createdAt.toISOString(),
              balanceAfter: existing.balanceAfter,
            },
            balanceAfter: Number(balRow?.total ?? existing.balanceAfter),
            alreadyCredited: true,
          };
        }
      }

      const [sumRow] = await tx
        .select({
          total: sql<number>`coalesce(sum(${creditTransactions.amount}), 0)::int`,
        })
        .from(creditTransactions)
        .where(eq(creditTransactions.userId, input.userId));

      const currentBalance = Number(sumRow?.total ?? 0);
      const nextBalance = currentBalance + input.amount;

      if (nextBalance < 0) {
        throw new InsufficientCreditsError(
          `Solde insuffisant (${currentBalance} crédits disponibles).`
        );
      }

      const txId =
        input.customId ||
        `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

      const [inserted] = await tx
        .insert(creditTransactions)
        .values({
          id: txId,
          userId: input.userId,
          type: input.type,
          amount: input.amount,
          label: input.label,
          balanceAfter: nextBalance,
        })
        .returning();

      return {
        transaction: {
          id: inserted.id,
          type: inserted.type,
          amount: inserted.amount,
          label: inserted.label,
          createdAt: inserted.createdAt.toISOString(),
          balanceAfter: inserted.balanceAfter,
        },
        balanceAfter: nextBalance,
        alreadyCredited: false,
      };
    });
  } catch (error) {
    if (error instanceof InsufficientCreditsError) throw error;
    console.error('Database credit transaction error:', error);
    throw new Error('Erreur lors de la transaction de crédits.', { cause: error });
  }
}

export async function createJobApplication(
  db: WemantcheDatabase,
  userId: string,
  payload: Omit<JobApplication, 'id'> & { id?: string }
): Promise<JobApplication> {
  try {
    const id = payload.id || `app_${Date.now().toString(36)}`;
    const [row] = await db
      .insert(jobApplications)
      .values({
        id,
        userId,
        cvId: payload.cvId,
        company: payload.company,
        role: payload.role,
        location: payload.location ?? null,
        salary: payload.salary ?? null,
        status: payload.status,
        appliedAt: payload.appliedAt,
        jobUrl: payload.jobUrl ?? null,
        notes: payload.notes ?? null,
      })
      .returning();

    return mapRowToApplication(row);
  } catch (error) {
    console.error('Database job application insert error:', error);
    throw new Error('Impossible d’enregistrer la candidature.', { cause: error });
  }
}

export async function updateJobApplicationStatusDb(
  db: WemantcheDatabase,
  userId: string,
  appId: string,
  status: JobApplicationStatus
): Promise<JobApplication | null> {
  return updateJobApplicationDb(db, userId, appId, { status });
}

export async function updateJobApplicationDb(
  db: WemantcheDatabase,
  userId: string,
  appId: string,
  patch: Partial<
    Pick<
      JobApplication,
      'company' | 'role' | 'location' | 'salary' | 'status' | 'appliedAt' | 'jobUrl' | 'notes' | 'cvId'
    >
  >
): Promise<JobApplication | null> {
  const values: Partial<typeof jobApplications.$inferInsert> = {};
  if (typeof patch.company === 'string') values.company = patch.company.trim();
  if (typeof patch.role === 'string') values.role = patch.role.trim();
  if (patch.location !== undefined) values.location = patch.location ? patch.location.trim() : null;
  if (patch.salary !== undefined) values.salary = patch.salary ? patch.salary.trim() : null;
  if (patch.status !== undefined) values.status = patch.status;
  if (typeof patch.appliedAt === 'string' && patch.appliedAt.trim()) {
    values.appliedAt = patch.appliedAt.trim();
  }
  if (patch.jobUrl !== undefined) values.jobUrl = patch.jobUrl ? patch.jobUrl.trim() : null;
  if (patch.notes !== undefined) values.notes = patch.notes ? patch.notes.trim() : null;
  if (typeof patch.cvId === 'string' && patch.cvId.trim()) values.cvId = patch.cvId.trim();

  if (Object.keys(values).length === 0) {
    const [existing] = await db
      .select()
      .from(jobApplications)
      .where(and(eq(jobApplications.id, appId), eq(jobApplications.userId, userId)))
      .limit(1);
    return existing ? mapRowToApplication(existing) : null;
  }

  try {
    const [updated] = await db
      .update(jobApplications)
      .set(values)
      .where(and(eq(jobApplications.id, appId), eq(jobApplications.userId, userId)))
      .returning();
    return updated ? mapRowToApplication(updated) : null;
  } catch (error) {
    console.error('Database job application update error:', error);
    throw new Error('Impossible de mettre à jour la candidature.', { cause: error });
  }
}

export async function updateUserProfileDb(
  db: WemantcheDatabase,
  userId: string,
  params: { fullName: string; email: string }
): Promise<UserAccount | null> {
  const cleanName = params.fullName.trim();
  const cleanEmail = params.email.trim().toLowerCase();

  const existingWithEmail = await db
    .select({ id: users.id })
    .from(users)
    .where(and(sql`lower(${users.email}) = ${cleanEmail}`, sql`${users.id} <> ${userId}`))
    .limit(1);
  if (existingWithEmail.length > 0) {
    throw new ConflictError('Cette adresse e-mail est déjà utilisée par un autre compte.');
  }

  const [updated] = await db
    .update(users)
    .set({
      fullName: cleanName,
      email: cleanEmail,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) return null;
  return {
    id: updated.id,
    fullName: updated.fullName,
    email: updated.email,
    role: updated.role,
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteJobApplicationDb(
  db: WemantcheDatabase,
  userId: string,
  appId: string
): Promise<boolean> {
  try {
    const deleted = await db
      .delete(jobApplications)
      .where(and(eq(jobApplications.id, appId), eq(jobApplications.userId, userId)))
      .returning({ id: jobApplications.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database job application delete error:', error);
    throw new Error('Impossible de supprimer la candidature.', { cause: error });
  }
}

export async function saveAtsAnalysisDb(
  db: WemantcheDatabase,
  input: {
    userId: string;
    cvId: string;
    atsScore: number;
    jobExcerpt: string;
    result: AtsResultPayload;
  }
) {
  try {
    const [row] = await db
      .insert(atsAnalyses)
      .values({
        userId: input.userId,
        cvId: input.cvId,
        atsScore: input.atsScore,
        jobExcerpt: input.jobExcerpt.slice(0, 500),
        result: input.result,
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database ATS analysis insert error:', error);
    throw new Error('Impossible d’archiver l’analyse ATS.', { cause: error });
  }
}

export async function updateUserFavoritesDb(
  db: WemantcheDatabase,
  userId: string,
  favoriteTemplateIds: string[]
) {
  try {
    await db
      .update(users)
      .set({ favoriteTemplateIds, updatedAt: new Date() })
      .where(eq(users.id, userId));
  } catch (error) {
    console.error('Database favorites update error:', error);
    throw new Error('Impossible de mettre à jour les modèles favoris.', { cause: error });
  }
}

export async function upsertCoverLetterDb(
  db: WemantcheDatabase,
  userId: string,
  letter: CoverLetterDocument
): Promise<CoverLetterDocument> {
  try {
    const now = new Date();
    const [saved] = await db.transaction(async (tx) => {
      const existing = await tx
        .select({ userId: coverLetters.userId })
        .from(coverLetters)
        .where(eq(coverLetters.id, letter.id))
        .limit(1);

      if (existing.length > 0 && existing[0].userId !== userId) {
        throw new ConflictError('Accès non autorisé à cette lettre de motivation.');
      }

      const [row] = await tx
        .insert(coverLetters)
        .values({
          id: letter.id,
          userId,
          docTitle: letter.docTitle,
          linkedCvId: letter.linkedCvId || '',
          templateId: letter.templateId || 'mathew-gold',
          accentOverride: letter.accentOverride ?? null,
          layoutStyle: letter.layoutStyle,
          tone: letter.tone,
          sender: letter.sender,
          recipient: letter.recipient,
          meta: letter.meta,
          content: letter.content,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: coverLetters.id,
          set: {
            docTitle: letter.docTitle,
            linkedCvId: letter.linkedCvId || '',
            templateId: letter.templateId || 'mathew-gold',
            accentOverride: letter.accentOverride ?? null,
            layoutStyle: letter.layoutStyle,
            tone: letter.tone,
            sender: letter.sender,
            recipient: letter.recipient,
            meta: letter.meta,
            content: letter.content,
            updatedAt: now,
          },
        })
        .returning();

      return [row];
    });

    return mapRowToCoverLetter(saved);
  } catch (error) {
    if (error instanceof ConflictError) throw error;
    console.error('Database cover letter upsert error:', error);
    throw new Error('Impossible d’enregistrer la lettre de motivation.', { cause: error });
  }
}

export async function deleteCoverLetterDb(
  db: WemantcheDatabase,
  userId: string,
  letterId: string
): Promise<boolean> {
  try {
    const deleted = await db
      .delete(coverLetters)
      .where(and(eq(coverLetters.id, letterId), eq(coverLetters.userId, userId)))
      .returning({ id: coverLetters.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database cover letter delete error:', error);
    throw new Error('Impossible de supprimer la lettre de motivation.', { cause: error });
  }
}

// ============================================================================
// FedaPay Payments Persistence
// ============================================================================
function mapRowToFedapayPayment(row: FedapayPaymentRow): FedapayPaymentRecord {
  return {
    id: row.id,
    fedapayTxId: row.fedapayTxId,
    packId: row.packId,
    credits: row.credits,
    amountXof: row.amountXof,
    currency: row.currency,
    status: row.status,
    paymentMode: row.paymentMode,
    creditedTxId: row.creditedTxId,
    failureReason: row.failureReason,
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function upsertFedapayPaymentDb(
  db: WemantcheDatabase,
  input: {
    userId: string;
    fedapayTxId: string;
    packId: string;
    credits: number;
    amountXof: number;
    currency?: string;
    status: string;
    paymentMode?: string | null;
    checkoutUrl?: string | null;
    creditedTxId?: string | null;
    failureReason?: string | null;
    rawMetadata?: Record<string, unknown>;
    paidAt?: Date | null;
  }
): Promise<FedapayPaymentRecord> {
  const now = new Date();
  const [saved] = await db
    .insert(fedapayPayments)
    .values({
      userId: input.userId,
      fedapayTxId: input.fedapayTxId,
      packId: input.packId,
      credits: input.credits,
      amountXof: input.amountXof,
      currency: input.currency || 'XOF',
      status: input.status,
      paymentMode: input.paymentMode ?? null,
      checkoutUrl: input.checkoutUrl ?? null,
      creditedTxId: input.creditedTxId ?? null,
      failureReason: input.failureReason ?? null,
      rawMetadata: input.rawMetadata ?? {},
      paidAt: input.paidAt ?? null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: fedapayPayments.fedapayTxId,
      set: {
        status: input.status,
        paymentMode: sql`coalesce(${input.paymentMode ?? null}, ${fedapayPayments.paymentMode})`,
        checkoutUrl: sql`coalesce(${input.checkoutUrl ?? null}, ${fedapayPayments.checkoutUrl})`,
        creditedTxId: sql`coalesce(${input.creditedTxId ?? null}, ${fedapayPayments.creditedTxId})`,
        failureReason: sql`coalesce(${input.failureReason ?? null}, ${fedapayPayments.failureReason})`,
        paidAt: sql`coalesce(${input.paidAt ?? null}, ${fedapayPayments.paidAt})`,
        updatedAt: now,
      },
    })
    .returning();
  return mapRowToFedapayPayment(saved);
}

export async function listFedapayPaymentsDb(
  db: WemantcheDatabase,
  userId: string
): Promise<FedapayPaymentRecord[]> {
  const rows = await db
    .select()
    .from(fedapayPayments)
    .where(eq(fedapayPayments.userId, userId))
    .orderBy(desc(fedapayPayments.createdAt))
    .limit(100);
  return rows.map(mapRowToFedapayPayment);
}

// ============================================================================
// AI Usage Logs
// ============================================================================
export async function logAiUsageDb(
  db: WemantcheDatabase,
  input: {
    userId: string;
    actionType: string;
    studio: string;
    creditsSpent: number;
    label: string;
    cvId?: string | null;
  }
): Promise<void> {
  await db.insert(aiUsageLogs).values({
    userId: input.userId,
    actionType: input.actionType,
    studio: input.studio,
    creditsSpent: Math.max(0, Math.round(input.creditsSpent)),
    label: input.label.slice(0, 240),
    cvId: input.cvId ?? null,
  });
}

// ============================================================================
// Online CVs (Published Shareable CV Links & View Tracking)
// ============================================================================
let talentDirectorySchemaEnsured = false;

export async function ensureTalentDirectoryColumnsDb(db: WemantcheDatabase): Promise<void> {
  if (talentDirectorySchemaEnsured) return;
  try {
    await db.execute(sql.raw(`
      ALTER TABLE online_cvs
        ADD COLUMN IF NOT EXISTS is_open_to_work BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS availability_status TEXT NOT NULL DEFAULT 'immediate',
        ADD COLUMN IF NOT EXISTS preferred_work_modes JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS experience_years INTEGER,
        ADD COLUMN IF NOT EXISTS target_sector TEXT,
        ADD COLUMN IF NOT EXISTS salary_expectation TEXT
    `));
    await db.execute(sql.raw(`
      CREATE INDEX IF NOT EXISTS online_cvs_directory_idx
        ON online_cvs (is_public, is_open_to_work, updated_at DESC)
    `));
    talentDirectorySchemaEnsured = true;
  } catch (err) {
    console.warn(
      'ensureTalentDirectoryColumnsDb warning:',
      err instanceof Error ? err.message : err
    );
  }
}

export function mapRowToOnlineCv(row: OnlineCvRow): OnlineCVRecord {
  return {
    id: row.id,
    cvId: row.cvId,
    slug: row.slug,
    title: row.title,
    isPublic: row.isPublic,
    showContact: row.showContact,
    allowPdfDownload: row.allowPdfDownload,
    isOpenToWork: Boolean(row.isOpenToWork),
    availabilityStatus: normalizeAvailabilityStatus(row.availabilityStatus),
    preferredWorkModes: normalizeWorkModes(row.preferredWorkModes),
    experienceYears: normalizeExperienceYears(row.experienceYears),
    targetSector: sanitizeOptionalText(row.targetSector, 80),
    salaryExpectation: sanitizeOptionalText(row.salaryExpectation, 80),
    viewsCount: row.viewsCount,
    lastViewedAt: row.lastViewedAt ? row.lastViewedAt.toISOString() : null,
    publishedAt: row.publishedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listOnlineCvsDb(
  db: WemantcheDatabase,
  userId: string
): Promise<OnlineCVRecord[]> {
  let rows: OnlineCvRow[];
  try {
    rows = await db
      .select()
      .from(onlineCvs)
      .where(eq(onlineCvs.userId, userId))
      .orderBy(desc(onlineCvs.updatedAt));
  } catch (err) {
    if (getPgErrorCode(err) === '42703') {
      await ensureTalentDirectoryColumnsDb(db);
      rows = await db
        .select()
        .from(onlineCvs)
        .where(eq(onlineCvs.userId, userId))
        .orderBy(desc(onlineCvs.updatedAt));
    } else {
      throw err;
    }
  }
  const seen = new Set<string>();
  const unique: OnlineCVRecord[] = [];
  for (const row of rows) {
    if (seen.has(row.cvId)) continue;
    seen.add(row.cvId);
    unique.push(mapRowToOnlineCv(row));
  }
  return unique;
}

export async function upsertOnlineCvDb(
  db: WemantcheDatabase,
  input: {
    userId: string;
    cvId: string;
    slug: string;
    title: string;
    isPublic: boolean;
    showContact: boolean;
    allowPdfDownload: boolean;
    isOpenToWork?: boolean;
    availabilityStatus?: TalentAvailabilityStatus;
    preferredWorkModes?: TalentWorkMode[];
    experienceYears?: number | null;
    targetSector?: string | null;
    salaryExpectation?: string | null;
    commitMessage?: string | null;
    snapshot: CVDocument;
  }
): Promise<OnlineCVRecord> {
  await ensureTalentDirectoryColumnsDb(db);
  let canRecordRevision = false;
  try {
    canRecordRevision = await relationExistsDb(db, 'portfolio_revisions');
    if (!canRecordRevision) {
      await ensureMcpTablesDb(db);
      canRecordRevision = await relationExistsDb(db, 'portfolio_revisions');
    }
  } catch (revPrepErr) {
    console.warn(
      'Dashboard revision table check skipped:',
      revPrepErr instanceof Error ? revPrepErr.message : revPrepErr
    );
  }
  const cleanCommitMessage = sanitizeOptionalText(input.commitMessage, 160);
  const now = new Date();
  return db.transaction(async (tx) => {
    const [cvOwner] = await tx
      .select({ userId: cvDocuments.userId })
      .from(cvDocuments)
      .where(eq(cvDocuments.id, input.cvId))
      .limit(1);
    if (!cvOwner || cvOwner.userId !== input.userId) {
      throw new ConflictError('CV introuvable ou non autorisé dans votre espace.');
    }

    const [slugTaken] = await tx
      .select({ cvId: onlineCvs.cvId, userId: onlineCvs.userId })
      .from(onlineCvs)
      .where(eq(onlineCvs.slug, input.slug))
      .limit(1);
    if (slugTaken && slugTaken.cvId !== input.cvId) {
      throw new ConflictError('Ce lien personnalisé est déjà utilisé. Choisissez un autre slug.');
    }

    const [existingOnline] = await tx
      .select()
      .from(onlineCvs)
      .where(eq(onlineCvs.cvId, input.cvId))
      .limit(1);

    if (existingOnline && canRecordRevision) {
      await tx.insert(portfolioRevisions).values({
        id: crypto.randomUUID(),
        onlineCvId: existingOnline.id,
        userId: input.userId,
        tokenId: null,
        action: cleanCommitMessage ? 'dashboard.commit' : 'dashboard.update',
        summary: cleanCommitMessage || `Mise à jour depuis le tableau de bord (${input.slug})`,
        previousSnapshot: existingOnline.snapshot,
        previousMeta: {
          slug: existingOnline.slug,
          title: existingOnline.title,
          isPublic: existingOnline.isPublic,
          showContact: existingOnline.showContact,
          allowPdfDownload: existingOnline.allowPdfDownload,
        },
      });
      await tx.execute(
        sql`DELETE FROM portfolio_revisions
            WHERE online_cv_id = ${existingOnline.id}
              AND id NOT IN (
                SELECT id FROM portfolio_revisions
                WHERE online_cv_id = ${existingOnline.id}
                ORDER BY created_at DESC
                LIMIT 50
              )`
      );
    }

    const nextIsOpenToWork =
      input.isOpenToWork !== undefined
        ? Boolean(input.isOpenToWork)
        : Boolean(existingOnline?.isOpenToWork ?? false);
    const nextAvailabilityStatus =
      input.availabilityStatus !== undefined
        ? normalizeAvailabilityStatus(input.availabilityStatus)
        : normalizeAvailabilityStatus(existingOnline?.availabilityStatus);
    const nextPreferredWorkModes =
      input.preferredWorkModes !== undefined
        ? normalizeWorkModes(input.preferredWorkModes)
        : normalizeWorkModes(existingOnline?.preferredWorkModes);
    const nextExperienceYears =
      input.experienceYears !== undefined
        ? normalizeExperienceYears(input.experienceYears)
        : normalizeExperienceYears(existingOnline?.experienceYears);
    const nextTargetSector =
      input.targetSector !== undefined
        ? sanitizeOptionalText(input.targetSector, 80)
        : sanitizeOptionalText(existingOnline?.targetSector, 80);
    const nextSalaryExpectation =
      input.salaryExpectation !== undefined
        ? sanitizeOptionalText(input.salaryExpectation, 80)
        : sanitizeOptionalText(existingOnline?.salaryExpectation, 80);

    const [saved] = await tx
      .insert(onlineCvs)
      .values({
        userId: input.userId,
        cvId: input.cvId,
        slug: input.slug,
        title: input.title,
        isPublic: input.isPublic,
        showContact: input.showContact,
        allowPdfDownload: input.allowPdfDownload,
        isOpenToWork: nextIsOpenToWork,
        availabilityStatus: nextAvailabilityStatus,
        preferredWorkModes: nextPreferredWorkModes,
        experienceYears: nextExperienceYears,
        targetSector: nextTargetSector,
        salaryExpectation: nextSalaryExpectation,
        snapshot: input.snapshot,
        publishedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: onlineCvs.cvId,
        set: {
          slug: input.slug,
          title: input.title,
          isPublic: input.isPublic,
          showContact: input.showContact,
          allowPdfDownload: input.allowPdfDownload,
          isOpenToWork: nextIsOpenToWork,
          availabilityStatus: nextAvailabilityStatus,
          preferredWorkModes: nextPreferredWorkModes,
          experienceYears: nextExperienceYears,
          targetSector: nextTargetSector,
          salaryExpectation: nextSalaryExpectation,
          snapshot: input.snapshot,
          updatedAt: now,
        },
      })
      .returning();

    return mapRowToOnlineCv(saved);
  });
}

export async function deleteOnlineCvDb(
  db: WemantcheDatabase,
  userId: string,
  onlineCvId: string
): Promise<boolean> {
  const deleted = await db
    .delete(onlineCvs)
    .where(and(eq(onlineCvs.id, onlineCvId), eq(onlineCvs.userId, userId)))
    .returning({ id: onlineCvs.id });
  return deleted.length > 0;
}

export async function getPublicOnlineCvAndTrackViewDb(
  db: WemantcheDatabase,
  slug: string,
  meta: { referrer?: string | null; deviceType?: string; explicitSource?: string | null }
): Promise<PublicOnlineCVPayload | null> {
  const [row] = await db
    .select()
    .from(onlineCvs)
    .where(and(eq(onlineCvs.slug, slug), eq(onlineCvs.isPublic, true)))
    .limit(1);
  if (!row) return null;

  const now = new Date();
  await db
    .update(onlineCvs)
    .set({
      viewsCount: sql`${onlineCvs.viewsCount} + 1`,
      lastViewedAt: now,
    })
    .where(eq(onlineCvs.id, row.id));

  const source = classifyTrafficSource(meta.explicitSource, meta.referrer);
  try {
    await db.insert(onlineCvViews).values({
      onlineCvId: row.id,
      referrer: meta.referrer ? meta.referrer.slice(0, 300) : null,
      source,
      deviceType: meta.deviceType || 'desktop',
    });
  } catch (err) {
    if (getPgErrorCode(err) === '42703') {
      await ensureOnlineCvEngagementTablesDb(db);
      await db.insert(onlineCvViews).values({
        onlineCvId: row.id,
        referrer: meta.referrer ? meta.referrer.slice(0, 300) : null,
        source,
        deviceType: meta.deviceType || 'desktop',
      });
    } else {
      console.warn('Online CV view insert warning:', err instanceof Error ? err.message : err);
    }
  }

  const snapshot = structuredClone(row.snapshot);
  if (!row.showContact && snapshot?.personal) {
    snapshot.personal.email = '';
    snapshot.personal.phone = '';
  }

  return {
    slug: row.slug,
    title: row.title,
    showContact: row.showContact,
    allowPdfDownload: row.allowPdfDownload,
    viewsCount: row.viewsCount + 1,
    publishedAt: row.publishedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    snapshot,
  };
}

// ============================================================================
// MCP API Tokens & Portfolio Revisions (ChatGPT / Real-Time Portfolio Editing)
// ============================================================================
const ALLOWED_SQL_ID_TYPES = new Set(['uuid', 'text', 'bigint', 'integer']);

function sanitizeDetectedSqlType(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().toLowerCase();
  if (ALLOWED_SQL_ID_TYPES.has(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^character varying(\(\d+\))?$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}

export function getPgErrorCode(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const direct = (error as { code?: unknown }).code;
  if (typeof direct === 'string' && /^[0-9A-Z]{5}$/.test(direct)) return direct;
  const cause = (error as { cause?: unknown }).cause;
  if (cause && typeof cause === 'object') {
    const causeCode = (cause as { code?: unknown }).code;
    if (typeof causeCode === 'string' && /^[0-9A-Z]{5}$/.test(causeCode)) return causeCode;
  }
  return null;
}

export function isMissingMcpSchemaError(error: unknown): boolean {
  const code = getPgErrorCode(error);
  return code === '42P01' || code === '42703';
}

export function formatMcpDbErrorMessage(error: unknown, fallback: string): string {
  const code = getPgErrorCode(error);
  if (code === '42P01') {
    return 'Les tables ChatGPT (mcp_api_tokens / portfolio_revisions) ne sont pas encore créées dans PostgreSQL. Exécutez la migration database/migrations/mcp_tokens_and_revisions.sql.';
  }
  if (code === '42703') {
    return 'La structure des tables ChatGPT est obsolète dans PostgreSQL (colonne manquante). Exécutez la migration database/migrations/mcp_tokens_and_revisions.sql.';
  }
  if (code === '42501') {
    return 'Droits PostgreSQL insuffisants pour créer ou lire les tables ChatGPT (code SQL 42501). Exécutez database/migrations/mcp_tokens_and_revisions.sql avec un compte administrateur.';
  }
  if (code === '42883') {
    return 'Fonction PostgreSQL manquante (ex. gen_random_uuid, code SQL 42883). Exécutez database/migrations/mcp_tokens_and_revisions.sql.';
  }
  return code ? `${fallback} (code SQL ${code}).` : fallback;
}

let mcpSchemaEnsured = false;

async function detectColumnTypeDb(
  db: WemantcheDatabase,
  table: string,
  column: string,
  fallback: string
): Promise<string> {
  try {
    const res = await db.execute(sql`
      SELECT format_type(a.atttypid, a.atttypmod) AS col_type
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = current_schema()
        AND c.relname = ${table}
        AND a.attname = ${column}
        AND a.attnum > 0
        AND NOT a.attisdropped
      LIMIT 1
    `);
    const first = (res as { rows?: Array<{ col_type?: unknown }> }).rows?.[0];
    return sanitizeDetectedSqlType(first?.col_type, fallback);
  } catch {
    return fallback;
  }
}

async function relationExistsDb(db: WemantcheDatabase, name: string): Promise<boolean> {
  try {
    const res = await db.execute(sql`SELECT to_regclass(${name}::text) AS reg`);
    const reg = (res as { rows?: Array<{ reg?: unknown }> }).rows?.[0]?.reg;
    return typeof reg === 'string' && reg.length > 0;
  } catch {
    return false;
  }
}

export async function ensureMcpTablesDb(db: WemantcheDatabase): Promise<void> {
  if (mcpSchemaEnsured) return;

  const hasTokens = await relationExistsDb(db, 'mcp_api_tokens');
  const hasRevisions = await relationExistsDb(db, 'portfolio_revisions');
  const hasOnlineCvs = await relationExistsDb(db, 'online_cvs');
  const hasUsedJtis = await relationExistsDb(db, 'mcp_oauth_used_jtis');

  if (hasTokens && hasRevisions && hasOnlineCvs && hasUsedJtis) {
    mcpSchemaEnsured = true;
    return;
  }

  const hasUsers = await relationExistsDb(db, 'users');
  const hasCvDocs = await relationExistsDb(db, 'cv_documents');
  const userIdType = await detectColumnTypeDb(db, 'users', 'id', 'UUID');
  const cvIdType = await detectColumnTypeDb(db, 'cv_documents', 'id', 'TEXT');

  const execCreateWithFallback = async (
    buildSql: (useDefaultUuid: boolean, useFks: boolean) => string
  ): Promise<void> => {
    const attempts: Array<[boolean, boolean]> = [
      [true, true],
      [false, true],
      [false, false],
    ];
    let lastError: unknown = null;
    for (const [useDefaultUuid, useFks] of attempts) {
      try {
        await db.execute(sql.raw(buildSql(useDefaultUuid, useFks)));
        return;
      } catch (err) {
        lastError = err;
        const code = getPgErrorCode(err);
        // Retry on missing gen_random_uuid (42883), FK type mismatch (42804), or FK constraint issue (42830/42P01)
        if (code === '42883' || code === '42804' || code === '42830' || code === '42P01') {
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  };

  if (!hasOnlineCvs) {
    await execCreateWithFallback((useDefaultUuid, useFks) => {
      const idDef = useDefaultUuid ? 'UUID PRIMARY KEY DEFAULT gen_random_uuid()' : 'UUID PRIMARY KEY';
      const userFk = useFks && hasUsers ? ' REFERENCES users(id) ON DELETE CASCADE' : '';
      const cvFk = useFks && hasCvDocs ? ' REFERENCES cv_documents(id) ON DELETE CASCADE' : '';
      return `
        CREATE TABLE IF NOT EXISTS online_cvs (
          id ${idDef},
          user_id ${userIdType} NOT NULL${userFk},
          cv_id ${cvIdType} NOT NULL${cvFk},
          slug TEXT NOT NULL,
          title TEXT NOT NULL,
          is_public BOOLEAN NOT NULL DEFAULT true,
          show_contact BOOLEAN NOT NULL DEFAULT true,
          allow_pdf_download BOOLEAN NOT NULL DEFAULT true,
          snapshot JSONB NOT NULL,
          views_count INTEGER NOT NULL DEFAULT 0,
          last_viewed_at TIMESTAMPTZ,
          published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
    });
    for (const idxSql of [
      'CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_slug_unique_idx ON online_cvs (slug)',
      'CREATE UNIQUE INDEX IF NOT EXISTS online_cvs_cv_id_unique_idx ON online_cvs (cv_id)',
      'CREATE INDEX IF NOT EXISTS online_cvs_user_updated_idx ON online_cvs (user_id, updated_at DESC)',
    ]) {
      try {
        await db.execute(sql.raw(idxSql));
      } catch (err) {
        console.warn('ensureMcpTablesDb online_cvs index warning:', err);
      }
    }
  }

  if (!hasTokens) {
    await execCreateWithFallback((useDefaultUuid, useFks) => {
      const idDef = useDefaultUuid ? 'UUID PRIMARY KEY DEFAULT gen_random_uuid()' : 'UUID PRIMARY KEY';
      const userFk = useFks && hasUsers ? ' REFERENCES users(id) ON DELETE CASCADE' : '';
      return `
        CREATE TABLE IF NOT EXISTS mcp_api_tokens (
          id ${idDef},
          user_id ${userIdType} NOT NULL${userFk},
          name TEXT NOT NULL,
          token_prefix TEXT NOT NULL,
          token_hash TEXT NOT NULL,
          scopes JSONB NOT NULL DEFAULT '["suite:read","suite:write","portfolio:read","portfolio:write"]'::jsonb,
          last_used_at TIMESTAMPTZ,
          expires_at TIMESTAMPTZ,
          revoked_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
    });
  }

  const onlineCvIdType = await detectColumnTypeDb(db, 'online_cvs', 'id', 'UUID');
  const tokenIdType = await detectColumnTypeDb(db, 'mcp_api_tokens', 'id', 'UUID');
  const onlineCvsNowExists = await relationExistsDb(db, 'online_cvs');
  const tokensNowExists = await relationExistsDb(db, 'mcp_api_tokens');

  if (!hasRevisions) {
    await execCreateWithFallback((useDefaultUuid, useFks) => {
      const idDef = useDefaultUuid ? 'UUID PRIMARY KEY DEFAULT gen_random_uuid()' : 'UUID PRIMARY KEY';
      const onlineCvFk =
        useFks && onlineCvsNowExists ? ' REFERENCES online_cvs(id) ON DELETE CASCADE' : '';
      const userFk = useFks && hasUsers ? ' REFERENCES users(id) ON DELETE CASCADE' : '';
      const tokenFk =
        useFks && tokensNowExists ? ' REFERENCES mcp_api_tokens(id) ON DELETE SET NULL' : '';
      return `
        CREATE TABLE IF NOT EXISTS portfolio_revisions (
          id ${idDef},
          online_cv_id ${onlineCvIdType} NOT NULL${onlineCvFk},
          user_id ${userIdType} NOT NULL${userFk},
          token_id ${tokenIdType}${tokenFk},
          action TEXT NOT NULL,
          summary TEXT NOT NULL,
          previous_snapshot JSONB NOT NULL,
          previous_meta JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
    });
  }

  try {
    await db.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS mcp_oauth_used_jtis (
        jti_hash TEXT PRIMARY KEY,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `));
  } catch (err) {
    console.warn('ensureMcpTablesDb mcp_oauth_used_jtis warning:', err);
  }

  const indexes = [
    'CREATE UNIQUE INDEX IF NOT EXISTS mcp_api_tokens_hash_unique_idx ON mcp_api_tokens (token_hash)',
    'CREATE INDEX IF NOT EXISTS mcp_api_tokens_user_created_idx ON mcp_api_tokens (user_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS mcp_api_tokens_expires_idx ON mcp_api_tokens (expires_at)',
    'CREATE INDEX IF NOT EXISTS portfolio_revisions_user_created_idx ON portfolio_revisions (user_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS portfolio_revisions_online_cv_created_idx ON portfolio_revisions (online_cv_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS mcp_oauth_used_jtis_expires_idx ON mcp_oauth_used_jtis (expires_at)',
  ];
  for (const idxSql of indexes) {
    try {
      await db.execute(sql.raw(idxSql));
    } catch (err) {
      console.warn('ensureMcpTablesDb index warning:', err);
    }
  }

  const hasUsedJtisNow = await relationExistsDb(db, 'mcp_oauth_used_jtis');
  if (tokensNowExists && onlineCvsNowExists && hasUsedJtisNow) {
    mcpSchemaEnsured = true;
  }
}

const MAX_REVISIONS_PER_PORTFOLIO = 50;

export async function consumeOAuthJtiDb(
  db: WemantcheDatabase,
  jti: string,
  expSeconds: number
): Promise<boolean> {
  if (!jti || !/^[a-f0-9]{16,64}$/i.test(jti)) return false;
  const jtiHash = crypto.createHash('sha256').update(jti, 'utf8').digest('hex');
  const expiresAt = new Date(Math.max(expSeconds * 1000, Date.now() + 60_000));

  const run = async () => {
    const res = await db.execute(
      sql`INSERT INTO mcp_oauth_used_jtis (jti_hash, expires_at)
          VALUES (${jtiHash}, ${expiresAt.toISOString()}::timestamptz)
          ON CONFLICT (jti_hash) DO NOTHING
          RETURNING jti_hash`
    );
    const rows = Array.isArray(res) ? res : (res as { rows?: unknown[] }).rows ?? [];
    // Opportunistic cleanup of expired markers (~5% of exchanges)
    if (Math.random() < 0.05) {
      await db.execute(sql`DELETE FROM mcp_oauth_used_jtis WHERE expires_at < now()`).catch(() => {});
    }
    return rows.length > 0;
  };

  try {
    return await run();
  } catch (err) {
    if (!isMissingMcpSchemaError(err)) throw err;
    await ensureMcpTablesDb(db);
    return run();
  }
}

export async function cleanupOldMcpTokensDb(db: WemantcheDatabase): Promise<void> {
  try {
    await db.execute(
      sql`DELETE FROM mcp_api_tokens
          WHERE (revoked_at IS NOT NULL AND revoked_at < now() - interval '30 days')
             OR (expires_at IS NOT NULL AND expires_at < now() - interval '30 days')`
    );
  } catch {
    // Non-blocking opportunistic cleanup
  }
}

export function hashMcpToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

function mapRowToMcpToken(row: McpApiTokenRow): McpTokenRecord {
  return {
    id: row.id,
    name: row.name,
    tokenPrefix: row.tokenPrefix,
    scopes: Array.isArray(row.scopes) ? row.scopes : ['portfolio:read'],
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listMcpTokensDb(
  db: WemantcheDatabase,
  userId: string
): Promise<McpTokenRecord[]> {
  const rows = await db
    .select()
    .from(mcpApiTokens)
    .where(eq(mcpApiTokens.userId, userId))
    .orderBy(desc(mcpApiTokens.createdAt))
    .limit(50);
  return rows.map(mapRowToMcpToken);
}

export async function createMcpTokenDb(
  db: WemantcheDatabase,
  input: {
    userId: string;
    name: string;
    scopes: McpTokenScope[];
    expiresAt?: Date | null;
  }
): Promise<{ token: McpTokenRecord; rawToken: string }> {
  const randomPart = crypto.randomBytes(32).toString('base64url');
  const rawToken = `wmc_mcp_${randomPart}`;
  const tokenPrefix = rawToken.slice(0, 14);
  const tokenHash = hashMcpToken(rawToken);
  const validScopes = new Set<McpTokenScope>([
    'suite:read',
    'suite:write',
    'portfolio:read',
    'portfolio:write',
  ]);
  const cleanScopes: McpTokenScope[] = Array.from(
    new Set(input.scopes.filter((s): s is McpTokenScope => validScopes.has(s)))
  );
  if (cleanScopes.includes('suite:write') && !cleanScopes.includes('suite:read')) {
    cleanScopes.unshift('suite:read');
  }
  if (cleanScopes.includes('portfolio:write') && !cleanScopes.includes('portfolio:read')) {
    cleanScopes.unshift('portfolio:read');
  }
  if (cleanScopes.length === 0) {
    cleanScopes.push('suite:read', 'portfolio:read');
  }

  const [created] = await db
    .insert(mcpApiTokens)
    .values({
      id: crypto.randomUUID(),
      userId: input.userId,
      name: input.name.trim().slice(0, 80) || 'ChatGPT MCP',
      tokenPrefix,
      tokenHash,
      scopes: cleanScopes,
      expiresAt: input.expiresAt ?? null,
    })
    .returning();

  if (Math.random() < 0.05) {
    void cleanupOldMcpTokensDb(db);
  }

  return { token: mapRowToMcpToken(created), rawToken };
}

export async function revokeMcpTokenDb(
  db: WemantcheDatabase,
  userId: string,
  tokenId: string
): Promise<boolean> {
  const updated = await db
    .update(mcpApiTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(mcpApiTokens.id, tokenId),
        eq(mcpApiTokens.userId, userId),
        isNull(mcpApiTokens.revokedAt)
      )
    )
    .returning({ id: mcpApiTokens.id });
  return updated.length > 0;
}

export async function verifyMcpApiTokenDb(
  db: WemantcheDatabase,
  rawToken: string
): Promise<{
  tokenId: string;
  userId: string;
  scopes: McpTokenScope[];
  tokenName: string;
} | null> {
  const trimmed = rawToken.trim();
  if (!trimmed.startsWith('wmc_mcp_') || trimmed.length < 32 || trimmed.length > 200) {
    return null;
  }

  const candidateHash = hashMcpToken(trimmed);
  const [row] = await db
    .select()
    .from(mcpApiTokens)
    .where(eq(mcpApiTokens.tokenHash, candidateHash))
    .limit(1);

  if (!row) return null;

  const expectedBuf = Buffer.from(row.tokenHash, 'hex');
  const candidateBuf = Buffer.from(candidateHash, 'hex');
  if (expectedBuf.length !== candidateBuf.length || !crypto.timingSafeEqual(expectedBuf, candidateBuf)) {
    return null;
  }
  if (row.revokedAt) return null;
  if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) return null;

  await db
    .update(mcpApiTokens)
    .set({ lastUsedAt: new Date() })
    .where(eq(mcpApiTokens.id, row.id));

  return {
    tokenId: row.id,
    userId: row.userId,
    scopes: Array.isArray(row.scopes) ? row.scopes : ['portfolio:read'],
    tokenName: row.name,
  };
}

export async function listUserOnlineCvRowsDb(
  db: WemantcheDatabase,
  userId: string
): Promise<OnlineCvRow[]> {
  return db
    .select()
    .from(onlineCvs)
    .where(eq(onlineCvs.userId, userId))
    .orderBy(desc(onlineCvs.updatedAt));
}

export async function findUserOnlineCvByIdOrSlugDb(
  db: WemantcheDatabase,
  userId: string,
  identifier: string
): Promise<OnlineCvRow | null> {
  const clean = identifier.trim();
  if (!clean) return null;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);

  const condition = isUuid
    ? and(eq(onlineCvs.userId, userId), or(eq(onlineCvs.id, clean), eq(onlineCvs.slug, clean)))
    : and(eq(onlineCvs.userId, userId), or(eq(onlineCvs.slug, clean), eq(onlineCvs.cvId, clean)));

  const [row] = await db.select().from(onlineCvs).where(condition).limit(1);
  return row ?? null;
}

export async function listUserCvDocumentsForMcpDb(
  db: WemantcheDatabase,
  userId: string
): Promise<CVDocument[]> {
  const rows = await db
    .select()
    .from(cvDocuments)
    .where(eq(cvDocuments.userId, userId))
    .orderBy(desc(cvDocuments.updatedAt));
  return rows.map(mapRowToCvDocument);
}

export async function findUserCvDocumentByIdDb(
  db: WemantcheDatabase,
  userId: string,
  cvId: string
): Promise<CVDocument | null> {
  const clean = cvId.trim();
  if (!clean) return null;
  const [row] = await db
    .select()
    .from(cvDocuments)
    .where(and(eq(cvDocuments.id, clean), eq(cvDocuments.userId, userId)))
    .limit(1);
  return row ? mapRowToCvDocument(row) : null;
}

export async function createOnlineCvFromExistingCvDb(
  db: WemantcheDatabase,
  input: {
    userId: string;
    cvId: string;
    slug: string;
    title: string;
    isPublic: boolean;
    showContact: boolean;
    allowPdfDownload: boolean;
    snapshot: CVDocument;
  }
): Promise<OnlineCvRow> {
  const now = new Date();
  return db.transaction(async (tx) => {
    const [cvRow] = await tx
      .select({ id: cvDocuments.id, userId: cvDocuments.userId })
      .from(cvDocuments)
      .where(and(eq(cvDocuments.id, input.cvId), eq(cvDocuments.userId, input.userId)))
      .limit(1);
    if (!cvRow) {
      throw new ConflictError('CV introuvable ou non autorisé dans votre espace.');
    }

    // Serialize concurrent creation requests for the same CV
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${'online_cv:' + input.cvId}))`);

    const [existingForCv] = await tx
      .select({ id: onlineCvs.id, slug: onlineCvs.slug, title: onlineCvs.title })
      .from(onlineCvs)
      .where(eq(onlineCvs.cvId, input.cvId))
      .limit(1);
    if (existingForCv) {
      throw new ConflictError(
        `Ce CV possède déjà un CV en ligne (« ${existingForCv.title} », slug : ${existingForCv.slug}, id : ${existingForCv.id}). Règle : 1 CV = 1 CV en ligne. Modifiez ce CV en ligne existant plutôt que d’en créer un nouveau.`
      );
    }

    const [slugTaken] = await tx
      .select({ id: onlineCvs.id })
      .from(onlineCvs)
      .where(eq(onlineCvs.slug, input.slug))
      .limit(1);
    if (slugTaken) {
      throw new ConflictError('Ce lien personnalisé (slug) est déjà utilisé par un autre portfolio.');
    }

    const normalizedSnapshot: CVDocument = {
      ...input.snapshot,
      id: input.cvId,
      docTitle: input.title,
      updatedAt: now.toISOString(),
    };

    const [created] = await tx
      .insert(onlineCvs)
      .values({
        id: crypto.randomUUID(),
        userId: input.userId,
        cvId: input.cvId,
        slug: input.slug,
        title: input.title,
        isPublic: input.isPublic,
        showContact: input.showContact,
        allowPdfDownload: input.allowPdfDownload,
        snapshot: normalizedSnapshot,
        publishedAt: now,
        updatedAt: now,
      })
      .returning();

    return created;
  });
}

export async function createOnlineCvWithDocumentDb(
  db: WemantcheDatabase,
  input: {
    userId: string;
    slug: string;
    title: string;
    isPublic: boolean;
    showContact: boolean;
    allowPdfDownload: boolean;
    snapshot: CVDocument;
  }
): Promise<OnlineCvRow> {
  const now = new Date();
  const cvId = input.snapshot.id || `cv-mcp-${crypto.randomUUID().slice(0, 8)}`;
  const normalizedSnapshot: CVDocument = {
    ...input.snapshot,
    id: cvId,
    docTitle: input.title,
    updatedAt: now.toISOString(),
  };

  return db.transaction(async (tx) => {
    const [slugTaken] = await tx
      .select({ id: onlineCvs.id })
      .from(onlineCvs)
      .where(eq(onlineCvs.slug, input.slug))
      .limit(1);
    if (slugTaken) {
      throw new ConflictError('Ce lien personnalisé (slug) est déjà utilisé par un autre portfolio.');
    }

    const searchText = [
      input.title,
      normalizedSnapshot.personal?.fullName || '',
      normalizedSnapshot.personal?.title || '',
      normalizedSnapshot.personal?.summary || '',
    ]
      .join(' ')
      .trim()
      .slice(0, 4000);

    await tx.insert(cvDocuments).values({
      id: cvId,
      userId: input.userId,
      docTitle: input.title,
      templateId: normalizedSnapshot.templateId || 'mathew-gold',
      accentOverride: normalizedSnapshot.accentOverride ?? null,
      personal: normalizedSnapshot.personal,
      experiences: normalizedSnapshot.experiences || [],
      education: normalizedSnapshot.education || [],
      skills: normalizedSnapshot.skills || [],
      languages: normalizedSnapshot.languages || [],
      certifications: normalizedSnapshot.certifications || [],
      projects: normalizedSnapshot.projects || [],
      internships: normalizedSnapshot.internships || [],
      volunteering: normalizedSnapshot.volunteering || [],
      publications: normalizedSnapshot.publications || [],
      achievements: normalizedSnapshot.achievements || [],
      interests: normalizedSnapshot.interests || [],
      referencesText: normalizedSnapshot.references || '',
      sectionOrder: normalizedSnapshot.sectionOrder || [
        'profile',
        'experiences',
        'education',
        'skills',
        'languages',
        'certifications',
        'projects',
      ],
      hiddenSections: normalizedSnapshot.hiddenSections || [],
      searchText,
      updatedAt: now,
      createdAt: now,
    });

    const [created] = await tx
      .insert(onlineCvs)
      .values({
        id: crypto.randomUUID(),
        userId: input.userId,
        cvId,
        slug: input.slug,
        title: input.title,
        isPublic: input.isPublic,
        showContact: input.showContact,
        allowPdfDownload: input.allowPdfDownload,
        snapshot: normalizedSnapshot,
        publishedAt: now,
        updatedAt: now,
      })
      .returning();

    return created;
  });
}

export async function deleteUserOnlineCvByIdDb(
  db: WemantcheDatabase,
  userId: string,
  onlineCvId: string
): Promise<boolean> {
  const deleted = await db
    .delete(onlineCvs)
    .where(and(eq(onlineCvs.id, onlineCvId), eq(onlineCvs.userId, userId)))
    .returning({ id: onlineCvs.id });
  return deleted.length > 0;
}

export async function applyPortfolioMutationWithRevisionDb(
  db: WemantcheDatabase,
  input: {
    userId: string;
    onlineCvId: string;
    tokenId?: string | null;
    action: string;
    summary: string;
    nextSnapshot: CVDocument;
    nextMeta?: {
      slug?: string;
      title?: string;
      isPublic?: boolean;
      showContact?: boolean;
      allowPdfDownload?: boolean;
    };
  }
): Promise<{ onlineCv: OnlineCvRow; revisionId: string }> {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(onlineCvs)
      .where(and(eq(onlineCvs.id, input.onlineCvId), eq(onlineCvs.userId, input.userId)))
      .limit(1);

    if (!existing) {
      throw new ConflictError('Portfolio introuvable ou non autorisé dans votre espace.');
    }

    const nextSlug = input.nextMeta?.slug ?? existing.slug;
    if (nextSlug !== existing.slug) {
      const [taken] = await tx
        .select({ id: onlineCvs.id })
        .from(onlineCvs)
        .where(eq(onlineCvs.slug, nextSlug))
        .limit(1);
      if (taken && taken.id !== existing.id) {
        throw new ConflictError('Ce lien personnalisé (slug) est déjà utilisé par un autre portfolio.');
      }
    }

    const [revision] = await tx
      .insert(portfolioRevisions)
      .values({
        id: crypto.randomUUID(),
        onlineCvId: existing.id,
        userId: input.userId,
        tokenId: input.tokenId ?? null,
        action: input.action.slice(0, 80),
        summary: input.summary.slice(0, 240),
        previousSnapshot: existing.snapshot,
        previousMeta: {
          slug: existing.slug,
          title: existing.title,
          isPublic: existing.isPublic,
          showContact: existing.showContact,
          allowPdfDownload: existing.allowPdfDownload,
        },
      })
      .returning({ id: portfolioRevisions.id });

    const [updated] = await tx
      .update(onlineCvs)
      .set({
        slug: nextSlug,
        title: input.nextMeta?.title ?? existing.title,
        isPublic: input.nextMeta?.isPublic ?? existing.isPublic,
        showContact: input.nextMeta?.showContact ?? existing.showContact,
        allowPdfDownload: input.nextMeta?.allowPdfDownload ?? existing.allowPdfDownload,
        snapshot: input.nextSnapshot,
        updatedAt: new Date(),
      })
      .where(and(eq(onlineCvs.id, existing.id), eq(onlineCvs.userId, input.userId)))
      .returning();

    // Enforce bounded revision history per portfolio
    await tx.execute(
      sql`DELETE FROM portfolio_revisions
          WHERE online_cv_id = ${existing.id}
            AND id NOT IN (
              SELECT id FROM portfolio_revisions
              WHERE online_cv_id = ${existing.id}
              ORDER BY created_at DESC
              LIMIT ${MAX_REVISIONS_PER_PORTFOLIO}
            )`
    );

    return { onlineCv: updated, revisionId: revision.id };
  });
}

export async function listPortfolioRevisionsDb(
  db: WemantcheDatabase,
  userId: string,
  onlineCvId?: string,
  limit = 25
): Promise<PortfolioRevisionRecord[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const whereClause = onlineCvId
    ? and(eq(portfolioRevisions.userId, userId), eq(portfolioRevisions.onlineCvId, onlineCvId))
    : eq(portfolioRevisions.userId, userId);

  const rows = await db
    .select({
      id: portfolioRevisions.id,
      onlineCvId: portfolioRevisions.onlineCvId,
      portfolioSlug: onlineCvs.slug,
      portfolioTitle: onlineCvs.title,
      action: portfolioRevisions.action,
      summary: portfolioRevisions.summary,
      createdAt: portfolioRevisions.createdAt,
    })
    .from(portfolioRevisions)
    .innerJoin(onlineCvs, eq(portfolioRevisions.onlineCvId, onlineCvs.id))
    .where(whereClause)
    .orderBy(desc(portfolioRevisions.createdAt))
    .limit(safeLimit);

  return rows.map((row) => ({
    id: row.id,
    onlineCvId: row.onlineCvId,
    portfolioSlug: row.portfolioSlug,
    portfolioTitle: row.portfolioTitle,
    action: row.action,
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function rollbackPortfolioRevisionDb(
  db: WemantcheDatabase,
  userId: string,
  revisionId: string,
  tokenId?: string | null,
  expectedOnlineCvId?: string | null
): Promise<{
  onlineCv: OnlineCvRow;
  newRevisionId: string;
  slugConflict: boolean;
  requestedSlug: string;
} | null> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(revisionId);
  if (!isUuid) return null;
  if (
    expectedOnlineCvId &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(expectedOnlineCvId)
  ) {
    return null;
  }

  return db.transaction(async (tx) => {
    const revConditions = [
      eq(portfolioRevisions.id, revisionId),
      eq(portfolioRevisions.userId, userId),
    ];
    if (expectedOnlineCvId) {
      revConditions.push(eq(portfolioRevisions.onlineCvId, expectedOnlineCvId));
    }
    const [rev] = await tx
      .select()
      .from(portfolioRevisions)
      .where(and(...revConditions))
      .limit(1);

    if (!rev) return null;

    const [current] = await tx
      .select()
      .from(onlineCvs)
      .where(and(eq(onlineCvs.id, rev.onlineCvId), eq(onlineCvs.userId, userId)))
      .limit(1);

    if (!current) return null;

    const requestedSlug = rev.previousMeta.slug;
    let restoredSlug = requestedSlug;
    let slugConflict = false;
    if (restoredSlug !== current.slug) {
      const [taken] = await tx
        .select({ id: onlineCvs.id })
        .from(onlineCvs)
        .where(eq(onlineCvs.slug, restoredSlug))
        .limit(1);
      if (taken && taken.id !== current.id) {
        restoredSlug = current.slug;
        slugConflict = true;
      }
    }

    const [rollbackRecord] = await tx
      .insert(portfolioRevisions)
      .values({
        id: crypto.randomUUID(),
        onlineCvId: current.id,
        userId,
        tokenId: tokenId ?? null,
        action: 'rollback_portfolio_revision',
        summary: `Restauration avant « ${rev.summary} »`,
        previousSnapshot: current.snapshot,
        previousMeta: {
          slug: current.slug,
          title: current.title,
          isPublic: current.isPublic,
          showContact: current.showContact,
          allowPdfDownload: current.allowPdfDownload,
        },
      })
      .returning({ id: portfolioRevisions.id });

    const [updated] = await tx
      .update(onlineCvs)
      .set({
        slug: restoredSlug,
        title: rev.previousMeta.title,
        isPublic: rev.previousMeta.isPublic,
        showContact: rev.previousMeta.showContact,
        allowPdfDownload: rev.previousMeta.allowPdfDownload,
        snapshot: rev.previousSnapshot,
        updatedAt: new Date(),
      })
      .where(and(eq(onlineCvs.id, current.id), eq(onlineCvs.userId, userId)))
      .returning();

    await tx.execute(
      sql`DELETE FROM portfolio_revisions
          WHERE online_cv_id = ${current.id}
            AND id NOT IN (
              SELECT id FROM portfolio_revisions
              WHERE online_cv_id = ${current.id}
              ORDER BY created_at DESC
              LIMIT ${MAX_REVISIONS_PER_PORTFOLIO}
            )`
    );

    return {
      onlineCv: updated,
      newRevisionId: rollbackRecord.id,
      slugConflict,
      requestedSlug,
    };
  });
}

// ============================================================================
// Online CV Engagement: Visual History, Contact Messages & Detailed Analytics
// ============================================================================

let engagementTablesReady = false;

export async function ensureOnlineCvEngagementTablesDb(db: WemantcheDatabase): Promise<void> {
  if (engagementTablesReady) return;

  const hasViews = await relationExistsDb(db, 'online_cv_views');
  const hasMessages = await relationExistsDb(db, 'online_cv_messages');
  const hasEvents = await relationExistsDb(db, 'online_cv_events');

  if (hasViews) {
    try {
      await db.execute(
        sql`ALTER TABLE online_cv_views ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'direct'`
      );
    } catch {
      // Ignore permission or duplicate column errors on existing tables
    }
  }

  if (hasMessages && hasEvents) {
    engagementTablesReady = true;
    return;
  }

  const hasOnlineCvs = await relationExistsDb(db, 'online_cvs');
  const hasUsers = await relationExistsDb(db, 'users');
  const onlineCvIdType = await detectColumnTypeDb(db, 'online_cvs', 'id', 'UUID');
  const userIdType = await detectColumnTypeDb(db, 'users', 'id', 'UUID');

  const execCreateWithFallback = async (
    buildSql: (useDefaultUuid: boolean, useFks: boolean) => string
  ): Promise<void> => {
    const attempts: Array<[boolean, boolean]> = [
      [true, true],
      [false, true],
      [false, false],
    ];
    let lastError: unknown = null;
    for (const [useDefaultUuid, useFks] of attempts) {
      try {
        await db.execute(sql.raw(buildSql(useDefaultUuid, useFks)));
        return;
      } catch (err) {
        lastError = err;
        const code = getPgErrorCode(err);
        if (code === '42883' || code === '42804' || code === '42830' || code === '42P01') {
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  };

  if (!hasMessages) {
    await execCreateWithFallback((useDefaultUuid, useFks) => {
      const idDef = useDefaultUuid ? 'UUID PRIMARY KEY DEFAULT gen_random_uuid()' : 'UUID PRIMARY KEY';
      const onlineCvFk =
        useFks && hasOnlineCvs ? ' REFERENCES online_cvs(id) ON DELETE CASCADE' : '';
      const userFk = useFks && hasUsers ? ' REFERENCES users(id) ON DELETE CASCADE' : '';
      return `
        CREATE TABLE IF NOT EXISTS online_cv_messages (
          id ${idDef},
          online_cv_id ${onlineCvIdType} NOT NULL${onlineCvFk},
          user_id ${userIdType} NOT NULL${userFk},
          sender_name TEXT NOT NULL,
          sender_email TEXT NOT NULL,
          company TEXT,
          subject TEXT,
          message TEXT NOT NULL,
          is_read BOOLEAN NOT NULL DEFAULT false,
          ip_hash TEXT,
          source TEXT NOT NULL DEFAULT 'web',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
    });
    for (const idxSql of [
      'CREATE INDEX IF NOT EXISTS online_cv_messages_user_created_idx ON online_cv_messages (user_id, created_at DESC)',
      'CREATE INDEX IF NOT EXISTS online_cv_messages_cv_created_idx ON online_cv_messages (online_cv_id, created_at DESC)',
    ]) {
      try {
        await db.execute(sql.raw(idxSql));
      } catch {
        // Ignore index creation failures on restricted roles
      }
    }
  }

  let eventsReady = hasEvents;
  if (!hasEvents) {
    try {
      await execCreateWithFallback((useDefaultUuid, useFks) => {
        const idDef = useDefaultUuid ? 'UUID PRIMARY KEY DEFAULT gen_random_uuid()' : 'UUID PRIMARY KEY';
        const onlineCvFk =
          useFks && hasOnlineCvs ? ' REFERENCES online_cvs(id) ON DELETE CASCADE' : '';
        return `
          CREATE TABLE IF NOT EXISTS online_cv_events (
            id ${idDef},
            online_cv_id ${onlineCvIdType} NOT NULL${onlineCvFk},
            event_type TEXT NOT NULL,
            target_label TEXT,
            source TEXT NOT NULL DEFAULT 'direct',
            device_type TEXT NOT NULL DEFAULT 'desktop',
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
          )
        `;
      });
      eventsReady = true;
      try {
        await db.execute(
          sql.raw(
            'CREATE INDEX IF NOT EXISTS online_cv_events_cv_created_idx ON online_cv_events (online_cv_id, created_at DESC)'
          )
        );
      } catch {
        // Ignore index creation failures on restricted roles
      }
    } catch (err) {
      console.warn(
        'ensureOnlineCvEngagementTablesDb online_cv_events warning:',
        err instanceof Error ? err.message : err
      );
    }
  }

  for (const alterSql of [
    'ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS company TEXT',
    'ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS subject TEXT',
    'ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT false',
    'ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS ip_hash TEXT',
    "ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'web'",
    'ALTER TABLE online_cv_messages ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()',
    'ALTER TABLE online_cv_events ADD COLUMN IF NOT EXISTS target_label TEXT',
    "ALTER TABLE online_cv_events ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'direct'",
    "ALTER TABLE online_cv_events ADD COLUMN IF NOT EXISTS device_type TEXT NOT NULL DEFAULT 'desktop'",
    'ALTER TABLE online_cv_events ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()',
  ]) {
    try {
      await db.execute(sql.raw(alterSql));
    } catch {
      // Ignore permission or duplicate column errors
    }
  }

  if (eventsReady) {
    engagementTablesReady = true;
  }
}

function isUuidLike(raw: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw);
}

export async function listPortfolioRevisionsWithSnapshotsDb(
  db: WemantcheDatabase,
  userId: string,
  onlineCvId: string,
  limit = 30
): Promise<PortfolioRevisionDetailRecord[]> {
  if (!isUuidLike(onlineCvId)) return [];
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  await ensureMcpTablesDb(db);

  const rows = await db
    .select({
      id: portfolioRevisions.id,
      onlineCvId: portfolioRevisions.onlineCvId,
      portfolioSlug: onlineCvs.slug,
      portfolioTitle: onlineCvs.title,
      action: portfolioRevisions.action,
      summary: portfolioRevisions.summary,
      previousSnapshot: portfolioRevisions.previousSnapshot,
      previousMeta: portfolioRevisions.previousMeta,
      tokenId: portfolioRevisions.tokenId,
      createdAt: portfolioRevisions.createdAt,
    })
    .from(portfolioRevisions)
    .innerJoin(onlineCvs, eq(portfolioRevisions.onlineCvId, onlineCvs.id))
    .where(and(eq(portfolioRevisions.userId, userId), eq(portfolioRevisions.onlineCvId, onlineCvId)))
    .orderBy(desc(portfolioRevisions.createdAt))
    .limit(safeLimit);

  return rows.map((row) => ({
    id: row.id,
    onlineCvId: row.onlineCvId,
    portfolioSlug: row.portfolioSlug,
    portfolioTitle: row.portfolioTitle,
    action: row.action,
    summary: row.summary,
    previousSnapshot: row.previousSnapshot,
    previousMeta: row.previousMeta,
    isMcp: Boolean(row.tokenId) || (!row.action.startsWith('dashboard.') && row.action !== 'rollback_portfolio_revision'),
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function recordPublicOnlineCvEventDb(
  db: WemantcheDatabase,
  slug: string,
  input: {
    eventType: OnlineCvEventType;
    targetLabel?: string | null;
    referrer?: string | null;
    explicitSource?: string | null;
    deviceType?: string;
  }
): Promise<boolean> {
  await ensureOnlineCvEngagementTablesDb(db);
  const [row] = await db
    .select({ id: onlineCvs.id })
    .from(onlineCvs)
    .where(and(eq(onlineCvs.slug, slug), eq(onlineCvs.isPublic, true)))
    .limit(1);
  if (!row) return false;

  const source = classifyTrafficSource(input.explicitSource, input.referrer);
  const cleanLabel = input.targetLabel ? String(input.targetLabel).trim().slice(0, 120) : null;
  await db.insert(onlineCvEvents).values({
    id: crypto.randomUUID(),
    onlineCvId: row.id,
    eventType: input.eventType,
    targetLabel: cleanLabel || null,
    source,
    deviceType: input.deviceType || 'desktop',
  });
  return true;
}

export async function createPublicContactMessageDb(
  db: WemantcheDatabase,
  slug: string,
  input: {
    senderName: string;
    senderEmail: string;
    company?: string | null;
    subject?: string | null;
    message: string;
    ipHash: string;
    source?: string;
  }
): Promise<
  | { ok: true; messageId: string; ownerEmail: string | null; ownerName: string; portfolioTitle: string; onlineCvId: string }
  | { ok: false; status: number; error: string }
> {
  await ensureOnlineCvEngagementTablesDb(db);
  const [cv] = await db
    .select({
      id: onlineCvs.id,
      userId: onlineCvs.userId,
      title: onlineCvs.title,
      isPublic: onlineCvs.isPublic,
      showContact: onlineCvs.showContact,
      snapshot: onlineCvs.snapshot,
    })
    .from(onlineCvs)
    .where(and(eq(onlineCvs.slug, slug), eq(onlineCvs.isPublic, true)))
    .limit(1);

  if (!cv) {
    return { ok: false, status: 404, error: 'Ce CV en ligne est introuvable ou privé.' };
  }
  if (!cv.showContact) {
    return { ok: false, status: 403, error: 'Le formulaire de contact est désactivé sur ce CV.' };
  }

  // Rate limit: max 5 messages per 15 minutes per IP hash on this CV
  const windowStart = new Date(Date.now() - 15 * 60 * 1000);
  const [recentCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(onlineCvMessages)
    .where(
      and(
        eq(onlineCvMessages.onlineCvId, cv.id),
        eq(onlineCvMessages.ipHash, input.ipHash),
        gte(onlineCvMessages.createdAt, windowStart)
      )
    );
  if ((recentCountRow?.count ?? 0) >= 5) {
    return {
      ok: false,
      status: 429,
      error: 'Trop de messages envoyés récemment. Veuillez réessayer dans quelques minutes.',
    };
  }

  const messageId = crypto.randomUUID();
  const cleanSource = classifyTrafficSource(input.source, null);
  await db.insert(onlineCvMessages).values({
    id: messageId,
    onlineCvId: cv.id,
    userId: cv.userId,
    senderName: input.senderName.slice(0, 120),
    senderEmail: input.senderEmail.slice(0, 180),
    company: input.company ? input.company.slice(0, 120) : null,
    subject: input.subject ? input.subject.slice(0, 160) : null,
    message: input.message.slice(0, 3000),
    isRead: false,
    ipHash: input.ipHash,
    source: cleanSource,
  });

  // Track contact_submit event for analytics (best-effort so it never fails the saved message)
  try {
    await db.insert(onlineCvEvents).values({
      id: crypto.randomUUID(),
      onlineCvId: cv.id,
      eventType: 'contact_submit',
      targetLabel: input.company ? input.company.slice(0, 80) : 'Formulaire de contact',
      source: cleanSource,
      deviceType: 'desktop',
    });
  } catch (eventErr) {
    console.warn(
      'Contact analytics event warning:',
      eventErr instanceof Error ? eventErr.message : eventErr
    );
  }

  const [owner] = await db
    .select({ email: users.email, fullName: users.fullName })
    .from(users)
    .where(eq(users.id, cv.userId))
    .limit(1);

  return {
    ok: true,
    messageId,
    ownerEmail: owner?.email || cv.snapshot?.personal?.email || null,
    ownerName: owner?.fullName || cv.snapshot?.personal?.fullName || 'Candidat',
    portfolioTitle: cv.title,
    onlineCvId: cv.id,
  };
}

export async function listOnlineCvMessagesDb(
  db: WemantcheDatabase,
  userId: string,
  onlineCvId?: string,
  options?: { unreadOnly?: boolean; limit?: number }
): Promise<{ messages: OnlineCvMessageRecord[]; unreadCount: number }> {
  await ensureOnlineCvEngagementTablesDb(db);
  const safeLimit = Math.max(1, Math.min(100, Math.floor(options?.limit ?? 50)));
  if (onlineCvId && !isUuidLike(onlineCvId)) {
    return { messages: [], unreadCount: 0 };
  }

  const baseConditions = onlineCvId
    ? and(eq(onlineCvMessages.userId, userId), eq(onlineCvMessages.onlineCvId, onlineCvId))
    : eq(onlineCvMessages.userId, userId);

  const listConditions = options?.unreadOnly
    ? and(baseConditions, eq(onlineCvMessages.isRead, false))
    : baseConditions;

  const rows = await db
    .select()
    .from(onlineCvMessages)
    .where(listConditions)
    .orderBy(desc(onlineCvMessages.createdAt))
    .limit(safeLimit);

  const [unreadRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(onlineCvMessages)
    .where(and(baseConditions, eq(onlineCvMessages.isRead, false)));

  return {
    messages: rows.map((r) => ({
      id: r.id,
      onlineCvId: r.onlineCvId,
      senderName: r.senderName,
      senderEmail: r.senderEmail,
      company: r.company,
      subject: r.subject,
      message: r.message,
      isRead: r.isRead,
      source: r.source,
      createdAt: r.createdAt.toISOString(),
    })),
    unreadCount: unreadRow?.count ?? 0,
  };
}

export async function updateOnlineCvMessageReadDb(
  db: WemantcheDatabase,
  userId: string,
  messageId: string,
  isRead: boolean,
  onlineCvId?: string
): Promise<boolean> {
  if (!isUuidLike(messageId)) return false;
  await ensureOnlineCvEngagementTablesDb(db);
  const conditions =
    onlineCvId && isUuidLike(onlineCvId)
      ? and(
          eq(onlineCvMessages.id, messageId),
          eq(onlineCvMessages.userId, userId),
          eq(onlineCvMessages.onlineCvId, onlineCvId)
        )
      : and(eq(onlineCvMessages.id, messageId), eq(onlineCvMessages.userId, userId));
  const updated = await db
    .update(onlineCvMessages)
    .set({ isRead })
    .where(conditions)
    .returning({ id: onlineCvMessages.id });
  return updated.length > 0;
}

export async function deleteOnlineCvMessageDb(
  db: WemantcheDatabase,
  userId: string,
  messageId: string,
  onlineCvId?: string
): Promise<boolean> {
  if (!isUuidLike(messageId)) return false;
  await ensureOnlineCvEngagementTablesDb(db);
  const conditions =
    onlineCvId && isUuidLike(onlineCvId)
      ? and(
          eq(onlineCvMessages.id, messageId),
          eq(onlineCvMessages.userId, userId),
          eq(onlineCvMessages.onlineCvId, onlineCvId)
        )
      : and(eq(onlineCvMessages.id, messageId), eq(onlineCvMessages.userId, userId));
  const deleted = await db
    .delete(onlineCvMessages)
    .where(conditions)
    .returning({ id: onlineCvMessages.id });
  return deleted.length > 0;
}

export async function getOnlineCvAnalyticsDb(
  db: WemantcheDatabase,
  userId: string,
  onlineCvId: string,
  days = 30
): Promise<OnlineCvAnalytics | null> {
  if (!isUuidLike(onlineCvId)) return null;
  await ensureOnlineCvEngagementTablesDb(db);

  const safeDays = days === 7 || days === 90 ? days : 30;
  const [ownerCv] = await db
    .select({ id: onlineCvs.id, viewsCount: onlineCvs.viewsCount })
    .from(onlineCvs)
    .where(and(eq(onlineCvs.id, onlineCvId), eq(onlineCvs.userId, userId)))
    .limit(1);
  if (!ownerCv) return null;

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (safeDays - 1));

  const viewsRows = await db
    .select({
      viewedAt: onlineCvViews.viewedAt,
      referrer: onlineCvViews.referrer,
      source: onlineCvViews.source,
      deviceType: onlineCvViews.deviceType,
    })
    .from(onlineCvViews)
    .where(and(eq(onlineCvViews.onlineCvId, onlineCvId), gte(onlineCvViews.viewedAt, since)));

  const eventRows = await db
    .select({
      eventType: onlineCvEvents.eventType,
      targetLabel: onlineCvEvents.targetLabel,
      createdAt: onlineCvEvents.createdAt,
    })
    .from(onlineCvEvents)
    .where(and(eq(onlineCvEvents.onlineCvId, onlineCvId), gte(onlineCvEvents.createdAt, since)));

  const [msgCounts] = await db
    .select({
      total: sql<number>`count(*)::int`,
      unread: sql<number>`count(*) filter (where is_read = false)::int`,
    })
    .from(onlineCvMessages)
    .where(eq(onlineCvMessages.onlineCvId, onlineCvId));

  const dayMap = new Map<string, { views: number; clicks: number }>();
  for (let i = 0; i < safeDays; i++) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, { views: 0, clicks: 0 });
  }

  const sourceMap = new Map<string, number>();
  const deviceMap = new Map<string, number>();
  for (const v of viewsRows) {
    const dayKey = v.viewedAt.toISOString().slice(0, 10);
    const bucket = dayMap.get(dayKey);
    if (bucket) bucket.views += 1;

    const src = v.source && v.source !== 'direct'
      ? v.source
      : classifyTrafficSource(null, v.referrer);
    sourceMap.set(src, (sourceMap.get(src) || 0) + 1);

    const dev = v.deviceType || 'desktop';
    deviceMap.set(dev, (deviceMap.get(dev) || 0) + 1);
  }

  const clickTypeMap = new Map<string, number>();
  const targetMap = new Map<string, { label: string; type: string; count: number }>();
  for (const e of eventRows) {
    const dayKey = e.createdAt.toISOString().slice(0, 10);
    const bucket = dayMap.get(dayKey);
    if (bucket) bucket.clicks += 1;

    clickTypeMap.set(e.eventType, (clickTypeMap.get(e.eventType) || 0) + 1);
    if (e.targetLabel) {
      const key = `${e.eventType}::${e.targetLabel}`;
      const existing = targetMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        targetMap.set(key, { label: e.targetLabel, type: e.eventType, count: 1 });
      }
    }
  }

  return {
    onlineCvId,
    days: safeDays,
    totalViews: ownerCv.viewsCount,
    periodViews: viewsRows.length,
    totalClicks: eventRows.length,
    totalMessages: msgCounts?.total ?? 0,
    unreadMessages: msgCounts?.unread ?? 0,
    viewsByDay: Array.from(dayMap.entries()).map(([date, val]) => ({
      date,
      views: val.views,
      clicks: val.clicks,
    })),
    sources: Array.from(sourceMap.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count),
    devices: Array.from(deviceMap.entries())
      .map(([device, count]) => ({ device, count }))
      .sort((a, b) => b.count - a.count),
    clicksByType: Array.from(clickTypeMap.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count),
    topTargets: Array.from(targetMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
  };
}

// ============================================================================
// Public Talent Directory (Opt-In Recruiter Discovery)
// ============================================================================
export async function searchPublicTalentsDb(
  db: WemantcheDatabase,
  params: TalentFilterParams & { limit?: number; offset?: number }
): Promise<TalentDirectoryResponse> {
  await ensureTalentDirectoryColumnsDb(db);

  const safeLimit = Math.min(48, Math.max(1, Math.floor(params.limit ?? 18)));
  const safeOffset = Math.max(0, Math.floor(params.offset ?? 0));

  const rows = await db
    .select({
      slug: onlineCvs.slug,
      title: onlineCvs.title,
      showContact: onlineCvs.showContact,
      allowPdfDownload: onlineCvs.allowPdfDownload,
      availabilityStatus: onlineCvs.availabilityStatus,
      preferredWorkModes: onlineCvs.preferredWorkModes,
      experienceYears: onlineCvs.experienceYears,
      targetSector: onlineCvs.targetSector,
      salaryExpectation: onlineCvs.salaryExpectation,
      viewsCount: onlineCvs.viewsCount,
      updatedAt: onlineCvs.updatedAt,
      snapshot: onlineCvs.snapshot,
    })
    .from(onlineCvs)
    .where(and(eq(onlineCvs.isPublic, true), eq(onlineCvs.isOpenToWork, true)))
    .orderBy(desc(onlineCvs.updatedAt))
    .limit(250);

  const allProfiles = rows.map((row) => buildPublicTalentProfile(row));

  // Build facets from the full opted-in directory so filters always stay helpful
  const sectorMap = new Map<string, number>();
  const locationMap = new Map<string, number>();
  const skillMap = new Map<string, number>();
  let immediateCount = 0;

  for (const profile of allProfiles) {
    if (profile.availabilityStatus === 'immediate') immediateCount += 1;
    if (profile.targetSector) {
      sectorMap.set(profile.targetSector, (sectorMap.get(profile.targetSector) || 0) + 1);
    }
    if (profile.location) {
      locationMap.set(profile.location, (locationMap.get(profile.location) || 0) + 1);
    }
    for (const sk of profile.skills.slice(0, 8)) {
      skillMap.set(sk, (skillMap.get(sk) || 0) + 1);
    }
  }

  const matched = allProfiles.filter((profile) => matchesTalentFilters(profile, params));
  const sorted = sortTalentProfiles(matched, params.sort || 'recent');
  const items = sorted.slice(safeOffset, safeOffset + safeLimit);

  return {
    items,
    total: sorted.length,
    limit: safeLimit,
    offset: safeOffset,
    facets: {
      sectors: Array.from(sectorMap.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
        .slice(0, 20),
      locations: Array.from(locationMap.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
        .slice(0, 20),
      topSkills: Array.from(skillMap.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
        .slice(0, 16),
      totalDirectoryProfiles: allProfiles.length,
      immediateCount,
    },
  };
}

let cvDownloadQuotasEnsured = false;

export async function ensureCvDownloadQuotasTableDb(db: WemantcheDatabase): Promise<void> {
  if (cvDownloadQuotasEnsured) return;
  try {
    const exists = await relationExistsDb(db, 'user_cv_download_quotas');
    if (exists) {
      cvDownloadQuotasEnsured = true;
      return;
    }
    const userIdType = await detectColumnTypeDb(db, 'users', 'id', 'UUID');
    await db.execute(
      sql.raw(`
        CREATE TABLE IF NOT EXISTS user_cv_download_quotas (
          user_id ${userIdType} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          template_id TEXT NOT NULL,
          downloads_count INTEGER NOT NULL DEFAULT 0 CHECK (downloads_count >= 0),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, template_id)
        );
        CREATE INDEX IF NOT EXISTS user_cv_download_quotas_user_idx
          ON user_cv_download_quotas (user_id);
      `)
    );
    cvDownloadQuotasEnsured = true;
  } catch (error) {
    console.error('ensureCvDownloadQuotasTableDb error:', error);
  }
}

export async function getUserCvDownloadQuotasDb(
  db: WemantcheDatabase,
  userId: string
): Promise<CvDownloadQuotaMap> {
  await ensureCvDownloadQuotasTableDb(db);
  const rows = await db
    .select({
      templateId: userCvDownloadQuotas.templateId,
      downloadsCount: userCvDownloadQuotas.downloadsCount,
    })
    .from(userCvDownloadQuotas)
    .where(eq(userCvDownloadQuotas.userId, userId));
  const map: CvDownloadQuotaMap = {};
  for (const row of rows) {
    if (row.templateId && row.downloadsCount > 0) {
      map[row.templateId] = Math.floor(row.downloadsCount);
    }
  }
  return map;
}

export async function consumeCvDownloadQuotaDb(
  db: WemantcheDatabase,
  userId: string,
  templateId: string,
  isAdmin: boolean
): Promise<{
  allowed: boolean;
  quotas: CvDownloadQuotaMap;
  status: CvDownloadQuotaStatus;
}> {
  await ensureCvDownloadQuotasTableDb(db);
  const cleanTemplateId = templateId.trim();

  if (isAdmin) {
    const quotas = await getUserCvDownloadQuotasDb(db, userId);
    return {
      allowed: true,
      quotas,
      status: canDownloadWithQuota({ templateId: cleanTemplateId, quotas, isAdmin: true }),
    };
  }

  return db.transaction(async (tx) => {
    // Lock user row to serialize concurrent export requests safely
    await tx.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`);

    const rows = await tx
      .select({
        templateId: userCvDownloadQuotas.templateId,
        downloadsCount: userCvDownloadQuotas.downloadsCount,
      })
      .from(userCvDownloadQuotas)
      .where(eq(userCvDownloadQuotas.userId, userId));

    const currentMap: CvDownloadQuotaMap = {};
    for (const row of rows) {
      if (row.templateId && row.downloadsCount > 0) {
        currentMap[row.templateId] = Math.floor(row.downloadsCount);
      }
    }

    const check = canDownloadWithQuota({
      templateId: cleanTemplateId,
      quotas: currentMap,
      isAdmin: false,
    });
    if (!check.ok) {
      return {
        allowed: false,
        quotas: currentMap,
        status: check,
      };
    }

    const nextCount = Math.min(
      MAX_DOWNLOADS_PER_TEMPLATE,
      (currentMap[cleanTemplateId] || 0) + 1
    );
    await tx
      .insert(userCvDownloadQuotas)
      .values({
        userId,
        templateId: cleanTemplateId,
        downloadsCount: nextCount,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [userCvDownloadQuotas.userId, userCvDownloadQuotas.templateId],
        set: {
          downloadsCount: nextCount,
          updatedAt: new Date(),
        },
      });

    const nextMap: CvDownloadQuotaMap = { ...currentMap, [cleanTemplateId]: nextCount };
    const updatedCheck = canDownloadWithQuota({
      templateId: cleanTemplateId,
      quotas: nextMap,
      isAdmin: false,
    });
    return {
      allowed: true,
      quotas: nextMap,
      status: updatedCheck,
    };
  });
}

export async function resetUserTemplateDownloadQuotaDb(
  db: WemantcheDatabase,
  userId: string,
  templateId: string
): Promise<CvDownloadQuotaMap> {
  await ensureCvDownloadQuotasTableDb(db);
  await db
    .delete(userCvDownloadQuotas)
    .where(
      and(
        eq(userCvDownloadQuotas.userId, userId),
        eq(userCvDownloadQuotas.templateId, templateId.trim())
      )
    );
  return getUserCvDownloadQuotasDb(db, userId);
}
