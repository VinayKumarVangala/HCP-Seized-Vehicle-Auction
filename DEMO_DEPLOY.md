# SVAMS — Hosting a free online demo

**Purpose:** say whether SVAMS can be put online for free for a **demo or pilot**, which platforms can do it, and which one I recommend. This is an opinion document. No code was changed for it.

**Checked:** 5 December 2026. Free tiers change often (several changed during 2025–2026, see the notes). Check each provider's current pricing page before you sign up.

> **Short answer:** yes, for a demo with test data. The best free option is **one free virtual machine running the existing Docker Compose stack unchanged**. That can be an **Oracle Cloud Always Free** VM (recommended), or a **Google Cloud e2-micro** VM as a smaller fallback. For a meeting of a few hours, the quickest option is **Cloudflare Tunnel** from a computer that already runs SVAMS. Free "serverless" platforms (Render, Vercel, Netlify plus a free Postgres) are **not** a good fit without code changes.
>
> **Free hosting is for demos with test data only.** The real system, with citizens' and vehicles' data, should run on government infrastructure (see section 6).

---

## 1. What SVAMS needs from a host

This comes from the repository as it is today (`docker-compose.yml`, `docker-compose.prod.yml`, `server/src/config.ts`, `docs/DEPLOYMENT.md`).

| Need | Detail | Why it matters for free hosting |
|---|---|---|
| **3 containers** | `db` (PostgreSQL 16), `api` (Node 22 / Express), `web` (nginx with the React build, which proxies `/api/*` to the `api` container). The production overlay adds a daily `backup` container. | The simplest path is a host that runs Docker Compose. Splitting the services across platforms needs configuration changes, and the nginx proxy expects a container named `api`. |
| **Persistent disk for uploads** | Photos, notices, orders, certificates and receipts are stored on disk in `UPLOAD_DIR` (the `uploads` volume), not in cloud object storage. | **Platforms with temporary disks lose every uploaded file** on restart, redeploy or sleep. This rules out most free PaaS tiers unless the code is changed. |
| **Persistent PostgreSQL** | Schema migrations run at API start. | A free database that expires or pauses breaks the demo. |
| **Memory** | Measured on the dev stack at idle: about 11 MB (web), 55 MB (api) and 28 MB (db). The production overlay caps the API at 512 MB. | Small. Even a 1 GB VM can run it. Building the images needs more memory than running them (see 3.2). |
| **CPU architecture** | Base images are `node:22-alpine`, `nginx:1.27-alpine` and `postgres:16-alpine`, all published for x86-64 and ARM64. Server packages are pure JavaScript (`bcryptjs`, `pg`, `pdfkit`, `exceljs`). | Runs on ARM machines (Oracle Ampere) without changes. |
| **HTTPS** | TLS is terminated in front of the `web` container (DEPLOYMENT.md §2). | A free VM needs Caddy/nginx with Let's Encrypt, or Cloudflare Tunnel. |
| **SMS for citizen OTP** | `SMS_WEBHOOK_URL`. Without it, development mode shows the code on screen, and production mode turns online reclaim requests off. | No free SMS gateway is assumed. See 5.2 for the demo choice. |
| **Production safety checks** | With `NODE_ENV=production` the API refuses to start on weak secrets, `CORS_ORIGINS=*`, `SEED_DEMO=true` or a missing 32-byte `DATA_ENCRYPTION_KEY`. | Good for a public demo. Generate real secrets even for a demo. |

---

## 2. Platforms compared

✅ good fit · ⚠️ works with limits · ❌ not suitable without code changes

