import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import multer from 'multer';
import mammoth from 'mammoth';
import { getDb, getPool, isDatabaseConfigured } from './src/db/index.ts';
import {
  ConflictError,
  InsufficientCreditsError,
  OtpError,
  checkRegistrationAvailability,
  createEmailOtpRecord,
  createJobApplication,
  deleteCoverLetterDb,
  deleteCvDocument,
  deleteJobApplicationDb,
  findUserByEmail,
  findUserById,
  getWorkspaceForUser,
  recordCreditMovement,
  registerUserWithWelcomeCredits,
  resetUserPasswordByEmail,
  saveAtsAnalysisDb,
  searchUserCvs,
  updateJobApplicationStatusDb,
  updateUserFavoritesDb,
  upsertCoverLetterDb,
  upsertCvDocument,
  verifyAndConsumeEmailOtp,
} from './src/db/queries.ts';
import {
  generateNumericOtp,
  hashOtpCode,
  hashPassword,
  requireSession,
  signSessionToken,
  verifyOtpHash,
  verifyPassword,
  type AuthenticatedRequest,
} from './src/lib/auth.ts';
import {
  isSmtpConfigured,
  sendCreditPurchaseEmail,
  sendOtpEmail,
  sendPasswordResetSuccessEmail,
  sendWelcomeEmail,
} from './src/lib/mailer.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;

const allowedOrigins = new Set(
  [
    ...(process.env.CORS_ORIGIN || '')
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    ...(process.env.APP_URL && /^https?:\/\//i.test(process.env.APP_URL)
      ? [process.env.APP_URL.trim().replace(/\/+$/, '')]
      : []),
    'https://cv.wemantche.com',
  ]
);

app.use('/api', (req, res, next) => {
  const origin = typeof req.headers.origin === 'string'
    ? req.headers.origin.trim().replace(/\/+$/, '')
    : '';
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json({ limit: '2mb' }));

const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max
  },
});

// Initialize GoogleGenAI server-side client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// AI API Endpoints
app.post('/api/ai/enhance-bullet', async (req, res) => {
  try {
    const { text, role } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Texte requis' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `En tant qu'expert en recrutement et rédaction professionnelle pour CV (standard international et marché francophone/africain), améliore cette description de tâche ou d'expérience pour le poste de "${role || 'Professionnel'}". 
Rends-la percutante, orientée résultats avec des verbes d'action forts et des metrics suggérées si pertinent.
Texte original : "${text}"

Réponds uniquement sous forme de JSON structuré avec :
{
  "enhancedText": "Le texte amélioré et percutant",
  "keyHighlight": "Point fort mis en avant"
}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            enhancedText: { type: Type.STRING },
            keyHighlight: { type: Type.STRING }
          },
          required: ['enhancedText', 'keyHighlight']
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    res.json(result);
  } catch (error: any) {
    console.error('Enhance bullet error:', error);
    res.status(500).json({ error: error.message || 'Erreur lors de l\'amélioration par IA' });
  }
});

app.post('/api/ai/ats-analysis', async (req, res) => {
  try {
    const { cvData, jobDescription } = req.body;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyse ce CV par rapport à l'offre d'emploi pour calculer un score ATS (de 0 à 100), identifier les forces, les lacunes et les mots-clés manquants.

CV Data : ${JSON.stringify(cvData)}
Offre d'emploi : ${jobDescription}

Renvoie un JSON strictement structuré :
{
  "atsScore": 85,
  "summary": "Résumé de l'adéquation",
  "strengths": ["Force 1", "Force 2"],
  "weaknesses": ["Lacune 1"],
  "missingKeywords": ["Mot-clé 1", "Mot-clé 2"],
  "recommendations": ["Recommandation 1"]
}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            atsScore: { type: Type.INTEGER },
            summary: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ['atsScore', 'summary', 'strengths', 'weaknesses', 'missingKeywords', 'recommendations']
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    res.json(result);
  } catch (error: any) {
    console.error('ATS Analysis error:', error);
    res.status(500).json({ error: error.message || 'Erreur lors de l\'analyse ATS' });
  }
});

