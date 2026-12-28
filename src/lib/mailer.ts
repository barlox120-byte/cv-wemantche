import nodemailer, { type Transporter } from 'nodemailer';

declare global {
  var _wemantcheMailer: Transporter | undefined;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASSWORD
  );
}

function getTransporter(): Transporter | null {
  if (!isSmtpConfigured()) return null;

  if (!global._wemantcheMailer) {
    const port = Number(process.env.SMTP_PORT || 465);
    const secureRaw = (process.env.SMTP_SECURE || '').trim().toLowerCase();
    const secure =
      secureRaw === 'true' ||
      secureRaw === '1' ||
      (secureRaw !== 'false' && secureRaw !== '0' && port === 465);

    global._wemantcheMailer = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port: Number.isFinite(port) && port > 0 ? port : 465,
      secure,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        pass: process.env.SMTP_PASSWORD!,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }

  return global._wemantcheMailer;
}

function getSenderAddress(): string {
  const customFrom = process.env.SMTP_FROM?.trim();
  if (customFrom) return customFrom;
  const user = process.env.SMTP_USER?.trim() || 'contact@wemantche.com';
  return `Wemantche CV Go <${user}>`;
}

function getAppUrl(): string {
  const url = process.env.APP_URL?.trim();
  if (url && /^https?:\/\//i.test(url) && !url.includes('MY_APP_URL')) {
    return url.replace(/\/+$/, '');
  }
  return 'https://wemantche.com';
}