| # | Platform | Free offer (as of Dec 2026) | Runs Compose unchanged? | Uploads kept? | Fit | Main limits |
|---|---|---|---|---|---|---|
| 1 | **Oracle Cloud Infrastructure — Always Free** | Ampere A1 (ARM) VM. Historically 4 OCPU / 24 GB RAM; reported halved to **2 OCPU / 12 GB** for free-tier accounts from June 2026. Up to 200 GB block storage. Has an **India (Hyderabad and Mumbai)** region. | ✅ Yes | ✅ Yes (block volume) | ✅ **Recommended** | Card needed for sign-up (identity check). Free ARM capacity is sometimes "out of capacity" in a region. Oracle may reclaim Always Free instances that sit idle. Limits recently changed, so confirm. |
| 2 | **Google Cloud — Always Free e2-micro** | 1 e2-micro VM (2 shared vCPU, **1 GB RAM**), 30 GB standard disk, only in some US regions. Separate from the $300 / 90-day trial. | ✅ Yes | ✅ Yes | ⚠️ Fallback | 1 GB RAM: build the images elsewhere or add swap. Servers in the US (latency, and data outside India). Card needed. |
| 3 | **Cloudflare Tunnel** from an office PC/laptop already running SVAMS | Free. A named tunnel needs a domain on Cloudflare; a quick tunnel (`trycloudflare.com`) gives a random URL with no account. | ✅ Uses the running stack | ✅ Local disk | ✅ **Best for a one-off demo** | Online only while that computer is on. Quick tunnels are for testing, with no uptime guarantee. HTTPS is included. |
| 4 | **AWS Free plan** (accounts created after 15 Jul 2025) | Up to **$200 credits**, free plan for **6 months**, then upgrade or close. | ✅ On EC2 | ✅ EBS | ⚠️ Time-limited | Not free after 6 months or when credits run out. Mumbai and Hyderabad regions are available. |
| 5 | **Google Cloud free trial** | **$300 credit for 90 days**. | ✅ | ✅ | ⚠️ Time-limited | Ends after 90 days. |
| 6 | **Render** (free web service + free Postgres) | Web service sleeps after **15 min** idle and takes about **1 min** to wake. Free Postgres: **1 GB**, **expires after 30 days**, no backups. | ❌ One service per app; no Compose | ❌ Temporary disk | ❌ | Uploads lost on every sleep or deploy. The database is deleted after 30 days plus a 14-day grace period. |
| 7 | **Koyeb** | Reported 1 small free instance (about 512 MB, 0.1 vCPU) that scales to zero; sources disagree on whether it still exists. | ❌ | ❌ Temporary disk | ❌ | Same upload problem; uncertain offer. |
| 8 | **Railway** | One-time **$5 trial credit**, then paid. | ⚠️ | ⚠️ Volumes on paid | ❌ Not free | — |
| 9 | **Fly.io** | No free tier for new accounts since Oct 2024 (short trial only). | — | — | ❌ Not free | — |
| 10 | **Vercel / Netlify / Cloudflare Pages / GitHub Pages** | Free static hosting. | ❌ Frontend only | — | ❌ alone | They can host only the React build. The API, database and uploads still need a home, and the web build would need `VITE_API_URL` and `CORS_ORIGINS` set for a separate API host. |
| 11 | **Neon** (free Postgres) | About 1 GB storage per project, 100 compute-hours per month, scales to zero. | Database only | — | ⚠️ Only as a database | Database only. Wakes from idle with a short delay. |
| 12 | **Supabase** (free Postgres) | 500 MB database, **paused after 1 week without activity**, 2 active projects. | Database only | — | ⚠️ Only as a database | Pausing breaks a demo that sits unused. |

**Why not a "frontend on Vercel + API on Render + DB on Neon" split?**
It looks free, but without code changes:

- uploaded photos and documents disappear when Render's free service sleeps or redeploys (temporary disk);
- the first visit after 15 idle minutes waits about a minute;
- the frontend must be rebuilt with an absolute API URL and CORS settings;
- if Render Postgres is used, the database is deleted after 30 days.

Making this work properly needs object storage for uploads (for example S3 or Cloudflare R2). That is a code change and is out of scope here.

---

## 3. Recommended options

### 3.1 Recommended: Oracle Cloud Always Free VM (stays online, India region)

**Why:** it is the only free option that runs the **same Docker Compose stack used in development and production**, with a real disk for the database and uploads, enough memory to build the images on the machine, and a **Hyderabad region** close to users.

Outline (operator steps, no code changes):

