# Massar — Production Deployment & Hardening Guide

Target setup: **one VPS (Ubuntu 22.04) · everything in Docker · Cloudflare in front (Full Strict + Origin cert)**.

This guide takes the app from "works on my machine" to a hardened public deployment. Work through the parts **in order**. Commands assume Ubuntu 22.04.

> **Files this guide uses (already in the repo):**
> `docker-compose.prod.yml`, `front/nginx.prod.conf`, `.env.production.example`, `scripts/backup-mongo.sh`. The dev `docker-compose.yml` / `front/nginx.conf` are untouched.

---

## Part 0 — Secrets hygiene (do this first)

A `.env` was committed to git. Even if it only held dev defaults, **never** track it, and never reuse any value that was ever in git for production.

### 0.1 Stop tracking it
```bash
git rm --cached .env
git commit -m "chore: stop tracking .env (secrets belong on the server only)"
```
`.gitignore` already ignores `.env`, so it won't come back.

### 0.2 Purge it from history (it's still in old commits on GitHub)
Pick **one** tool.

**git-filter-repo (recommended):**
```bash
pip install git-filter-repo
git filter-repo --path .env --invert-paths --force
git remote add origin https://github.com/MohamedBaghouli/NEW-REPO.git   # filter-repo drops the remote
git push origin --force --all
git push origin --force --tags
```

**BFG (alternative):**
```bash
# download bfg.jar from https://rtyley.github.io/bfg-repo-cleaner/
java -jar bfg.jar --delete-files .env
git reflog expire --expire=now --all && git gc --prune=now --aggressive
git push --force
```
> A force-push rewrites history. Tell any collaborators to re-clone afterwards. GitHub may keep cached copies briefly, so **rotating the secrets (below) is what truly protects you** — purging is cleanup.

### 0.3 Use fresh production secrets (never the old ones)
Generate strong values for the server `.env` (Part D):
```bash
openssl rand -hex 48      # SECRET_KEY  (signs JWTs — must be unique & secret)
openssl rand -base64 24   # Mongo password
```
> Rotating `SECRET_KEY` invalidates existing login tokens (everyone re-logs in) — expected and harmless.

---

## Part A — Harden the VPS

SSH in as root, then:

### A.1 Create a non-root sudo user
```bash
adduser massar
usermod -aG sudo massar
rsync --archive --chown=massar:massar ~/.ssh /home/massar   # copy your SSH key
```
From now on log in as `massar` and use `sudo`.

### A.2 Lock down SSH
Edit `/etc/ssh/sshd_config`:
```
PermitRootLogin no
PasswordAuthentication no
```
```bash
sudo systemctl restart ssh
```
> Make sure key-based login as `massar` works **before** you close the root session.

