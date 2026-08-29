import nodemailer from 'nodemailer';
import { env } from '../config/env';

export interface SendEmailOptions {
  from: string;
  to: string;
  subject: string;
  html: string;
  fromName?: string;
}

export interface SendEmailResult {
  messageId: string;
  previewUrl?: string;
}

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.ETHEREAL_HOST,
      port: env.ETHEREAL_PORT,
      secure: false,
      auth: {
        user: env.ETHEREAL_USER,
        pass: env.ETHEREAL_PASSWORD,
      },
    });
  }
  return transporter;
}

export async function sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  const transport = getTransporter();
  const info = await transport.sendMail({
    from: options.fromName
      ? `"${options.fromName}" <${options.from}>`
      : options.from,
    to: options.to,
    subject: options.subject,
    html: options.html,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  console.log(`[SMTP] Email sent to ${options.to}. MessageId: ${info.messageId}`);
  if (previewUrl) {
    console.log(`[SMTP] Preview URL: ${previewUrl}`);
  }

  return {
    messageId: info.messageId as string,
    previewUrl: previewUrl || undefined,
  };
}