1. Create an Oracle Cloud account (card verification) and choose the **India South (Hyderabad)** or **India West (Mumbai)** home region. The home region cannot be changed later.
2. Create an **Ampere A1** instance (Ubuntu 24.04 ARM) within the Always Free limit shown in your console, for example 2 OCPU / 12 GB. Use a 50–100 GB boot volume.
3. Open ports **80 and 443** in the VCN security list and in the VM firewall. Do **not** open 5432. The production overlay already removes the database port.
4. Install Docker Engine and the Compose plugin. Clone the repository on the `feat/v3` branch (or whichever branch is being demonstrated).
5. Create `.env` from `.env.docker` with **newly generated** `POSTGRES_PASSWORD`, `JWT_SECRET` and `DATA_ENCRYPTION_KEY`, plus the Super Admin variables (see `docs/DEPLOYMENT.md` §3). Never commit it.
6. Start the production stack:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
   ```
7. HTTPS:
   - **A.** Put a domain on the VM and run **Caddy** on the host (automatic Let's Encrypt) in front of `web` (set `WEB_PORT` to an internal port such as 8080). Or:
   - **B.** Run **Cloudflare Tunnel** (`cloudflared`) on the VM. HTTPS is included and no inbound ports are needed.
8. Sign in as the Super Admin, change the password, and create demo accounts (section 5).
9. Run `node scripts/smoke.mjs` against the public URL (read-only checks).

To keep the instance from looking idle (Oracle may reclaim idle Always Free instances), keep the daily backup container running and check the demo regularly. Re-check Oracle's current idle policy.

### 3.2 Fallback: Google Cloud e2-micro (Always Free, US regions)

Same steps as 3.1 on an e2-micro in `us-central1`, `us-east1` or `us-west1`. Points to watch:

- **1 GB RAM** is enough to *run* SVAMS (about 100 MB measured idle) but tight to *build* it. Add a 2 GB swap file, or build the images on another computer, push them to a registry (Docker Hub or GitHub Container Registry, private), and only `pull` on the VM.
- Data sits in the US. That is acceptable for test data only.
- Stay inside the free limits (one e2-micro, 30 GB standard disk, limited outbound traffic), or charges start.

### 3.3 Quickest for a single meeting: Cloudflare Tunnel from an existing machine

If SVAMS already runs on an office PC (`docker compose up -d`, port 8080):

```bash
cloudflared tunnel --url http://localhost:8080
```

This prints a random `https://….trycloudflare.com` address that works while the PC and command stay on. For a stable address, use a **named tunnel** with a domain on Cloudflare (free plan). No VM, no firewall changes, HTTPS included. Not suitable for anything longer than a session: no uptime guarantee, and it depends on that PC.

---

## 4. Opinion and decision guide

| Situation | Choose |
|---|---|
| Show SVAMS in a meeting today | **Cloudflare Tunnel** from the machine that already runs it (3.3) |
| Pilot or demo that stays online for weeks or months, at no cost | **Oracle Cloud Always Free** in Hyderabad/Mumbai (3.1) |
| Oracle sign-up or ARM capacity not available | **Google Cloud e2-micro** (3.2), or AWS free plan credits (6 months) |
| Short evaluation with more power (a few months) | AWS free plan ($200 / 6 months) or the Google Cloud trial ($300 / 90 days), on a VM in an India region |
| Want serverless/PaaS free tiers (Render, Vercel, Neon…) | Not recommended for SVAMS as it is. It needs object storage for uploads and separate API/CORS configuration first. |

My recommendation: **use Oracle Cloud Always Free for a hosted demo, and Cloudflare Tunnel for ad-hoc presentations.** Both run the code exactly as it is in the repository, and the Oracle setup follows the same steps as the real production deployment, so it also rehearses `docs/DEPLOYMENT.md`.

---

## 5. Making a public demo safe

The demo is reachable by anyone on the internet, so follow these rules even with test data.

### 5.1 Accounts