app.post('/api/ai/interview-prep', async (req, res) => {
  try {
    const { targetJob, cvSummary } = req.body;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Génère 5 questions d'entretien d'embauche pertinentes et des conseils pour y répondre pour le poste de "${targetJob}", en tenant compte du profil : ${cvSummary}.

Renvoie un JSON structuré :
{
  "questions": [
    {
      "question": "Question 1",
      "intention": "Ce que cherche à évaluer le recruteur",
      "advice": "Conseil pour réussir sa réponse"
    }
  ]
}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  intention: { type: Type.STRING },
                  advice: { type: Type.STRING }
                },
                required: ['question', 'intention', 'advice']
              }
            }
          },
          required: ['questions']
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    res.json(result);
  } catch (error: any) {
    console.error('Interview prep error:', error);
    res.status(500).json({ error: error.message || 'Erreur lors de la préparation d\'entretien' });
  }
});

app.post('/api/ai/cover-letter', async (req, res) => {
  try {
    const { cvData, targetRole, company, recipientName, tone, jobDescription } = req.body ?? {};
    const cleanRole = typeof targetRole === 'string' ? targetRole.trim() : '';
    const cleanCompany = typeof company === 'string' ? company.trim() : '';
    const cleanTone = typeof tone === 'string' ? tone.trim() : 'moderne';
    const cleanJobDesc = typeof jobDescription === 'string' ? jobDescription.trim() : '';
    const cleanRecipient = typeof recipientName === 'string' ? recipientName.trim() : '';

    if (!cleanRole && !cleanCompany && !cleanJobDesc) {
      return res.status(400).json({
        error: 'Précisez au moins le poste ciblé, l’entreprise ou l’offre d’emploi.',
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Rédige une lettre de motivation professionnelle en français (format A4, 240 à 320 mots au total, sans aucun texte entre crochets ni variables à remplacer) adaptée au marché francophone et international.

Données réelles du candidat (CV) :
${JSON.stringify(cvData || {})}

Cible de la candidature :
- Poste visé : ${cleanRole || 'Selon profil du CV'}
- Entreprise : ${cleanCompany || 'Entreprise ciblée'}
- Destinataire : ${cleanRecipient || 'Direction des Ressources Humaines'}
- Ton souhaité : ${cleanTone} (formel | moderne | percutant | academique)
- Offre d'emploi / Contexte : ${cleanJobDesc || 'Non précisé'}

RÈGLES STRICTES :
1. Appuie-toi uniquement sur les vraies compétences, expériences et formations présentes dans cvData (n'invente aucun diplôme, employeur ou chiffre fictif).
2. Rédige des paragraphes fluides, crédibles et percutants prêts à être imprimés sur une page A4.
3. Réponds uniquement en JSON strict.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            objectLine: { type: Type.STRING },
            salutation: { type: Type.STRING },
            hook: { type: Type.STRING },
            valuePitch: { type: Type.STRING },
            companyFit: { type: Type.STRING },
            closing: { type: Type.STRING },
          },
          required: ['objectLine', 'salutation', 'hook', 'valuePitch', 'companyFit', 'closing'],
        },
      },
    });

    const result = JSON.parse(response.text || '{}');
    return res.json(result);
  } catch (error: any) {
    console.error('Cover letter AI error:', error);
    return res.status(500).json({
      error: error?.message || 'Erreur lors de la rédaction de la lettre par IA.',
    });
  }
});

