/**
 * The email that proves a new account's owner holds its address, sent
 * through the Worker's `send_email` binding (Cloudflare Email Sending).
 *
 * One message in both languages: the server does not know the reader's
 * language at sign-up, and the app's strings live in app/src/i18n, which the
 * Worker does not bundle. Plain text first, so a mail client that blocks
 * HTML still shows the link.
 */
export interface VerificationEmail {
  subject: string;
  text: string;
  html: string;
}

const SUBJECT = 'Confirm your email for ShotLedger / Bekräfta din e-post för ShotLedger';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function verificationEmail(url: string): VerificationEmail {
  const text = [
    'Open this link to confirm your email address and finish creating your ShotLedger account:',
    url,
    '',
    'Only open it if you just created an account or signed in. Otherwise ignore this email: without the link, nobody can use the account.',
    '',
    'Öppna länken för att bekräfta din e-postadress och slutföra ditt ShotLedger-konto:',
    url,
    '',
    'Öppna den bara om du nyss skapade ett konto eller loggade in. Annars kan du strunta i mejlet: utan länken kan ingen använda kontot.',
  ].join('\n');
  const link = `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`;
  const html = [
    '<p>Open this link to confirm your email address and finish creating your ShotLedger account:</p>',
    `<p>${link}</p>`,
    '<p>Only open it if you just created an account or signed in. Otherwise ignore this email: without the link, nobody can use the account.</p>',
    '<hr>',
    '<p>Öppna länken för att bekräfta din e-postadress och slutföra ditt ShotLedger-konto:</p>',
    `<p>${link}</p>`,
    '<p>Öppna den bara om du nyss skapade ett konto eller loggade in. Annars kan du strunta i mejlet: utan länken kan ingen använda kontot.</p>',
  ].join('\n');
  return { subject: SUBJECT, text, html };
}
