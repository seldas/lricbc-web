import { NextResponse } from 'next/server';
import { getStoragePath } from '@/lib/storage-paths';
import fs from 'fs/promises';
import path from 'path';
import nodemailer from 'nodemailer';

const MAX_MESSAGE_LENGTH = 4000;
function parseList(value: string | undefined) {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item);
}

// To: the church inbox. Cc: the pastor. Both can be changed with env vars.
const CONTACT_RECIPIENTS = parseList(process.env.CONTACT_EMAIL_RECIPIENTS ?? 'church@lricbc.org');
const CONTACT_CC = parseList(process.env.CONTACT_EMAIL_CC ?? 'pastorchunhai@gmail.com');

function escapeHtml(input: string) {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugify(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

async function sendNotification(payload: {
  name: string;
  email: string;
  message: string;
  receivedAt: string;
}) {
  const host = process.env.EMAIL_SMTP_HOST;
  const port = Number(process.env.EMAIL_SMTP_PORT ?? '587');
  const secure = process.env.EMAIL_SMTP_SECURE === 'true';
  const user = process.env.EMAIL_SMTP_USER;
  const pass = process.env.EMAIL_SMTP_PASS;

  if (!host || !user || !pass || CONTACT_RECIPIENTS.length === 0) {
    console.warn('Email notification skipped because SMTP settings are missing or recipient list is empty.');
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  const htmlBody = `<p><strong>Name:</strong> ${escapeHtml(payload.name)}</p>
<p><strong>Email:</strong> ${escapeHtml(payload.email)}</p>
<p><strong>Received At:</strong> ${escapeHtml(payload.receivedAt)}</p>
<p><strong>Message:</strong></p>
<p style="white-space: pre-wrap;">${escapeHtml(payload.message)}</p>`;

  await transporter.sendMail({
    from: `LRICBC Website <${user}>`,
    to: CONTACT_RECIPIENTS,
    cc: CONTACT_CC.length > 0 ? CONTACT_CC : undefined,
    // Replying goes straight to the visitor who wrote in.
    replyTo: { name: payload.name, address: payload.email },
    subject: `New message from ${payload.name.replace(/[\r\n]+/g, ' ').slice(0, 80)}`,
    text: `Name: ${payload.name}\nEmail: ${payload.email}\nReceived At: ${payload.receivedAt}\n\n${payload.message}`,
    html: htmlBody,
  });
}

export async function POST(request: Request) {
  let body: { name?: string; email?: string; message?: string; website?: string };
  try {
    body = await request.json();
  } catch (error) {
    console.error('Failed to parse contact payload', error);
    return NextResponse.json({ error: 'Unable to understand the submitted data.' }, { status: 400 });
  }

  // Honeypot: the "website" field is hidden from people, so only bots fill it.
  // Pretend success so the bot does not retry.
  if ((body.website ?? '').trim()) {
    return NextResponse.json({ ok: true });
  }

  const name = (body.name ?? '').trim();
  const email = (body.email ?? '').trim();
  const message = (body.message ?? '').trim();

  if (!name || !email || !message) {
    return NextResponse.json({ error: 'Name, email, and a message are required.' }, { status: 400 });
  }

  if (name.length > 100 || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Please check your name and email address.' }, { status: 400 });
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ error: 'Message is too long. Please shorten it.' }, { status: 400 });
  }

  const payload = {
    name,
    email,
    message,
    receivedAt: new Date().toISOString(),
    ip: request.headers.get('x-forwarded-for') || 'unknown',
  };

  try {
    const storageDir = getStoragePath('contact-messages');
    await fs.mkdir(storageDir, { recursive: true });

    const identifier = slugify(`${name}-${email}`) || 'contact';
    const fileName = `${Date.now()}-${identifier}.json`;
    const filePath = path.join(storageDir, fileName);

    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf8');

    try {
      await sendNotification(payload);
    } catch (emailError) {
      console.error('Failed to send contact notification email', emailError);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to save contact message', error);
    return NextResponse.json({ error: 'Unable to store your message right now. Please try again later.' }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json(
    { message: 'Use POST to send a contact message.' },
    { status: 405, headers: { Allow: 'POST' } }
  );
}