// Agent 1: Extracteur de texte brut depuis PDF / Word (.docx) / TXT
app.post('/api/ai/cv-import/extract', (req, res) => {
  cvUpload.single('file')(req, res, async (uploadErr: any) => {
    if (uploadErr) {
      if (uploadErr.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: 'Le fichier dépasse la taille maximale autorisée de 10 Mo.',
        });
      }
      return res.status(400).json({
        error: uploadErr.message || 'Erreur lors de la réception du fichier.',
      });
    }

    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Aucun fichier reçu.' });
      }

      const originalName = file.originalname || 'cv-importe';
      const ext = path.extname(originalName).toLowerCase();
      const mime = (file.mimetype || '').toLowerCase();

      if (ext === '.doc') {
        return res.status(422).json({
          error:
            'Le format Word ancien (.doc) n’est pas pris en charge directement. Enregistrez votre document en .docx ou .pdf puis réessayez.',
        });
      }

      const isPdf = ext === '.pdf' || mime === 'application/pdf';
      const isDocx =
        ext === '.docx' ||
        mime ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const isTxt = ext === '.txt' || mime === 'text/plain';

      if (!isPdf && !isDocx && !isTxt) {
        return res.status(415).json({
          error:
            'Format non pris en charge. Importez un fichier PDF (.pdf), Word (.docx) ou texte (.txt).',
        });
      }

      let extractedText = '';
      let sourceFormat = 'Document';

      if (isTxt) {
        sourceFormat = 'Texte (.txt)';
        extractedText = file.buffer.toString('utf8').trim();
      } else if (isDocx) {
        sourceFormat = 'Word (.docx)';
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        extractedText = (result.value || '').trim();
      } else if (isPdf) {
        sourceFormat = 'PDF';
        const pdfResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: 'application/pdf',
                  data: file.buffer.toString('base64'),
                },
              },
              {
                text: 'Extrais intégralement et mot pour mot tout le texte lisible contenu dans ce document PDF dans son ordre de lecture naturel.',
              },
            ],
          },
          config: {
            systemInstruction:
              "Tu es l'Agent Extracteur de texte de Wemantche. Transcris mot pour mot uniquement le texte visible dans le PDF, sans résumer, sans reformuler, sans corriger et sans rien ajouter d'autre.",
          },
        });
        extractedText = (pdfResponse.text || '').trim();
      }

      if (!extractedText || extractedText.length < 15) {
        return res.status(422).json({
          error:
            "Aucun texte lisible n'a pu être extrait de ce document. Vérifiez que le fichier n'est pas vide ou protégé par mot de passe.",
        });
      }

      const lineCount = extractedText
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0).length;

      return res.json({
        extractedText,
        fileName: originalName,
        sourceFormat,
        charCount: extractedText.length,
        lineCount,
      });
    } catch (error: any) {
      console.error('CV extract agent error:', error);
      return res.status(500).json({
        error:
          error?.message ||
          "Erreur de l'Agent Extracteur lors de la lecture du document.",
      });
    }
  });
});

