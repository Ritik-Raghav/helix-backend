import { env } from "../config/env.js";

const escape = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const TEAL = "#1E4A48";
const GOLD = "#B89B6E";
const IVORY = "#F6F1EA";
const TEXT = "#2E2B28";
const MUTED = "#968E85";

const paragraph = (text) =>
  `<p style="margin:0 0 16px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:24px;color:${TEXT};">${escape(text)}</p>`;

const codeBlock = (code) =>
  `<p style="margin:8px 0 24px;font-family:'Courier New',monospace;font-size:32px;letter-spacing:10px;font-weight:bold;color:${TEAL};">${escape(code)}</p>`;

const button = ({ label, url }) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:999px;background:${TEAL};">` +
  `<a href="${escape(url)}" style="display:inline-block;padding:14px 28px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:bold;color:#FAF7F2;text-decoration:none;">${escape(label)}</a>` +
  `</td></tr></table>`;

export function renderEmail({ heading, paragraphs = [], code, action, footnote }) {
  const body = [
    `<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:normal;line-height:32px;color:${TEAL};">${escape(heading)}</h1>`,
    ...paragraphs.map(paragraph),
    code ? codeBlock(code) : "",
    action ? button(action) : "",
    footnote ? `<p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:18px;color:${MUTED};">${escape(footnote)}</p>` : "",
  ].join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(heading)}</title></head>
<body style="margin:0;padding:0;background:${IVORY};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${IVORY};"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td style="padding:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:20px;letter-spacing:6px;color:${TEAL};">HELIXA</td></tr>
<tr><td style="padding:32px;background:#FFFFFF;border:1px solid #E7DFD3;border-top:2px solid ${GOLD};border-radius:16px;">${body}</td></tr>
<tr><td style="padding:20px 8px 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:17px;color:${MUTED};">
HELIXA does not provide emergency care. In an emergency, call your local emergency number.<br>
You are receiving this email about your HELIXA account. <a href="${escape(env.FRONTEND_ORIGIN)}" style="color:${MUTED};">${escape(new URL(env.FRONTEND_ORIGIN).host)}</a>
</td></tr>
</table></td></tr></table></body></html>`;
}

export function renderText({ heading, paragraphs = [], code, action, footnote }) {
  return [heading, "", ...paragraphs.flatMap((text) => [text, ""]), code ? `${code}\n` : "", action ? `${action.label}: ${action.url}\n` : "", footnote ?? ""]
    .join("\n")
    .trim();
}