### A.3 Firewall (ufw) — SSH only for now (web ports opened to Cloudflare in Part C)
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw enable
```

### A.4 Automatic security updates
```bash
sudo apt update && sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades
```

### A.5 fail2ban (SSH brute-force protection)
```bash
sudo apt install -y fail2ban
sudo systemctl enable --now fail2ban
```

### A.6 Swap (only if the VPS has ≤ 2 GB RAM) + timezone
```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
sudo timedatectl set-timezone Africa/Tunis
```

---

## Part B — Install Docker

```bash
sudo apt update && sudo apt install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu jammy stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update && sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker massar    # log out/in for this to take effect
```

---

## Part C — Cloudflare (TLS edge + DDoS/WAF + origin lockdown)

### C.1 DNS
- Add your domain to Cloudflare; point your registrar at Cloudflare's nameservers.
- Create an **A record** `@` → your VPS IP, **Proxied (orange cloud)**. Add `www` too.

### C.2 TLS
- **SSL/TLS → Overview → Full (Strict)**.
- **SSL/TLS → Origin Server → Create Certificate** (15-year cert). Save the two PEM blocks on the VPS:
```bash
sudo mkdir -p /etc/ssl/massar
sudo nano /etc/ssl/massar/origin.pem   # paste the certificate
sudo nano /etc/ssl/massar/origin.key   # paste the private key
sudo chmod 600 /etc/ssl/massar/origin.key
```
(These are mounted into the nginx container by `docker-compose.prod.yml`.)
- Turn on **Always Use HTTPS** and **HSTS** (SSL/TLS → Edge Certificates).

### C.3 Lock the firewall so the origin only accepts Cloudflare
This is what stops attackers from bypassing Cloudflare by hitting your IP directly:
```bash
for ip in $(curl -s https://www.cloudflare.com/ips-v4); do sudo ufw allow from $ip to any port 443 proto tcp; sudo ufw allow from $ip to any port 80 proto tcp; done
for ip in $(curl -s https://www.cloudflare.com/ips-v6); do sudo ufw allow from $ip to any port 443 proto tcp; sudo ufw allow from $ip to any port 80 proto tcp; done
sudo ufw reload
```

### C.4 Protection rules (Cloudflare dashboard)
- **Security → WAF** → enable Managed Rules.
- **Security → Bots** → Bot Fight Mode on.
- **Security → WAF → Rate limiting rules** → e.g. limit `/*login*` to ~10 req/min per IP (defence-in-depth on top of the app's slowapi).
- Know where **"Under Attack" mode** is (Security → Settings) for emergencies.

---

## Part D — Deploy the app

```bash
sudo mkdir -p /opt/massar && sudo chown $USER:$USER /opt/massar
git clone https://github.com/MohamedBaghouli/NEW-REPO.git /opt/massar
cd /opt/massar

cp .env.production.example .env
nano .env          # fill in the strong secrets from Part 0.3 + your domain in ALLOWED_ORIGINS

docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps     # all healthy?
```

### D.1 Create the super-admin
Review `backend/seed.py` first — for production you want **only** the super-admin, not demo data. Then:
```bash
docker compose -f docker-compose.prod.yml exec backend python seed.py
```
(If `seed.py` inserts demo schools/candidates, trim it to just the super-admin for a clean prod DB.)

### D.2 Smoke test
```bash
curl -sS https://YOURDOMAIN/api/health        # {"status":"ok"} via Cloudflare
```
- Log in on the web; in DevTools → Application → Cookies, confirm the auth cookie is **Secure + HttpOnly + SameSite**.
- Confirm the API is **not** reachable directly (there is no published `8000`/`27017` port — verify with `sudo ss -tlnp`).

---

## Part E — Off-site backups

A single VPS is one disk failure from total data loss. Set up nightly off-site dumps.

```bash
sudo apt install -y rclone
rclone config            # create a remote (e.g. "r2" for Cloudflare R2, or B2/S3)
chmod +x scripts/backup-mongo.sh
# fill BACKUP_RCLONE_REMOTE / BACKUP_RCLONE_PATH / BACKUP_RETENTION_DAYS in .env
./scripts/backup-mongo.sh            # run once to verify
```
Schedule it (nightly 02:30):
```bash
crontab -e
# 30 2 * * * /opt/massar/scripts/backup-mongo.sh >> /var/log/massar-backup.log 2>&1
```
**Do a restore drill** at least once (see the commented restore commands at the bottom of `scripts/backup-mongo.sh`) — an untested backup is not a backup.

---

## Part F — Monitoring & maintenance

- **Logs:** `docker compose -f docker-compose.prod.yml logs -f --tail=100` · `sudo fail2ban-client status sshd`
- **Updates (app):**
  ```bash
  cd /opt/massar && git pull
  docker compose -f docker-compose.prod.yml up -d --build
  ```
- **Updates (base images):** rebuild periodically to pull patched `mongo:7` / `python:3.12-slim` / `node`/`nginx` layers.
- **Uptime:** add a free monitor (UptimeRobot, or self-host Uptime-Kuma) hitting `/api/health`.
- **Disk:** `df -h` occasionally; Docker log rotation is already capped in the prod compose.

---

## Part G — Go-live checklist

- [ ] `.env` untracked + purged from history; **production secrets are fresh** (never in git)
- [ ] `SECRET_KEY` = `openssl rand -hex 48`; Mongo password strong
- [ ] `.env`: `COOKIE_SECURE=true`, `FORCE_HTTPS=true`, `ALLOWED_ORIGINS` = your domain
- [ ] Non-root sudo user; SSH key-only; root + password login disabled
- [ ] ufw enabled; 80/443 open **only to Cloudflare IPs**; SSH allowed
- [ ] unattended-upgrades + fail2ban active
- [ ] Cloudflare: proxied DNS, Full (Strict), Origin cert installed, WAF + rate rules on
- [ ] `docker compose -f docker-compose.prod.yml ps` all healthy
- [ ] No public `8000` / `27017` (`sudo ss -tlnp`)
- [ ] Auth cookie verified Secure + HttpOnly in the browser
- [ ] Backups running + **one restore tested**
- [ ] Uptime monitor on `/api/health`

---

## Appendix — Already handled in the app (you don't need to add these)

Your application code is in good shape; these are intentionally in place:

- **Auth:** HTTP-only cookies (web) / bearer + session-verifier (mobile), single active session, 3-device limit, bcrypt hashing.
- **CSRF:** double-submit cookie/header with constant-time compare; admin **password step-up** for super-admin writes.
- **Security headers:** `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and HSTS on HTTPS — plus **CSP** added in `nginx.prod.conf`.
- **Rate limiting:** slowapi per-IP on auth/public endpoints + nginx `limit_req`/`limit_conn` (real client IP recovered from Cloudflare).
- **Containers:** backend runs as a **non-root** user; healthchecks, restart policies, resource limits, and log rotation on every service.
- **Validation:** all input validated server-side by Pydantic; Mongo search uses `re.escape` (no ReDoS / NoSQL injection). Client-side validation is a UX nicety, not a security control — the server is authoritative.
