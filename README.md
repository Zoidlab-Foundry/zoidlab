# zoidlab.ai

The living lab of nyquest.ai — a showcase of experimental apps, MCP servers, and AI
tools, with a register-for-access flow that grants approved members either private repo
access or a secrets-cleared prototype download.

## Layout

```
zoidlab/
├─ site/      Astro static site (SYNTHESIS design, Nyquest palette)
│  └─ src/data/projects.js   ← the registry: add a project = add an entry here
├─ server/    Express + SQLite access server (registration, admin, grants)
│  └─ packages/<slug>.zip    ← secrets-cleared prototype builds (git-ignored)
└─ PLAN.md    project plan + decisions
```

## Run locally

```bash
# 1. build the site
cd site && npm install && npm run build

# 2. start the server (serves site/dist + the API)
cd ../server && npm install
cp .env.example .env      # set a real ADMIN_KEY
npm start                 # http://localhost:8080
```

## Access flow

1. Visitor registers at `/access` → row lands in SQLite as `pending`.
2. You review at `/admin?key=YOUR_ADMIN_KEY` → **Approve** or **Deny**.
3. Approve mints a private grant link `/grant/<token>`.
4. That page shows the member their repo invite instructions and/or a
   **Download package** button (`/download/<token>/<slug>`), depending on what they asked for.

### Adding a downloadable prototype
Drop a `server/packages/<slug>.zip` (secrets cleared, include a `SETUP.md`) and flip
`hasPackage: true` for that slug in `server/server.js`. Repo invites are sent by hand
from the GitHub username shown in the admin dashboard.

## Deploy
- **Site + server** currently run together on **zoidberg** (`10.0.0.205`) as a systemd
  service on port 8080 for preview.
- Production target: Cloudflare Pages for the static site, Cloudflare Tunnel → Caddy →
  this server on zoidberg for `/api`, `/admin`, `/grant`, `/download`. See PLAN.md.
