import type { MailMessage } from '../contracts';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildInviteEmail(input: {
  name: string;
  setupUrl: string;
}): Omit<MailMessage, 'to'> {
  const safeName = escapeHtml(input.name);
  const safeUrl = escapeHtml(input.setupUrl);
  return {
    subject: 'Set up your Student Management Registry account',
    text: `Hello ${input.name},\n\nYour account is ready. Set your password using this one-time link (valid for 48 hours):\n${input.setupUrl}\n`,
    html: `<p>Hello ${safeName},</p><p>Your Student Management Registry account is ready. Set your password using this one-time link (valid for 48 hours):</p><p><a href="${safeUrl}">${safeUrl}</a></p>`,
  };
}

export function buildResetEmail(input: {
  name: string;
  resetUrl: string;
}): Omit<MailMessage, 'to'> {
  const safeName = escapeHtml(input.name);
  const safeUrl = escapeHtml(input.resetUrl);
  return {
    subject: 'Reset your Student Management Registry password',
    text: `Hello ${input.name},\n\nUse this one-time link to reset your password (valid for 1 hour):\n${input.resetUrl}\n\nIf you did not request this, you can safely ignore this email.\n`,
    html: `<p>Hello ${safeName},</p><p>Use this one-time link to reset your password (valid for 1 hour):</p><p><a href="${safeUrl}">${safeUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  };
}

export function buildTempPasswordEmail(input: {
  name: string;
  email: string;
  tempPassword: string;
  loginUrl: string;
}): Omit<MailMessage, 'to'> {
  const safeName = escapeHtml(input.name);
  const safeEmail = escapeHtml(input.email);
  const safeTemp = escapeHtml(input.tempPassword);
  const safeLogin = escapeHtml(input.loginUrl);
  return {
    subject: 'Your temporary Student Management Registry password',
    text: `Hello ${input.name},\n\nA Registry Administrator issued a temporary password for ${input.email}.\nTemporary password: ${input.tempPassword}\nSign in at: ${input.loginUrl}\nYou will be required to change this password immediately upon login.\n`,
    html: `<p>Hello ${safeName},</p><p>A Registry Administrator issued a temporary password for <strong>${safeEmail}</strong>.</p><p><strong>Temporary password:</strong> <code>${safeTemp}</code></p><p>Sign in at <a href="${safeLogin}">${safeLogin}</a>. You will be required to change this password immediately upon login.</p>`,
  };
}
