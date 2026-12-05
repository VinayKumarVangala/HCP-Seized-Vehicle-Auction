# SVAMS — Production Deployment Guide

**Version:** 3.7 · **Date:** December 5, 2026

This guide puts SVAMS on a production server with Docker Compose: the public citizen portal at `/`, staff sign-in at `/login`, the API behind nginx, PostgreSQL, and nightly backups. Development setup is in `SETUP.md`.

---

## 1. What runs

| Service | Image | Purpose | Exposed |
|---|---|---|---|
| `web` | built from `Dockerfile` (nginx) | React app, `/api` proxy, security headers, per-IP rate limits | `WEB_PORT` (default 80) |
| `api` | built from `server/Dockerfile` (Node 22) | REST API; migrates the schema at start | internal only |
| `db` | `postgres:16-alpine` | Database (volume `postgres_data`) | never published |
| `backup` | `postgres:16-alpine` | Nightly `pg_dump` + uploads archive into `./backups` | — |

Uploaded files (vehicle photos, approval orders, certificates, valuation reports, sale proofs) live in the `uploads` volume.

---

## 2. Server requirements

- Linux host with Docker Engine 24+ and Compose v2; 2 vCPU, 4 GB RAM, 40 GB disk to start.
- A DNS name and a TLS certificate. TLS is terminated **in front of** the `web` container (load balancer, or an outer nginx / Caddy on the host).
- Outbound HTTPS to the SMS provider webhook if the citizen portal's one-time codes are used.
- Firewall: open 443 (and 80 for redirects) only.

---

## 3. Configure

```bash
git clone <repository> svams && cd svams
git checkout <release tag or branch>
cp .env.docker .env
chmod 600 .env
```

Generate the secrets and put them in `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"   # POSTGRES_PASSWORD
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"      # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"      # DATA_ENCRYPTION_KEY
```

| Variable | Required | Notes |
|---|---|---|
| `POSTGRES_PASSWORD` | yes | Only read when the database volume is first created. |
| `JWT_SECRET` | yes | 32+ random characters. Changing it signs everyone out. |
| `DATA_ENCRYPTION_KEY` | yes | 32 bytes, base64. Encrypts citizen phone numbers and buyer IDs. **Back it up separately; without it encrypted data cannot be read.** |
| `SUPERADMIN_EMPLOYEE_ID` | yes | First Super Admin's Employee ID. |
| `SUPERADMIN_PASSWORD` | first start | 10+ characters with a letter and a digit. Must be changed at first sign-in; can be removed from `.env` afterwards. |
| `WEB_PORT` | no | Host port of the web container (default 80). Use e.g. `8080` when an outer proxy owns 80/443. |
| `TRUST_PROXY` | no | Proxies in front of the API: nginx counts as 1 (default). Set `2` with one outer proxy / load balancer, so rate limits see the real client address. |
| `PUBLIC_BASE_URL` | portal | `https://<host>`, used in links sent to citizens. |
| `SMS_WEBHOOK_URL`, `SMS_WEBHOOK_TOKEN` | portal | Provider webhook for one-time codes. Without it, production cannot send codes (see `SETUP.md` → *Citizen portal: one-time codes*). |
| `BACKUP_KEEP_DAYS` | no | Days of backups kept on the host (default 14). |

The production overlay forces `NODE_ENV=production` and `SEED_DEMO=false`, refuses to start when a required secret is missing, never publishes the database port and rotates container logs.

---

