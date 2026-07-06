// Approval email via Resend (matches the Nyquest stack).
// Env-gated: if RESEND_API_KEY is unset the send is a logged no-op, so the
// approval flow works with or without email configured.
//
//   RESEND_API_KEY   send-capable Resend key (domain must be verified in Resend)
//   MAIL_FROM        default: ZOIDLAB <clearance@zoidlab.ai>
//   MAIL_REPLY_TO    default: hello@zoidlab.ai
//   PUBLIC_BASE      default: https://zoidlab.ai

const KEY = process.env.RESEND_API_KEY || '';
const FROM = process.env.MAIL_FROM || 'ZOIDLAB <clearance@zoidlab.ai>';
const REPLY_TO = process.env.MAIL_REPLY_TO || 'hello@zoidlab.ai';
const BASE = (process.env.PUBLIC_BASE || 'https://zoidlab.ai').replace(/\/$/, '');

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function emailConfigured() {
  return Boolean(KEY);
}

function template({ name, projectName, grantUrl }) {
  const first = esc((name || '').split(' ')[0] || 'there');
  const html = `<!doctype html><html><body style="margin:0;background:#14161f;padding:32px 16px;font-family:Segoe UI,system-ui,sans-serif">
    <table role="presentation" width="100%" style="max-width:520px;margin:0 auto;background:#1e2130;border-radius:18px;overflow:hidden">
      <tr><td style="padding:34px 34px 8px">
        <div style="font-size:15px;letter-spacing:.32em;color:#e8e9ef;font-weight:300">ZOID<span style="color:#4fd1c5;font-weight:700">LAB</span></div>
      </td></tr>
      <tr><td style="padding:14px 34px 0">
        <div style="font-size:11px;letter-spacing:.3em;color:#4fd1c5;margin-bottom:14px">ACCESS GRANTED</div>
        <h1 style="margin:0 0 14px;font-size:26px;font-weight:400;color:#f4f5fa">Welcome in, ${first}.</h1>
        <p style="margin:0 0 22px;color:#9aa0b0;font-size:15px;line-height:1.7">
          You're cleared for <b style="color:#e8e9ef">${esc(projectName)}</b>. Open your private
          access page for repo-invite details and any prototype downloads.
        </p>
        <a href="${esc(grantUrl)}" style="display:inline-block;background:#4fd1c5;color:#14161f;
          text-decoration:none;font-weight:600;font-size:14px;letter-spacing:.04em;padding:13px 28px;border-radius:999px">
          OPEN MY ACCESS PAGE</a>
        <p style="margin:26px 0 0;color:#6b7280;font-size:12px;line-height:1.6">
          Or paste this link: <br><span style="color:#818cf8">${esc(grantUrl)}</span>
        </p>
      </td></tr>
      <tr><td style="padding:28px 34px 34px">
        <hr style="border:0;border-top:1px solid #2a2d3a;margin:0 0 16px">
        <p style="margin:0;color:#6b7280;font-size:12px;line-height:1.6">
          Reply to this email and it reaches us at ${esc(REPLY_TO)}.<br>
          zoidlab.ai — the living lab of Nyquest.
        </p>
      </td></tr>
    </table></body></html>`;

  const text = `Welcome in, ${(name || '').split(' ')[0] || 'there'}.

You're cleared for ${projectName}. Open your private access page for repo-invite
details and any prototype downloads:

${grantUrl}

Reply to this email and it reaches us at ${REPLY_TO}.
zoidlab.ai — the living lab of Nyquest.`;

  return { html, text };
}

// Returns { ok, id } or { ok:false, error }. Never throws.
export async function sendApprovalEmail({ to, name, projectName, grantToken }) {
  const grantUrl = `${BASE}/grant/${grantToken}`;
  if (!KEY) {
    console.log(`[email] no RESEND_API_KEY set — would send approval to ${to} (${grantUrl})`);
    return { ok: false, error: 'not-configured' };
  }
  const { html, text } = template({ name, projectName, grantUrl });
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM,
        to: [to],
        reply_to: REPLY_TO,
        subject: `You're in — ${projectName} · ZOIDLAB`,
        html,
        text,
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error(`[email] resend ${r.status}:`, j);
      return { ok: false, error: j.message || `http ${r.status}` };
    }
    console.log(`[email] approval sent to ${to} id=${j.id}`);
    return { ok: true, id: j.id };
  } catch (e) {
    console.error('[email] send failed:', e.message);
    return { ok: false, error: e.message };
  }
}
