import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import multer from 'multer';
import mammoth from 'mammoth';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;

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