// Agent 2: Remplisseur JSON IA (strictement sans rien inventer ni ajouter)
app.post('/api/ai/cv-import/fill', async (req, res) => {
  try {
    const rawText = typeof req.body?.extractedText === 'string'
      ? req.body.extractedText.trim()
      : '';
    const fileName = typeof req.body?.fileName === 'string'
      ? req.body.fileName.trim()
      : '';

    if (!rawText || rawText.length < 15) {
      return res.status(400).json({
        error: 'Texte extrait requis pour alimenter l’Agent Remplisseur JSON.',
      });
    }

    const boundedText = rawText.slice(0, 80000);

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Voici le texte brut extrait du CV (${fileName || 'document'}).\nRange chaque information exactement dans la case JSON correspondante sans rien ajouter d'autre :\n\n---\n${boundedText}\n---`,
      config: {
        systemInstruction:
          "Tu es l'Agent Remplisseur JSON de Wemantche. Ta mission unique est de trier, classer et ranger fidèlement les informations du texte source dans les champs du schéma JSON.\nRÈGLES STRICTES :\n1. N'AJOUTE, n'invente, ne reformule avec de faux détails et n'extrapole JAMAIS aucune information absente du texte fourni.\n2. Si une rubrique ou un champ est absent du texte source, laisse impérativement une chaîne vide \"\" ou un tableau vide [].\n3. Pour skills.level (entier de 1 à 5), utilise 4 si aucun niveau chiffré n'est mentionné.\n4. Pour docTitle, utilise simplement le nom ou le titre du poste trouvé dans le CV (ou \"CV importé\" si absent).",
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            docTitle: { type: Type.STRING },
            personal: {
              type: Type.OBJECT,
              properties: {
                fullName: { type: Type.STRING },
                title: { type: Type.STRING },
                email: { type: Type.STRING },
                phone: { type: Type.STRING },
                location: { type: Type.STRING },
                linkedin: { type: Type.STRING },
                website: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
              required: [
                'fullName',
                'title',
                'email',
                'phone',
                'location',
                'linkedin',
                'website',
                'summary',
              ],
            },
            experiences: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  role: { type: Type.STRING },
                  company: { type: Type.STRING },
                  location: { type: Type.STRING },
                  period: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ['role', 'company', 'location', 'period', 'description'],
              },
            },
            education: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  degree: { type: Type.STRING },
                  school: { type: Type.STRING },
                  year: { type: Type.STRING },
                  details: { type: Type.STRING },
                },
                required: ['degree', 'school', 'year', 'details'],
              },
            },
            skills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  level: { type: Type.INTEGER },
                },
                required: ['name', 'level'],
              },
            },
            languages: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  level: { type: Type.STRING },
                },
                required: ['name', 'level'],
              },
            },
            certifications: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  issuer: { type: Type.STRING },
                  year: { type: Type.STRING },
                },
                required: ['title', 'issuer', 'year'],
              },
            },
            projects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  role: { type: Type.STRING },
                  period: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ['title', 'role', 'period', 'description'],
              },
            },
            internships: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  role: { type: Type.STRING },
                  company: { type: Type.STRING },
                  location: { type: Type.STRING },
                  period: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ['role', 'company', 'location', 'period', 'description'],
              },
            },
            volunteering: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  role: { type: Type.STRING },
                  company: { type: Type.STRING },
                  location: { type: Type.STRING },
                  period: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ['role', 'company', 'location', 'period', 'description'],
              },
            },
            publications: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            achievements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            interests: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            references: { type: Type.STRING },
          },
          required: [
            'docTitle',
            'personal',
            'experiences',
            'education',
            'skills',
            'languages',
            'certifications',
            'projects',
            'internships',
            'volunteering',
            'publications',
            'achievements',
            'interests',
            'references',
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');

    const safeStr = (val: unknown) =>
      typeof val === 'string' ? val.trim() : '';

    const sanitizeExpList = (arr: unknown) =>
      Array.isArray(arr)
        ? arr
            .filter((item) => item && typeof item === 'object')
            .map((item: any) => ({
              role: safeStr(item.role),
              company: safeStr(item.company),
              location: safeStr(item.location),
              period: safeStr(item.period),
              description: safeStr(item.description),
            }))
            .filter((item) => item.role || item.company || item.description)
        : [];

    const sanitizeStrList = (arr: unknown) =>
      Array.isArray(arr)
        ? arr.map((s) => safeStr(s)).filter(Boolean)
        : [];

    const personalRaw = parsed?.personal && typeof parsed.personal === 'object'
      ? parsed.personal
      : {};

    const structuredCv = {
      docTitle:
        safeStr(parsed?.docTitle) ||
        (safeStr(personalRaw.fullName)
          ? `CV — ${safeStr(personalRaw.fullName)}`
          : fileName.replace(/\.[^.]+$/, '') || 'CV importé'),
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
      experiences: sanitizeExpList(parsed?.experiences),
      education: Array.isArray(parsed?.education)
        ? parsed.education
            .filter((item: unknown) => item && typeof item === 'object')
            .map((item: any) => ({
              degree: safeStr(item.degree),
              school: safeStr(item.school),
              year: safeStr(item.year),
              details: safeStr(item.details),
            }))
            .filter((item: any) => item.degree || item.school)
        : [],
      skills: Array.isArray(parsed?.skills)
        ? parsed.skills
            .filter((item: unknown) => item && typeof item === 'object')
            .map((item: any) => ({
              name: safeStr(item.name),
              level: Math.min(5, Math.max(1, Number(item.level) || 4)),
            }))
            .filter((item: any) => item.name)
        : [],
      languages: Array.isArray(parsed?.languages)
        ? parsed.languages
            .filter((item: unknown) => item && typeof item === 'object')
            .map((item: any) => ({
              name: safeStr(item.name),
              level: safeStr(item.level),
            }))
            .filter((item: any) => item.name)
        : [],
      certifications: Array.isArray(parsed?.certifications)
        ? parsed.certifications
            .filter((item: unknown) => item && typeof item === 'object')
            .map((item: any) => ({
              title: safeStr(item.title),
              issuer: safeStr(item.issuer),
              year: safeStr(item.year),
            }))
            .filter((item: any) => item.title || item.issuer)
        : [],
      projects: Array.isArray(parsed?.projects)
        ? parsed.projects
            .filter((item: unknown) => item && typeof item === 'object')
            .map((item: any) => ({
              title: safeStr(item.title),
              role: safeStr(item.role),
              period: safeStr(item.period),
              description: safeStr(item.description),
            }))
            .filter((item: any) => item.title || item.description)
        : [],
      internships: sanitizeExpList(parsed?.internships),
      volunteering: sanitizeExpList(parsed?.volunteering),
      publications: sanitizeStrList(parsed?.publications),
      achievements: sanitizeStrList(parsed?.achievements),
      interests: sanitizeStrList(parsed?.interests),
      references: safeStr(parsed?.references),
    };

    const filledSections: string[] = [];
    if (structuredCv.personal.fullName || structuredCv.personal.summary) filledSections.push('profile');
    if (structuredCv.experiences.length) filledSections.push('experiences');
    if (structuredCv.education.length) filledSections.push('education');
    if (structuredCv.skills.length) filledSections.push('skills');
    if (structuredCv.languages.length) filledSections.push('languages');
    if (structuredCv.certifications.length) filledSections.push('certifications');
    if (structuredCv.projects.length) filledSections.push('projects');
    if (structuredCv.internships.length) filledSections.push('internships');
    if (structuredCv.volunteering.length) filledSections.push('volunteering');
    if (structuredCv.publications.length) filledSections.push('publications');
    if (structuredCv.achievements.length) filledSections.push('achievements');
    if (structuredCv.interests.length) filledSections.push('interests');
    if (structuredCv.references) filledSections.push('references');

    return res.json({
      structuredCv,
      filledSections,
    });
  } catch (error: any) {
    console.error('CV fill agent error:', error);
    return res.status(500).json({
      error:
        error?.message ||
        "Erreur de l'Agent Remplisseur JSON lors de la structuration du CV.",
    });
  }
});