## 4. Start

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps        # all healthy
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs api  # "[bootstrap] schema migrated · Super Admin '…' created"
```

Tip: `export COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml` lets you drop the `-f` flags.

### TLS in front (example: nginx on the host)

```nginx
server {
    listen 443 ssl http2;
    server_name svams.example.gov.in;
    ssl_certificate     /etc/ssl/svams/fullchain.pem;
    ssl_certificate_key /etc/ssl/svams/privkey.pem;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    client_max_body_size 10m;
    location / {
        proxy_pass http://127.0.0.1:8080;     # WEB_PORT=8080
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}
server { listen 80; server_name svams.example.gov.in; return 301 https://$host$request_uri; }
```

With this extra hop set `TRUST_PROXY=2` and bind the web port to localhost only with `WEB_PORT=127.0.0.1:8080` (it becomes the mapping `127.0.0.1:8080:80`), so only the outer proxy reaches it.

---

## 5. Verify

```bash
node scripts/smoke.mjs https://svams.example.gov.in
SMOKE_USER=<SUPERADMIN_EMPLOYEE_ID> SMOKE_PASSWORD='<password>' node scripts/smoke.mjs https://svams.example.gov.in
```

The read-only checks cover the portal page and its security headers, API and database health, the public list (no owner data, no full chassis), refusal of short searches, 401 without a session, 404 for unknown paths and a refused wrong password; with `SMOKE_USER` it also signs in, reads the activity log and signs out. It creates nothing. **Never run `--workflow` against production** (it needs demo accounts and creates test vehicles).

Then, in the browser:

1. Open `https://<host>/` — the citizen portal with **Login** at the top right.
2. Sign in as the Super Admin, set a new password.
3. **Users and Access**: create the SHO, Police Admin, Auction Inspector, Auction Incharge and Auction Admin accounts. Each gets a one-time password, shown once, which must be changed at first sign-in.
4. **Masters / Settings**: check stations, zones, the helpline and claim documents shown on the portal.

---

## 6. Backups and restore

The `backup` service writes, every 24 hours after it starts:

- `backups/svams-<timestamp>.dump` — `pg_dump -Fc` of the database;
- `backups/svams-uploads-<timestamp>.tar.gz` — the uploaded files.

Copy `./backups` off the host every day (e.g. `rsync` / object storage), and keep `DATA_ENCRYPTION_KEY` and `.env` in a separate secure place.

Take a backup now (e.g. before an upgrade):

```bash
docker compose exec -T db pg_dump -U svams_user -Fc svams > backups/manual-$(date +%Y%m%d-%H%M).dump
docker run --rm -v svams_uploads:/u:ro -v "$PWD/backups":/b alpine tar -czf /b/manual-uploads-$(date +%Y%m%d-%H%M).tar.gz -C /u .
```

(`docker volume ls` shows the exact volume name; it is prefixed with the Compose project name, normally the folder name.)

Restore (stops the API while restoring):

```bash
docker compose stop api
docker compose exec -T db pg_restore -U svams_user -d svams --clean --if-exists < backups/svams-<timestamp>.dump
docker run --rm -v svams_uploads:/u -v "$PWD/backups":/b alpine sh -c "rm -rf /u/* && tar -xzf /b/svams-uploads-<timestamp>.tar.gz -C /u"
docker compose start api
```

Test a restore on a separate machine at least once before going live.

---

## 7. Upgrades

```bash
# 1. back up (section 6)
git fetch && git checkout <new release>
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f api   # migrations run at start
node scripts/smoke.mjs https://<host>
```

Migrations are forward-only (`server/migrations`). To roll back, check out the previous release and restore the backup taken in step 1.

v3.7 note: the migration moves the unused v2 tables into an `archive` schema instead of dropping them; nothing reads them. They can be dropped later with `DROP SCHEMA archive CASCADE` once you no longer need them.

---

## 8. Operations

| Task | Command |
|---|---|
| Status | `docker compose ps` |
| Logs | `docker compose logs --since 1h api web` |
| Restart the API | `docker compose restart api` (also clears in-memory sign-in limits) |
| Database shell | `docker compose exec db psql -U svams_user -d svams` |
| Health | `curl -s https://<host>/api/v1/health` → `{"status":"ok","db":"ok"}` |
| Who changed what | **Activity Log** in the app (Super Admin sees everything) |

Locked-out staff: the Super Admin (or the user's admin) unlocks or resets the password under **Users and Access**.

---

## 9. Security checklist

- [ ] `.env` is `chmod 600`, not in git, and backed up with `DATA_ENCRYPTION_KEY` in a separate vault.
- [ ] HTTPS only, HSTS on the outer proxy, port 80 redirects.
- [ ] Database port not published (`docker compose port db 5432` prints nothing).
- [ ] `SEED_DEMO=false` (the API refuses to start otherwise in production) and no demo accounts exist.
- [ ] Super Admin password changed after the first sign-in; `SUPERADMIN_PASSWORD` removed from `.env`.
- [ ] `TRUST_PROXY` matches the proxies in front, so rate limits and the activity log see real client addresses.
- [ ] Backups copied off the host; a restore tested.
- [ ] `node scripts/smoke.mjs https://<host>` passes after every deployment.

---

## 10. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `required variable … is missing` on `up` | A mandatory secret is not set in `.env`. |
| API restarts, log says `SUPERADMIN_PASSWORD: …` | The first-start password does not meet the rule (10+ chars, a letter and a digit). |
| API cannot reach the database after changing `POSTGRES_PASSWORD` | The password is fixed when the volume is created; change it inside PostgreSQL (`ALTER USER svams_user PASSWORD '…'`) or keep the old one. |
| `429 Too Many Requests` at sign-in | Per-address limit (10 sign-ins / 15 min in the API, 10 auth requests / min in nginx). Wait; check `TRUST_PROXY` if every user shares one address. |
| Citizens get no one-time code | `SMS_WEBHOOK_URL` / token missing or the provider rejects the call (`docker compose logs api`). |
| Uploads fail with 413 | Files over 5 MB are refused by design; also check `client_max_body_size` on the outer proxy. |
