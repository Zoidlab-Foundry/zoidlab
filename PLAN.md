# ZOIDLAB.AI — Site Plan

**Date:** 2026-07-05 · **Status:** v1 built & running on zoidberg · **Owner:** Michael

## 0. Decisions locked (2026-07-05)

- **Design:** Direction 6 · **SYNTHESIS** — BIOLUME's living-lab atmosphere + PRISM's
  refracting hardware, in Nyquest's *production* palette (teal `#4fd1c5`, violet
  `#7c5cfc`, indigo `#818cf8` on `#14161f`, pulled from the live Nyquest app CSS) so
  zoidlab reads as Nyquest's wilder sibling.
- **Launch roster trimmed to 3:** FIN-NODE (in-lab, accepting requests), Nyquest for
  WordPress (upcoming, waitlist), AIR-RAID (in-lab, waitlist — not ready for outside
  hands). Everything else deferred until ready.
- **Access model:** register → **manual approval** → member gets a private grant link
  offering **repo invite** (GitHub) and/or **secrets-cleared prototype download** + docs,
  based on what they asked for.
- **Live in production:** https://zoidlab.ai (+ www) as of 2026-07-05. Site + access
  server run on **zoidberg** as `zoidlab.service` on **:8090**, exposed via the existing
  **`mcp-zoidberg` Cloudflare tunnel** (no Caddy — this environment routes tunnel →
  localhost port directly). Admin at `/admin?key=<ADMIN_KEY>` (key in `server/.env`).
- **Tunnel note:** apex + www were *added* to `/etc/cloudflared/config.yml` (the
  service's authoritative config, NOT `~/.cloudflared/config.yml` which is stale).
  Original backed up on-box as `config.yml.bak.pre-zoidlab-apex` and locally in the
  session scratchpad. Port 8080 was vacated (it belongs to the defunct
  `assetforge.zoidlab.ai` mapping — left in place, not ours to remove).
- **Approval email (live 2026-07-05):** approving a request sends a branded email via
  **Resend**. Interim setup: sends **from `ZOIDLAB <clearance@nyquest.ai>`** (nyquest.ai
  is already a verified Resend domain) with **reply-to `michael@256kmagic.com`**.
  Verified end-to-end (Resend accepted, id returned). Code in `server/email.js`,
  env in `server/.env` (RESEND_API_KEY = the Nyquest send-only key).
  - **To move to true zoidlab.ai branding later:** add zoidlab.ai as a Resend domain
    (needs full-access Resend key or dashboard) + add its DKIM/SPF to Cloudflare (needs a
    token scoped to the zoidlab.ai zone — the on-box CF token can't see that zone), then
    set MAIL_FROM=`clearance@zoidlab.ai`. Set up Cloudflare Email Routing (MX) for
    zoidlab.ai inbound and flip MAIL_REPLY_TO to `hello@zoidlab.ai`.

## 1. What zoidlab.ai is

The public lab of Nyquest AI. Every app, MCP server, API, and experiment we build gets a
card on zoidlab.ai — part portfolio, part proving ground. Later it links into nyquest.ai
as the "testing grounds" where users can request access to experimental MCP/API/AI tools
before they graduate to the Nyquest product line.

Positioning line to design around: **"Where Nyquest experiments in public."**

## 2. Content model (the core idea)

The site is a thin shell around a **project registry** — one small markdown/JSON file per
project, and the whole site (cards, detail pages, filters, the "lab feed") is generated
from it. Adding a project to the site = adding one file, no design work.

Each registry entry:

| Field | Example |
|---|---|
| `slug` | `air-raid` |
| `name` | AIR-RAID |
| `kind` | `app` \| `mcp` \| `api` \| `experiment` |
| `status` | `in-lab` → `beta` → `live` → `graduated` (moved into Nyquest) |
| `tagline` | Mixed-reality arcade shooter for Quest |
| `stack` | Unity 6, Quest 3, OpenXR |
| `access` | `public` \| `request` \| `internal` |
| `links` | repo, demo, docs, endpoint |
| `body` | longer write-up for the detail page |

Launch roster: AIR-RAID, a client restaurant concierge, FIN-NODE, Hetzner MCP, Unity MCP relay,
Nyquest Relay API — plus everything new lands here by default.

## 3. Site map

- `/` — hero, live lab-status strip, featured projects, link out to nyquest.ai
- `/lab` — full registry, filterable by kind/status
- `/p/<slug>` — project detail (write-up, stack, status history, access button)
- `/access` — request access to experimental tools (form → email/queue for now;
  Cloudflare Access or API keys when real gating is needed)
- `/about` — what the lab is, relationship to Nyquest

## 4. Tech stack

- **Astro** static site (zero-JS by default, markdown content collections map 1:1 onto
  the registry, islands only where a prototype's motion needs it). Plain HTML/CSS output,
  fast everywhere.
- Repo under **256kMagic** on GitHub (`zoidlab-site`), push-to-deploy.
- No CMS — the registry files *are* the CMS, edited from Claude Code sessions.

## 5. Hosting — recommendation

Split it in two, which reconciles "Cloudflare" and "Caddy":

1. **The site itself → Cloudflare Pages.** It's static; Pages gives free global CDN,
   auto-deploy from the GitHub repo, preview URLs per branch, and zero servers to run.
   Caddy adds nothing for static hosting here.
2. **Live experimental endpoints → zoidberg + Caddy + Cloudflare Tunnel.** The actual
   MCP servers, APIs, and demos run on zoidberg (12 cores / 125 GB RAM, Docker already
   installed). `cloudflared` tunnel exposes them with **no ports opened on the home
   network**, and Caddy reverse-proxies inside:
   - `mcp.zoidlab.ai` → experimental MCP servers
   - `api.zoidlab.ai` → experimental APIs
   - `demo.zoidlab.ai` → live app demos
   - (`fin.zoidlab.ai` already reserved for FIN-NODE on hermes — same DNS zone,
     different tunnel, no conflict.)

DNS for zoidlab.ai lives in Cloudflare either way. Access gating later = Cloudflare
Access in front of the tunnel hostnames, or API keys issued from the `/access` flow.

## 6. Phases

1. **Design lock** — pick one of the 5 prototype directions (or a hybrid). ← *you are here*
2. **Build** — Astro scaffold, registry with the 6 launch projects, home + lab + detail
   pages in the chosen design. (~1 session)
3. **Deploy** — GitHub repo, Cloudflare Pages, DNS on zoidlab.ai. (~½ session)
4. **Lab infra** — cloudflared + Caddy on zoidberg, first live MCP endpoint under
   `mcp.zoidlab.ai` as proof. (~1 session)
5. **Access + Nyquest link-up** — `/access` flow, Cloudflare Access on gated endpoints,
   cross-links from nyquest.ai. (later)

## 7. Decisions needed from Michael

- [ ] Which design direction (1–5, or hybrid of two)
- [ ] Confirm zoidlab.ai is registered & DNS can move to Cloudflare
- [ ] Cloudflare Pages for the site (recommended) vs. self-hosting everything on zoidberg
- [ ] Which project ships as the first live gated endpoint (suggest: Hetzner MCP or a
  small purpose-built demo MCP)