// ============================================================================
// PostgreSQL 16/17 + Drizzle ORM Auth & Workspace Routes
// ============================================================================

app.post('/api/auth/send-otp', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }
  if (!isSmtpConfigured()) {
    return res.status(503).json({
      error: 'Service e-mail SMTP non configuré sur le serveur.',
    });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }
    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Nom complet requis (2 caractères minimum).' });
    }

    await checkRegistrationAvailability(db, email, username);

    const code = generateNumericOtp();
    const codeHash = hashOtpCode(email, 'signup', code);

    await createEmailOtpRecord(db, {
      email,
      purpose: 'signup',
      codeHash,
      ttlMinutes: 10,
      cooldownSeconds: 45,
    });

    await sendOtpEmail({
      to: email,
      fullName,
      code,
      purpose: 'signup',
    });

    return res.json({
      ok: true,
      expiresInMinutes: 10,
      message: `Un code de confirmation à 6 chiffres a été envoyé à ${email}.`,
    });
  } catch (error) {
    if (error instanceof ConflictError) {
      return res.status(409).json({ error: error.message });
    }
    if (error instanceof OtpError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Send signup OTP error:', error);
    return res.status(502).json({
      error: 'Impossible d’envoyer l’e-mail de confirmation pour le moment. Vérifiez votre adresse et la configuration SMTP.',
    });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const otpCode = typeof req.body?.otpCode === 'string' ? req.body.otpCode.trim() : '';
    const initialCv = req.body?.initialCv;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }
    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Nom complet requis (2 caractères minimum).' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
    }
    if (!/^\d{6}$/.test(otpCode)) {
      return res.status(400).json({
        error: 'Veuillez saisir le code de confirmation à 6 chiffres reçu par e-mail.',
      });
    }

    await verifyAndConsumeEmailOtp(db, {
      email,
      purpose: 'signup',
      verifyCodeFn: (expectedHash) => verifyOtpHash(email, 'signup', otpCode, expectedHash),
    });

    const passwordHash = hashPassword(password);
    const { user, welcomeTransaction, initialCv: savedInitialCv } =
      await registerUserWithWelcomeCredits(db, {
        email,
        username,
        fullName,
        passwordHash,
        initialCv,
      });

    const token = signSessionToken({
      uid: user.id,
      email: user.email,
      role: user.role,
    });

    void sendWelcomeEmail({
      to: user.email,
      fullName: user.fullName,
      welcomeCredits: 50,
    }).catch((mailErr) => {
      console.error('Welcome email send error:', mailErr);
    });

    return res.status(201).json({
      token,
      user,
      welcomeTransaction,
      initialCv: savedInitialCv,
    });
  } catch (error) {
    if (error instanceof OtpError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    if (error instanceof ConflictError) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Register error:', error);
    return res.status(500).json({ error: 'Impossible de finaliser l’inscription.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }
  if (!isSmtpConfigured()) {
    return res.status(503).json({
      error: 'Service e-mail SMTP non configuré sur le serveur.',
    });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }

    const userRow = await findUserByEmail(db, email);
    if (userRow) {
      const code = generateNumericOtp();
      const codeHash = hashOtpCode(email, 'reset', code);

      await createEmailOtpRecord(db, {
        email,
        purpose: 'reset',
        codeHash,
        ttlMinutes: 10,
        cooldownSeconds: 45,
      });

      await sendOtpEmail({
        to: email,
        fullName: userRow.fullName,
        code,
        purpose: 'reset',
      });
    }

    return res.json({
      ok: true,
      message:
        'Si un compte correspond à cette adresse e-mail, un code de réinitialisation à 6 chiffres vient d’être envoyé.',
    });
  } catch (error) {
    if (error instanceof OtpError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Forgot password OTP error:', error);
    return res.status(502).json({
      error: 'Impossible d’envoyer l’e-mail de réinitialisation pour le moment.',
    });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const otpCode = typeof req.body?.otpCode === 'string' ? req.body.otpCode.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    }
    if (!/^\d{6}$/.test(otpCode)) {
      return res.status(400).json({ error: 'Le code de réinitialisation doit contenir 6 chiffres.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({
        error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
      });
    }

    await verifyAndConsumeEmailOtp(db, {
      email,
      purpose: 'reset',
      verifyCodeFn: (expectedHash) => verifyOtpHash(email, 'reset', otpCode, expectedHash),
    });

    const newPasswordHash = hashPassword(newPassword);
    const updatedUser = await resetUserPasswordByEmail(db, email, newPasswordHash);
    if (!updatedUser) {
      return res.status(404).json({ error: 'Compte introuvable.' });
    }

    void sendPasswordResetSuccessEmail({
      to: updatedUser.email,
      fullName: updatedUser.fullName,
    }).catch((mailErr) => {
      console.error('Password reset confirmation email error:', mailErr);
    });

    return res.json({
      ok: true,
      message: 'Votre mot de passe a été mis à jour. Vous pouvez maintenant vous connecter.',
    });
  } catch (error) {
    if (error instanceof OtpError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Reset password error:', error);
    return res.status(500).json({ error: 'Impossible de réinitialiser le mot de passe.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'E-mail et mot de passe requis.' });
    }

    const userRow = await findUserByEmail(db, email);
    if (!userRow || !verifyPassword(password, userRow.passwordHash)) {
      return res.status(401).json({ error: 'Identifiants incorrects.' });
    }

    const workspace = await getWorkspaceForUser(db, userRow.id);
    if (!workspace) {
      return res.status(404).json({ error: 'Compte introuvable.' });
    }

    const token = signSessionToken({
      uid: userRow.id,
      email: userRow.email,
      role: userRow.role,
    });

    return res.json({
      token,
      ...workspace,
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Erreur lors de la connexion.' });
  }
});

app.get('/api/db/workspace', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const workspace = await getWorkspaceForUser(db, req.session!.uid);
    if (!workspace) {
      return res.status(404).json({ error: 'Espace introuvable.' });
    }
    return res.json(workspace);
  } catch (error) {
    console.error('Workspace load error:', error);
    return res.status(500).json({ error: 'Erreur lors du chargement de l’espace.' });
  }
});

app.put('/api/db/cvs/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const cvPayload = req.body?.cv;
    if (!cvPayload || typeof cvPayload !== 'object' || cvPayload.id !== req.params.id) {
      return res.status(400).json({ error: 'Document CV invalide.' });
    }
    const saved = await upsertCvDocument(db, req.session!.uid, cvPayload);
    return res.json({ cv: saved });
  } catch (error) {
    if (error instanceof ConflictError) {
      return res.status(403).json({ error: error.message });
    }
    console.error('Save CV error:', error);
    return res.status(500).json({ error: 'Erreur lors de la sauvegarde du CV.' });
  }
});

app.get('/api/db/cvs/search', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const skill = typeof req.query.skill === 'string' ? req.query.skill : undefined;
    const results = await searchUserCvs(db, req.session!.uid, q, skill);
    return res.json({ results });
  } catch (error) {
    console.error('Search CV error:', error);
    return res.status(500).json({ error: 'Erreur lors de la recherche.' });
  }
});

