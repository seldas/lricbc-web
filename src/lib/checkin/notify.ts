import 'server-only';
import nodemailer from 'nodemailer';
import { CHECKIN_CATEGORIES } from './categories';

// Emails the church inbox (cc the pastor) when someone checks in for the first
// time. Uses the same SMTP settings and recipients as the contact form.

function parseList(value: string | undefined) {
  return (value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
}

function escapeHtml(input: string) {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function notifyNewVisitor(visit: { names: string[]; phone: string; categories: string[] }) {
  const host = process.env.EMAIL_SMTP_HOST;
  const port = Number(process.env.EMAIL_SMTP_PORT ?? '587');
  const secure = process.env.EMAIL_SMTP_SECURE === 'true';
  const user = process.env.EMAIL_SMTP_USER;
  const pass = process.env.EMAIL_SMTP_PASS;
  const to = parseList(process.env.CONTACT_EMAIL_RECIPIENTS ?? 'church@lricbc.org');
  const cc = parseList(process.env.CONTACT_EMAIL_CC ?? 'pastorchunhai@gmail.com');

  if (!host || !user || !pass || to.length === 0) {
    console.warn('New visitor email skipped because SMTP settings are missing.');
    return;
  }

  const categoryLabels = visit.categories.map((id) => {
    const c = CHECKIN_CATEGORIES.find((cat) => cat.id === id);
    return c ? `${c.zh} ${c.en}` : id;
  });
  const time = new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'America/Chicago',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());

  const lines = [
    `姓名 Name: ${visit.names.join('、')}`,
    `電話 Phone: ${visit.phone}`,
    `聚會 Gathering: ${categoryLabels.join('、')}`,
    `時間 Time: ${time}`,
  ];

  const transporter = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });
  await transporter.sendMail({
    from: `LRICBC Website <${user}>`,
    to,
    cc: cc.length ? cc : undefined,
    subject: `新朋友簽到 New visitor: ${visit.names.join(', ').replace(/[\r\n]+/g, ' ').slice(0, 80)}`,
    text: `有新朋友第一次簽到。\nA new visitor checked in for the first time.\n\n${lines.join('\n')}`,
    html: `<p>有新朋友第一次簽到。<br>A new visitor checked in for the first time.</p>${lines
      .map((l) => `<p>${escapeHtml(l)}</p>`)
      .join('')}`,
  });
}
