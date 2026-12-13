import { randomUUID } from 'node:crypto';
import nodemailer, { type Transporter } from 'nodemailer';
import { getEnv, type AppEnv } from '@/lib/env';
import type { MailMessage, MailProvider, MailSendResult } from '../contracts';

class ConsoleMailProvider implements MailProvider {
  async send(message: MailMessage): Promise<MailSendResult> {
    const messageId = `console-${randomUUID()}`;
    console.info(
      `[MailProvider:console] id=${messageId} to=${message.to} subject=${JSON.stringify(message.subject)}\n${message.text}`
    );
    return { messageId, provider: 'console' };
  }
}

class SmtpMailProvider implements MailProvider {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(env: AppEnv) {
    this.from = env.MAIL_FROM;
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER!,
        pass: env.SMTP_PASS!,
      },
    });
  }

  async send(message: MailMessage): Promise<MailSendResult> {
    const info = await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return { messageId: info.messageId, provider: 'smtp' };
  }
}

class ResendMailProvider implements MailProvider {
  private readonly apiKey: string;
  private readonly from: string;

  constructor(env: AppEnv) {
    this.apiKey = env.RESEND_API_KEY!;
    this.from = env.MAIL_FROM;
  }

  async send(message: MailMessage): Promise<MailSendResult> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Resend API error (${response.status}): ${errorText}`);
    }

    const payload = (await response.json()) as { id?: string };
    return {
      messageId: payload.id ?? `resend-${randomUUID()}`,
      provider: 'resend',
    };
  }
}

/**
 * Instantiates the configured MailProvider strictly from validated environment settings.
 */
export function createMailProvider(env: AppEnv): MailProvider {
  switch (env.MAIL_PROVIDER) {
    case 'smtp':
      return new SmtpMailProvider(env);
    case 'resend':
      return new ResendMailProvider(env);
    case 'console':
    default:
      return new ConsoleMailProvider();
  }
}

export function getMailProvider(): MailProvider {
  return createMailProvider(getEnv());
}