app.delete('/api/db/cvs/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const deleted = await deleteCvDocument(db, req.session!.uid, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'CV introuvable.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    console.error('Delete CV error:', error);
    return res.status(500).json({ error: 'Erreur lors de la suppression du CV.' });
  }
});

app.put('/api/db/letters/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const letterPayload = req.body?.letter;
    if (!letterPayload || typeof letterPayload !== 'object' || letterPayload.id !== req.params.id) {
      return res.status(400).json({ error: 'Lettre de motivation invalide.' });
    }
    const saved = await upsertCoverLetterDb(db, req.session!.uid, letterPayload);
    return res.json({ letter: saved });
  } catch (error) {
    if (error instanceof ConflictError) {
      return res.status(403).json({ error: error.message });
    }
    console.error('Save cover letter error:', error);
    return res.status(500).json({ error: 'Erreur lors de la sauvegarde de la lettre.' });
  }
});

app.delete('/api/db/letters/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const deleted = await deleteCoverLetterDb(db, req.session!.uid, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Lettre introuvable.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    console.error('Delete cover letter error:', error);
    return res.status(500).json({ error: 'Erreur lors de la suppression de la lettre.' });
  }
});

app.post('/api/db/credits/move', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const type = req.body?.type;
    const amount = Number(req.body?.amount);
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';

    if (
      !['credit.purchase', 'credit.spend', 'credit.refund'].includes(type) ||
      !Number.isInteger(amount) ||
      amount === 0 ||
      !label
    ) {
      return res.status(400).json({ error: 'Paramètres de transaction invalides.' });
    }
    if (type === 'credit.spend' && amount > 0) {
      return res.status(400).json({ error: 'Une dépense doit avoir un montant négatif.' });
    }
    if ((type === 'credit.purchase' || type === 'credit.refund') && amount < 0) {
      return res.status(400).json({ error: 'Un crédit doit avoir un montant positif.' });
    }

    const result = await recordCreditMovement(db, {
      userId: req.session!.uid,
      type,
      amount,
      label,
    });

    if (type === 'credit.purchase') {
      void findUserById(db, req.session!.uid)
        .then((userRow) => {
          if (!userRow) return;
          return sendCreditPurchaseEmail({
            to: userRow.email,
            fullName: userRow.fullName,
            creditsAdded: amount,
            label,
            balanceAfter: result.balanceAfter,
          });
        })
        .catch((mailErr) => {
          console.error('Credit purchase email error:', mailErr);
        });
    }

    return res.json(result);
  } catch (error) {
    if (error instanceof InsufficientCreditsError) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Credit move error:', error);
    return res.status(500).json({ error: 'Erreur lors de la mise à jour des crédits.' });
  }
});