function wrapEmailLayout(params: {
  title: string;
  preheader: string;
  bodyHtml: string;
}): string {
  const safeTitle = escapeHtml(params.title);
  const safePreheader = escapeHtml(params.preheader);

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F8FC;font-family:'Segoe UI',Arial,sans-serif;color:#0B1F33;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${safePreheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F8FC;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #DCE7F0;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#063B73 0%,#0057B8 100%);padding:24px 28px;color:#FFFFFF;">
              <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">Wemantche CV Go</div>
              <div style="font-size:12px;opacity:0.88;margin-top:4px;">Studio CV A4 &amp; Assistants Carrière IA</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background-color:#F4F8FC;border-top:1px solid #DCE7F0;font-size:11px;color:#5B7083;line-height:1.5;">
              Cet e-mail a été envoyé automatiquement par <strong>Wemantche CV Go</strong> (${escapeHtml(process.env.SMTP_USER?.trim() || 'contact@wemantche.com')}).<br />
              Si vous n'êtes pas à l'origine de cette demande, ignorez simplement ce message.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendOtpEmail(input: {
  to: string;
  fullName?: string;
  code: string;
  purpose: 'signup' | 'reset';
}): Promise<void> {
  const transporter = getTransporter();
  if (!transporter) {
    throw new Error('Service SMTP non configuré.');
  }

  const safeName = escapeHtml(input.fullName?.trim() || 'Candidat');
  const safeCode = escapeHtml(input.code);
  const isSignup = input.purpose === 'signup';

  const subject = isSignup
    ? `${input.code} — Code de confirmation Wemantche CV Go`
    : `${input.code} — Réinitialisation de mot de passe Wemantche CV Go`;

  const heading = isSignup
    ? 'Confirmez votre adresse e-mail'
    : 'Réinitialisez votre mot de passe';

  const intro = isSignup
    ? `Bonjour ${safeName}, utilisez le code ci-dessous pour finaliser la création de votre compte Wemantche CV Go et recevoir vos 50 crédits de bienvenue :`
    : `Bonjour ${safeName}, utilisez le code ci-dessous pour choisir un nouveau mot de passe sur votre compte Wemantche CV Go :`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: `Votre code de vérification est ${input.code} (valable 10 minutes).`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">${heading}</h1>
      <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#334155;">${intro}</p>
      <div style="margin:0 0 22px;padding:18px 20px;background-color:#EAF2F8;border:1px solid #DCE7F0;border-radius:14px;text-align:center;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#0057B8;margin-bottom:8px;">Code de vérification</div>
        <div style="font-family:'Courier New',monospace;font-size:32px;font-weight:800;letter-spacing:0.24em;color:#063B73;">${safeCode}</div>
      </div>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#5B7083;">
        Ce code expire dans <strong>10 minutes</strong>. Ne le partagez avec personne.
      </p>
    `,
  });

  const text = `${heading}\n\nVotre code de vérification Wemantche CV Go : ${input.code}\nCe code est valable 10 minutes.`;

  await transporter.sendMail({
    from: getSenderAddress(),
    to: input.to,
    subject,
    text,
    html,
  });
}

export async function sendWelcomeEmail(input: {
  to: string;
  fullName: string;
  welcomeCredits: number;
}): Promise<void> {
  const transporter = getTransporter();
  if (!transporter) return;

  const safeName = escapeHtml(input.fullName.trim() || 'Candidat');
  const safeAppUrl = escapeHtml(getAppUrl());
  const subject = 'Bienvenue sur Wemantche CV Go — Compte confirmé';

  const html = wrapEmailLayout({
    title: subject,
    preheader: `Votre compte est activé avec ${input.welcomeCredits} crédits IA offerts.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">Bienvenue, ${safeName} !</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">
        Votre adresse e-mail est confirmée et votre espace personnel <strong>Wemantche CV Go</strong> est prêt.
      </p>
      <div style="margin:0 0 20px;padding:16px 18px;background-color:#EAF2F8;border:1px solid #DCE7F0;border-radius:14px;">
        <div style="font-size:13px;font-weight:700;color:#063B73;">+${input.welcomeCredits} crédits IA offerts</div>
        <div style="font-size:12px;color:#5B7083;margin-top:4px;line-height:1.5;">
          Utilisez vos crédits pour l'import PDF/Word, l'analyseur de score ATS, l'amélioration d'expériences et la préparation d'entretien.
        </div>
      </div>
      <p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#334155;">
        Vous disposez également de <strong>20 modèles de CV A4 100 % gratuits</strong> avec 13 rubriques modulables et export PDF fidèle.
      </p>
      <a href="${safeAppUrl}" style="display:inline-block;padding:12px 22px;background-color:#0057B8;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;border-radius:10px;">
        Accéder à mon espace
      </a>
    `,
  });

  const text = `Bienvenue ${input.fullName} !\n\nVotre compte Wemantche CV Go est confirmé avec +${input.welcomeCredits} crédits IA offerts.\nAccéder à l'application : ${getAppUrl()}`;

  await transporter.sendMail({
    from: getSenderAddress(),
    to: input.to,
    subject,
    text,
    html,
  });
}

export async function sendPasswordResetSuccessEmail(input: {
  to: string;
  fullName: string;
}): Promise<void> {
  const transporter = getTransporter();
  if (!transporter) return;

  const safeName = escapeHtml(input.fullName.trim() || 'Candidat');
  const subject = 'Mot de passe mis à jour — Wemantche CV Go';

  const html = wrapEmailLayout({
    title: subject,
    preheader: 'Le mot de passe de votre compte Wemantche CV Go vient d’être modifié.',
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">Mot de passe mis à jour</h1>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
        Bonjour ${safeName}, votre mot de passe sur <strong>Wemantche CV Go</strong> a bien été réinitialisé.
      </p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#5B7083;">
        Si vous n'êtes pas à l'origine de ce changement, contactez-nous immédiatement à ${escapeHtml(process.env.SMTP_USER?.trim() || 'contact@wemantche.com')}.
      </p>
    `,
  });

  await transporter.sendMail({
    from: getSenderAddress(),
    to: input.to,
    subject,
    text: `Bonjour ${input.fullName}, votre mot de passe Wemantche CV Go a bien été réinitialisé.`,
    html,
  });
}

export async function sendCreditPurchaseEmail(input: {
  to: string;
  fullName: string;
  creditsAdded: number;
  label: string;
  balanceAfter: number;
}): Promise<void> {
  const transporter = getTransporter();
  if (!transporter) return;

  const safeName = escapeHtml(input.fullName.trim() || 'Candidat');
  const safeLabel = escapeHtml(input.label);
  const subject = `Confirmation de recharge (+${input.creditsAdded} crédits) — Wemantche CV Go`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: `Votre solde Wemantche CV Go est désormais de ${input.balanceAfter} crédits.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">Recharge de crédits confirmée</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">
        Bonjour ${safeName}, votre opération <strong>${safeLabel}</strong> a bien été enregistrée.
      </p>
      <div style="padding:14px 18px;background-color:#EAF2F8;border:1px solid #DCE7F0;border-radius:12px;font-size:13px;color:#0B1F33;">
        <div>Crédits ajoutés : <strong>+${input.creditsAdded} crédits</strong></div>
        <div style="margin-top:4px;">Nouveau solde : <strong>${input.balanceAfter} crédits</strong></div>
      </div>
    `,
  });

  await transporter.sendMail({
    from: getSenderAddress(),
    to: input.to,
    subject,
    text: `Bonjour ${input.fullName}, votre recharge (${input.label}) de +${input.creditsAdded} crédits est confirmée. Nouveau solde : ${input.balanceAfter} crédits.`,
    html,
  });
}

export async function sendOnlineCvContactNotificationEmail(input: {
  to: string;
  ownerName: string;
  portfolioTitle: string;
  senderName: string;
  senderEmail: string;
  company?: string | null;
  subject?: string | null;
  message: string;
}): Promise<void> {
  const transporter = getTransporter();
  if (!transporter) return;

  const safeOwner = escapeHtml(input.ownerName.trim() || 'Candidat');
  const safeTitle = escapeHtml(input.portfolioTitle);
  const safeSender = escapeHtml(input.senderName);
  const safeSenderEmail = escapeHtml(input.senderEmail);
  const safeCompany = input.company ? escapeHtml(input.company) : '';
  const safeSubjectLine = input.subject ? escapeHtml(input.subject) : '';
  const safeMessage = escapeHtml(input.message).replace(/\n/g, '<br />');
  const mailSubject = `Nouveau message sur votre CV en ligne « ${input.portfolioTitle} »`;

  const html = wrapEmailLayout({
    title: mailSubject,
    preheader: `${safeSender}${safeCompany ? ` (${safeCompany})` : ''} vous a écrit depuis votre CV en ligne.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0B1F33;">Nouveau message recruteur</h1>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
        Bonjour ${safeOwner}, vous avez reçu un nouveau message depuis votre CV en ligne <strong>${safeTitle}</strong>.
      </p>
      <div style="padding:14px 18px;background-color:#F4F8FC;border:1px solid #DCE7F0;border-radius:12px;font-size:13px;color:#0B1F33;">
        <div><strong>De :</strong> ${safeSender} (${safeSenderEmail})</div>
        ${safeCompany ? `<div style="margin-top:4px;"><strong>Entreprise :</strong> ${safeCompany}</div>` : ''}
        ${safeSubjectLine ? `<div style="margin-top:4px;"><strong>Objet :</strong> ${safeSubjectLine}</div>` : ''}
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid #DCE7F0;line-height:1.6;color:#1E293B;">${safeMessage}</div>
      </div>
      <p style="margin:14px 0 0;font-size:12px;color:#64748B;">
        Connectez-vous à votre tableau de bord Wemantche CV Go pour consulter et gérer tous vos messages.
      </p>
    `,
  });

  await transporter.sendMail({
    from: getSenderAddress(),
    to: input.to,
    replyTo: input.senderEmail,
    subject: mailSubject,
    text: `Nouveau message de ${input.senderName} (${input.senderEmail})${input.company ? ` - ${input.company}` : ''} :\n\n${input.message}`,
    html,
  });
}