- **Do not use `SEED_DEMO=true` on a public address.** It resets the demo accounts to the passwords written in `SETUP.md` on every API start, so anyone who has read the repository could sign in. Production mode already refuses to start with it.
- Run the **production overlay** and create demo accounts through **Users and Access** or **Bulk Imports → User accounts**. They get one-time passwords and must change them on first sign-in. Share the passwords privately with the people attending the demo.
- Use test vehicles only (for example, import a prepared Vehicles CSV). **Never upload real FIRs, owner details, Aadhaar or RC scans** to a free cloud host.

### 5.2 Citizen OTP

- Production without `SMS_WEBHOOK_URL` turns **online reclaim requests off**. Everything else on the portal still works: search, vehicle pages, auctions, how to claim.
- To demonstrate reclaim requests, either connect a real SMS provider webhook, or run that part of the demo in **development mode on a private tunnel or machine**, where the code is shown on screen. Never put development mode on a public address.

### 5.3 Other settings

- Generate fresh secrets for the demo; never reuse production secrets.
- Keep the database port closed (the production overlay does this). Open only 80/443, or no ports at all with Cloudflare Tunnel.
- Keep the `backup` container from the production overlay running, and copy `backups/` off the VM now and then.
- Set `PUBLIC_BASE_URL` to the demo address so share links are correct.
- Show a clear "DEMO — test data" note to users (for example in the Super Admin's portal helpline/notice settings or in the demo invitation). The portal looks official.
- Take the demo down when it is no longer needed: `docker compose down`, then delete the VM and volumes.

---

## 6. For the real deployment (not a free host)

Free tiers have no uptime guarantee, can change terms at short notice, and may keep data outside India. For the live system with real case data:

- host on **Government of India / Telangana State infrastructure**: NIC cloud (MeghRaj), the State Data Centre, or an Indian cloud region empanelled by **MeitY**, as required by departmental and data-protection policy (including the Digital Personal Data Protection Act, 2023);
- follow `docs/DEPLOYMENT.md`: 2 vCPU / 4 GB / 40 GB to start, TLS, daily backups of the database and uploads, restore tested, security checklist;
- arrange an SMS gateway (for example NIC SMS or the state's empanelled provider) for citizen OTPs;
- get a security audit (for example by a CERT-In empanelled auditor) before opening the citizen portal to the public.

---

## 7. Sources

Checked on 5 December 2026. Third-party summaries were used only where the provider's own page was not in the results; conflicting reports are noted in the table.

- Oracle Cloud — [Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm), [Free Tier overview](https://docs.oracle.com/iaas/Content/FreeTier/freetier.htm); report of the 2026 limit change: [InfoQ](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/), [FreeTierWatch](https://buttondown.com/freetierwatch/archive/oracle-quietly-halved-its-famous-free-tier-and/)
- Google Cloud — [Free features and trial offer](https://docs.cloud.google.com/free), [Free trial](https://cloud.google.com/free-trial/)
- AWS — [Free Tier: $200 credits and 6-month free plan](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan), [AWS News Blog](https://aws.amazon.com/blogs/aws/aws-free-tier-update-new-customers-can-get-started-and-explore-aws-with-up-to-200-in-credits), [Free Tier docs](https://docs.aws.amazon.com/en_us/awsaccountbilling/latest/aboutv2/free-tier.html)
- Render — [Deploy for Free](https://render.com/docs/free)
- Neon — [Plans and limits](https://neon.com/docs/introduction/limits), [Free plan FAQ](https://neon.com/faqs/free-plan-limits-and-quotas)
- Supabase — [Project pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [Pricing](https://supabase.com/pricing.md)
- Cloudflare — [TryCloudflare quick tunnels](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/), [Tunnel for everyone](https://blog.cloudflare.com/tunnel-for-everyone)
- Comparisons of Koyeb, Railway and Fly.io — [flaviocopes: free tiers side by side (Sep 2026)](https://flaviocopes.com/hosting-free-tiers/), [snapdeploy: state of free hosting](https://snapdeploy.dev/state-of-free-hosting), [Render: platforms with a real free tier in 2026](https://render.com/articles/platforms-with-a-real-free-tier-for-developers-in-2026)
