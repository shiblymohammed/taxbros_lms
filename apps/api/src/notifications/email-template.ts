/** Plain, branded HTML email (black and orange), with a text version for every message */

export interface EmailContent {
  greeting: string;
  intro: string;
  /** Label/value facts, e.g. Student: Anjali */
  details?: Array<[string, string | null | undefined]>;
  /** Titled paragraphs, e.g. Review summary */
  sections?: Array<{ title: string; text?: string | null; items?: string[] }>;
  action?: { label: string; url: string; note?: string };
  footer?: string;
}

const ORANGE = '#f7941d';
const INK = '#111827';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const para = (s: string) => escapeHtml(s).replace(/\n/g, '<br>');

export function renderEmail(
  c: EmailContent,
  institute = 'Acharya Professional Accountants'
): { html: string; text: string } {
  const details = (c.details ?? []).filter(([, v]) => v !== null && v !== undefined && v !== '');
  const sections = (c.sections ?? []).filter((s) => s.text || s.items?.length);

  const html = `<!doctype html>
<html><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:10px;overflow:hidden">
<tr><td style="background:${INK};padding:18px 24px;color:#ffffff;font-size:18px;font-weight:bold">
TAX<span style="color:${ORANGE}">BROS</span> <span style="font-weight:normal;font-size:13px;color:#d1d5db">· Acharya Work Tracker</span>
</td></tr>
<tr><td style="height:4px;background:${ORANGE}"></td></tr>
<tr><td style="padding:24px">
<p style="margin:0 0 12px;font-size:15px">${para(c.greeting)}</p>
<p style="margin:0 0 18px;font-size:15px;line-height:1.5">${para(c.intro)}</p>
${
  details.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;margin:0 0 18px">${details
        .map(
          ([k, v], i) =>
            `<tr><td style="padding:8px 12px;font-size:13px;color:#6b7280;width:38%;${i ? 'border-top:1px solid #f3f4f6;' : ''}">${escapeHtml(k)}</td><td style="padding:8px 12px;font-size:14px;font-weight:bold;${i ? 'border-top:1px solid #f3f4f6;' : ''}">${para(String(v))}</td></tr>`
        )
        .join('')}</table>`
    : ''
}
${sections
  .map(
    (s) =>
      `<p style="margin:0 0 6px;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:.04em;color:#6b7280">${escapeHtml(s.title)}</p>` +
      (s.text
        ? `<p style="margin:0 0 14px;font-size:14px;line-height:1.5">${para(s.text)}</p>`
        : '') +
      (s.items?.length
        ? `<ul style="margin:0 0 14px;padding-left:20px;font-size:14px;line-height:1.5">${s.items.map((i) => `<li>${para(i)}</li>`).join('')}</ul>`
        : '')
  )
  .join('')}
${
  c.action
    ? `<p style="margin:22px 0 8px"><a href="${escapeHtml(c.action.url)}" style="display:inline-block;background:${ORANGE};color:${INK};text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">${escapeHtml(c.action.label)}</a></p>` +
      (c.action.note
        ? `<p style="margin:0 0 8px;font-size:12px;color:#6b7280">${para(c.action.note)}</p>`
        : '')
    : ''
}
<p style="margin:22px 0 0;font-size:14px">Regards,<br>Acharya Work Management System<br>${escapeHtml(institute)}</p>
</td></tr>
<tr><td style="padding:14px 24px;background:#f9fafb;font-size:11px;color:#9ca3af">${escapeHtml(
    c.footer ??
      'This is an automatic message from the Acharya Work Tracker. Please do not reply to this email.'
  )}</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    c.greeting,
    '',
    c.intro,
    '',
    ...details.map(([k, v]) => `${k}: ${v}`),
    ...(details.length ? [''] : []),
    ...sections.flatMap((s) => [
      s.title.toUpperCase(),
      ...(s.text ? [s.text] : []),
      ...(s.items ?? []).map((i) => `- ${i}`),
      '',
    ]),
    ...(c.action
      ? [`${c.action.label}: ${c.action.url}`, ...(c.action.note ? [c.action.note] : []), '']
      : []),
    'Regards,',
    'Acharya Work Management System',
    institute,
  ].join('\n');

  return { html, text };
}
