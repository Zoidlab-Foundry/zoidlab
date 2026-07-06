// ZOIDLAB access server.
// - Serves the built Astro site (../site/dist)
// - POST /api/register        public registration for early access
// - GET  /admin               token-gated dashboard to approve/deny requests
// - POST /admin/decide        approve (mints a grant token) or deny
// - GET  /grant/:token        the approved member's private landing page
// - GET  /download/:token/:slug  streams a secrets-cleared prototype package
//
// Storage is a single SQLite file. No external services required to run.

import express from 'express';
import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sendApprovalEmail, emailConfigured } from './email.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = process.env.PORT || 8080;
const ADMIN_KEY = process.env.ADMIN_KEY || 'change-me-admin-key';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const SITE_DIR = process.env.SITE_DIR || path.join(__dirname, '..', 'site', 'dist');
const PKG_DIR = process.env.PKG_DIR || path.join(__dirname, 'packages');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(PKG_DIR, { recursive: true });

// --- project registry (kept in sync with the site) ---------------------------
const PROJECTS = {
  'fin-node': { name: 'FIN-NODE', repo: '256kMagic/fin-node', hasPackage: true },
  'wp-nyquest': { name: 'Nyquest for WordPress', repo: '256kMagic/wp-nyquest', hasPackage: false },
  'air-raid': { name: 'AIR-RAID', repo: '256kMagic/air-raid', hasPackage: false },
  'all': { name: 'Everything in the lab', repo: null, hasPackage: false },
};

// --- db ----------------------------------------------------------------------
const db = new Database(path.join(DATA_DIR, 'zoidlab.db'));
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    project TEXT NOT NULL,
    want TEXT NOT NULL,
    github TEXT,
    reason TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    grant_token TEXT,
    created_at TEXT NOT NULL,
    decided_at TEXT
  );