app.post('/api/db/applications', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const payload = req.body?.application;
    if (!payload?.company || !payload?.role || !payload?.cvId) {
      return res.status(400).json({ error: 'Informations de candidature incomplètes.' });
    }
    const created = await createJobApplication(db, req.session!.uid, payload);
    return res.status(201).json({ application: created });
  } catch (error) {
    console.error('Create application error:', error);
    return res.status(500).json({ error: 'Erreur lors de l’ajout de la candidature.' });
  }
});

app.patch('/api/db/applications/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const status = req.body?.status;
    if (!['todo', 'applied', 'interview', 'offer', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Statut invalide.' });
    }
    const updated = await updateJobApplicationStatusDb(
      db,
      req.session!.uid,
      req.params.id,
      status
    );
    if (!updated) {
      return res.status(404).json({ error: 'Candidature introuvable.' });
    }
    return res.json({ application: updated });
  } catch (error) {
    console.error('Update application error:', error);
    return res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

app.delete('/api/db/applications/:id', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const deleted = await deleteJobApplicationDb(db, req.session!.uid, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Candidature introuvable.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    console.error('Delete application error:', error);
    return res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
});

app.put('/api/db/favorites', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const ids = Array.isArray(req.body?.favoriteTemplateIds)
      ? req.body.favoriteTemplateIds.filter((id: unknown) => typeof id === 'string')
      : [];
    await updateUserFavoritesDb(db, req.session!.uid, ids);
    return res.json({ ok: true });
  } catch (error) {
    console.error('Update favorites error:', error);
    return res.status(500).json({ error: 'Erreur lors de la sauvegarde des favoris.' });
  }
});