`);

const nowISO = () => new Date().toISOString();
const token = () => crypto.randomBytes(24).toString('base64url');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const app = express();
app.use(express.json({ limit: '32kb' }));
app.set('trust proxy', 1);

// --- public: registration ----------------------------------------------------
app.post('/api/register', (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  const email = String(b.email || '').trim();
  const project = String(b.project || '').trim();
  const want = String(b.want || '').trim();
  const github = String(b.github || '').trim().replace(/^@/, '');
  const reason = String(b.reason || '').trim().slice(0, 2000);

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  if (!PROJECTS[project]) return res.status(400).json({ error: 'Please choose a project.' });
  if (!['repo', 'download', 'either'].includes(want)) return res.status(400).json({ error: 'Please choose what you want.' });

  db.prepare(`INSERT INTO registrations (name,email,project,want,github,reason,created_at)
              VALUES (?,?,?,?,?,?,?)`)
    .run(name, email, project, want, github, reason, nowISO());

  res.json({ ok: true });
});

// --- admin auth ---------------------------------------------------------------
function checkKey(req, res, next) {
  const key = req.query.key || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (key !== ADMIN_KEY) { res.status(401).send('Unauthorized'); return; }
  next();
}

// --- admin: dashboard ---------------------------------------------------------
app.get('/admin', checkKey, (req, res) => {
  const rows = db.prepare(`SELECT * FROM registrations ORDER BY
    CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, id DESC`).all();
  const key = esc(req.query.key);

  const rowsHtml = rows.map((r) => {
    const proj = PROJECTS[r.project] || { name: r.project };
    let action = '';
    if (r.status === 'pending') {
      action = `
        <form method="POST" action="/admin/decide?key=${key}" style="display:inline">
          <input type="hidden" name="id" value="${r.id}">
          <button name="decision" value="approve" class="ok">Approve</button>
          <button name="decision" value="deny" class="no">Deny</button>
        </form>`;
    } else if (r.status === 'approved' && r.grant_token) {
      action = `<a class="link" href="/grant/${r.grant_token}" target="_blank">grant link ↗</a>`;
    } else {
      action = `<span class="muted">${esc(r.status)}</span>`;
    }
    return `<tr class="s-${esc(r.status)}">
      <td>${r.id}</td>
      <td><b>${esc(r.name)}</b><br><span class="muted">${esc(r.email)}</span></td>
      <td>${esc(proj.name)}</td>
      <td>${esc(r.want)}${r.github ? `<br><span class="muted">@${esc(r.github)}</span>` : ''}</td>
      <td class="reason">${esc(r.reason)}</td>
      <td>${esc((r.created_at || '').slice(0, 10))}</td>
      <td>${action}</td>
    </tr>`;
  }).join('');

  res.send(`<!doctype html><meta charset="utf-8"><title>ZOIDLAB admin</title>
  <style>
    body{background:#14161f;color:#e8e9ef;font:14px/1.5 system-ui,sans-serif;margin:0;padding:28px}
    h1{font-weight:300;letter-spacing:.1em}h1 b{color:#4fd1c5}
    table{border-collapse:collapse;width:100%;margin-top:18px}
    th,td{text-align:left;padding:11px 13px;border-bottom:1px solid #2a2d3a;vertical-align:top}
    th{color:#9aa0b0;font-size:11px;letter-spacing:.18em;text-transform:uppercase}
    .muted{color:#9aa0b0;font-size:12px}.reason{max-width:280px;color:#9aa0b0;font-size:12px}
    tr.s-pending{background:rgba(124,92,252,.06)}
    button{border:0;border-radius:7px;padding:7px 13px;font:inherit;cursor:pointer;margin-right:5px;color:#14161f;font-weight:600}
    button.ok{background:#4fd1c5}button.no{background:#3a3d4c;color:#e8e9ef}
    a.link{color:#4fd1c5}
  </style>
  <h1>ZOID<b>LAB</b> · access requests</h1>
  <table>
    <tr><th>#</th><th>Who</th><th>Project</th><th>Wants</th><th>Reason</th><th>When</th><th>Action</th></tr>
    ${rowsHtml || '<tr><td colspan="7" class="muted">No requests yet.</td></tr>'}
  </table>`);
});

// --- admin: approve / deny ----------------------------------------------------
app.post('/admin/decide', checkKey, express.urlencoded({ extended: false }), (req, res) => {
  const id = Number(req.body.id);
  const decision = req.body.decision;
  const row = db.prepare('SELECT * FROM registrations WHERE id=?').get(id);
  if (!row) return res.status(404).send('Not found');

  if (decision === 'approve') {
    const t = row.grant_token || token();
    db.prepare(`UPDATE registrations SET status='approved', grant_token=?, decided_at=? WHERE id=?`)
      .run(t, nowISO(), id);
    // fire-and-forget approval email; never blocks the redirect
    const proj = PROJECTS[row.project] || { name: row.project };
    sendApprovalEmail({ to: row.email, name: row.name, projectName: proj.name, grantToken: t })
      .catch((e) => console.error('[email] unexpected:', e));
  } else {
    db.prepare(`UPDATE registrations SET status='denied', decided_at=? WHERE id=?`)
      .run(nowISO(), id);
  }
  res.redirect(`/admin?key=${encodeURIComponent(req.query.key)}`);
});

// --- member: grant landing page ----------------------------------------------
app.get('/grant/:token', (req, res) => {
  const row = db.prepare(`SELECT * FROM registrations WHERE grant_token=? AND status='approved'`)
    .get(req.params.token);
  if (!row) return res.status(404).send(page('Not found', `<p class="sub">This access link isn't valid. It may have been revoked, or you need to <a href="/access">request access</a> first.</p>`));

  const proj = PROJECTS[row.project] || { name: row.project };
  const wantsRepo = row.want === 'repo' || row.want === 'either';
  const wantsDl = row.want === 'download' || row.want === 'either';

  let blocks = '';
  if (wantsRepo && proj.repo) {
    const gh = row.github ? esc(row.github) : null;
    blocks += grantCard('Repo access',
      gh
        ? `We're sending a GitHub invite to <b>@${gh}</b> for <code>${esc(proj.repo)}</code>. Accept it at <a href="https://github.com/${esc(proj.repo)}/invitations">github.com/${esc(proj.repo)}/invitations</a>.`
        : `You asked for repo access but didn't give a GitHub username. Reply to your approval email with it and we'll send the invite for <code>${esc(proj.repo)}</code>.`);
  }
  if (wantsDl) {
    if (proj.hasPackage && packageFor(row.project)) {
      blocks += grantCard('Prototype download',
        `A secrets-cleared build of <b>${esc(proj.name)}</b> with full docs. Environment secrets are stripped — see <code>SETUP.md</code> inside to add your own.
         <p style="margin-top:16px"><a class="pill solid" href="/download/${esc(req.params.token)}/${esc(row.project)}">DOWNLOAD PACKAGE</a></p>`);
    } else {
      blocks += grantCard('Prototype download',
        `The downloadable package for <b>${esc(proj.name)}</b> isn't posted yet. We'll email you the moment it's ready — your access is already approved.`);
    }
  }
  if (!blocks) blocks = grantCard('Approved', `Your access to <b>${esc(proj.name)}</b> is approved. We'll be in touch by email with next steps.`);

  res.send(page(`Welcome — ${esc(proj.name)}`, `
    <div class="eyebrow">ACCESS GRANTED</div>
    <h1 class="display" style="font-size:clamp(32px,5vw,52px)">Welcome in, <em>${esc(row.name.split(' ')[0])}</em>.</h1>
    <p class="sub">You're cleared for <b style="color:var(--tx)">${esc(proj.name)}</b>. Here's how to get started.</p>
    <div style="max-width:620px;margin:34px auto 0;display:grid;gap:16px;text-align:left">${blocks}</div>
  `));
});

// --- member: download a secrets-cleared package ------------------------------
app.get('/download/:token/:slug', (req, res) => {
  const row = db.prepare(`SELECT * FROM registrations WHERE grant_token=? AND status='approved'`)
    .get(req.params.token);
  if (!row) return res.status(404).send('Not found');
  if (row.project !== req.params.slug && row.project !== 'all') return res.status(403).send('Forbidden');
  if (!(row.want === 'download' || row.want === 'either')) return res.status(403).send('Forbidden');

  const file = packageFor(req.params.slug);
  if (!file) return res.status(404).send('Package not available yet.');
  res.download(file);
});

function packageFor(slug) {
  const f = path.join(PKG_DIR, `${slug}.zip`);
  return fs.existsSync(f) ? f : null;
}

// --- shared html helpers ------------------------------------------------------
function grantCard(title, html) {
  return `<div style="border-radius:16px;padding:1px;background:var(--nyx)">
    <div style="background:var(--deep);border-radius:15px;padding:22px 24px">
      <div style="font-size:11px;letter-spacing:.24em;color:var(--cy);margin-bottom:10px">${esc(title).toUpperCase()}</div>
      <div style="color:var(--dm);font-size:14px;line-height:1.7">${html}</div>
    </div></div>`;
}

function page(title, inner) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
    <style>
      :root{--bg:#14161f;--deep:#1e2130;--cy:#4fd1c5;--vi:#7c5cfc;--in:#818cf8;--tx:#e8e9ef;--dm:#9aa0b0;
        --nyx:conic-gradient(from 210deg,#4fd1c5,#22d3ee,#818cf8,#7c5cfc,#4fd1c5);
        --grad:linear-gradient(100deg,var(--cy) 10%,var(--in) 55%,var(--vi) 95%)}
      *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);
        font-family:"Segoe UI",system-ui,sans-serif;text-align:center;padding:70px 24px}
      .eyebrow{font-size:12px;letter-spacing:.38em;color:var(--cy);margin-bottom:22px}
      .display{font-size:clamp(32px,5vw,52px);font-weight:220;margin:0 0 20px;line-height:1.05}
      .display em{font-style:normal;font-weight:560;background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent}
      .sub{color:var(--dm);font-size:16px;line-height:1.7;max-width:52ch;margin:0 auto}
      code{background:#0f1119;padding:2px 7px;border-radius:5px;font-size:13px;color:var(--cy)}
      a{color:var(--cy)}
      .pill{display:inline-block;border:1px solid rgba(79,209,197,.35);border-radius:999px;
        padding:11px 26px;font-size:13px;letter-spacing:.12em;color:var(--cy);text-decoration:none;background:rgba(79,209,197,.12)}
    </style></head><body>${inner}</body></html>`;
}

// --- static site (last, so API routes win) -----------------------------------
if (fs.existsSync(SITE_DIR)) {
  app.use(express.static(SITE_DIR, { extensions: ['html'] }));
  app.use((req, res) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.status(404).sendFile(path.join(SITE_DIR, '404.html'), (e) => { if (e) res.end('Not found'); });
    }
    res.status(404).json({ error: 'Not found' });
  });
}

app.listen(PORT, () => console.log(`zoidlab server on :${PORT}`));