app.post('/api/db/ats-analyses', requireSession, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Base PostgreSQL non configurée.' });
  }

  try {
    const { cvId, atsScore, jobExcerpt, result } = req.body ?? {};
    if (!cvId || typeof atsScore !== 'number' || !result) {
      return res.status(400).json({ error: 'Données d’analyse ATS incomplètes.' });
    }
    const saved = await saveAtsAnalysisDb(db, {
      userId: req.session!.uid,
      cvId,
      atsScore,
      jobExcerpt: typeof jobExcerpt === 'string' ? jobExcerpt : '',
      result,
    });
    return res.status(201).json({ id: saved.id });
  } catch (error) {
    console.error('Save ATS analysis error:', error);
    return res.status(500).json({ error: 'Erreur lors de la sauvegarde de l’analyse ATS.' });
  }
});

app.get('/api/db/health', async (_req, res) => {
  const configured = isDatabaseConfigured();
  const smtp = isSmtpConfigured();
  if (!configured) {
    return res.status(503).json({ configured: false, connected: false, smtp });
  }
  const pool = getPool();
  if (!pool) {
    return res.status(503).json({ configured: false, connected: false, smtp });
  }
  try {
    await pool.query('SELECT 1');
    return res.json({ configured: true, connected: true, smtp });
  } catch (error) {
    console.error('Database health check failed:', error);
    return res.status(503).json({ configured: true, connected: false, smtp });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Wemantche CV Go SaaS running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
