# 🚢 VibeGrid Services — DevOps, Docker Containers & Multi-App VPS Gateway

> **Standards:** Docker Multi-Stage Builds, 2-Tier Reverse Proxy Topology, Zero-Downtime Rolling Deploys, Path-Filtered GitHub Actions  
> **Status:** Production Verified on Ubuntu 24.04 LTS (Host: `srv1869022.hstgr.cloud`, Public IP: `31.97.184.242`)

---

## 📖 Table of Contents
1. [Global VPS Architecture (The Multi-App Gateway)](#1-global-vps-architecture-the-multi-app-gateway)
2. [2-Tier Reverse Proxy & Dynamic DNS Resolution](#2-2-tier-reverse-proxy--dynamic-dns-resolution)
3. [Container Topology & Memory Resource Caps](#3-container-topology--memory-resource-caps)
4. [Path-Filtered CI/CD Multi-Service Pipelines](#4-path-filtered-cicd-multi-service-pipelines)
5. [Automated Cache Warming & Post-Deploy Health Verification](#5-automated-cache-warming--post-deploy-health-verification)
6. [24/7 Container Resource Monitoring via Telegram Bot](#6-247-container-resource-monitoring-via-telegram-bot)

---

## 1. Global VPS Architecture (The Multi-App Gateway)

The production server (`manakhly.tech`) operates as a **Unified Multi-Application Enterprise Host**. Multiple independent systems (VibeGrid, ModelLink, Millensys CMS, and Public APIs) run concurrently on a single 8 GB RAM / 2-Core VPS:

```
manakhly.tech (Host Nginx Edge / Port 80 & 443 with Let's Encrypt SSL)
│
├── www.manakhly.tech                  → Software Engineering Portfolio
├── vibegrid.manakhly.tech             → VibeGrid Platform (Port 8090 Reverse Proxy)
├── modellink.manakhly.tech            → ModelLink Platform (Port 8080)
├── cms.manakhly.tech                  → Millensys CMS (Port 8070)
└── api.manakhly.tech                  → Shared Gateway Endpoints
```

### Edge SSL & SNI Multiplexing:
- **Centralized Edge SSL:** Host Nginx terminates TLS 1.3 at the boundary using Certbot certificates. Individual container stacks do not run Certbot or manage raw SSL certificate volumes, eliminating certificate renewal conflicts.
- **Header Sanitization:** Host Nginx injects `X-Forwarded-For`, `X-Forwarded-Proto $scheme`, and sets `client_max_body_size 50M` for high-resolution media uploads.

---

## 2. 2-Tier Reverse Proxy & Dynamic DNS Resolution

VibeGrid isolates internal microservice ports behind an **Inner App Reverse Proxy** (`vibegrid_reverse_proxy` on port `8090`):

```mermaid
flowchart TD
    Internet["Public HTTPS Traffic"] --> HostNginx["Host Edge Nginx (:443)\n(SSL Termination + Ingress Rate Limiting)"]
    HostNginx -->|proxy_pass http://127.0.0.1:8090| InnerProxy["vibegrid_reverse_proxy (:8090)\n(Dynamic DNS Resolver 127.0.0.11)"]
    
    InnerProxy -->|/api/auth/*, /api/media/*, /api/realtime/*| Gateway["vibegrid_api_gateway (:8000)\n(AppArmor Sandboxed)"]
    InnerProxy -->|/* (Pages, Server Actions, App Routes)| BFF["vibegrid_bff (:3000)\n(Next.js 14 Web Application)"]
    
    Gateway --> Auth["vibegrid_auth (:8001)"]
    Gateway --> Media["vibegrid_media (:8002)"]
    Gateway --> Realtime["vibegrid_realtime (:8005)"]
```

### Dynamic Docker DNS Resolver:
Standard Nginx evaluates upstream container IP addresses only once at startup; if a container restarts with a new IP, Nginx crashes or returns 502 Bad Gateway. VibeGrid solves this with a **dynamic Docker DNS resolver**:
```nginx
# infrastructure/reverse-proxy/nginx.conf
resolver 127.0.0.11 valid=30s ipv6=off;

location / {
    set $upstream_bff vibegrid_bff:3000;
    proxy_pass http://$upstream_bff;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

---

## 3. Container Topology & Memory Resource Caps

On an 8 GB RAM VPS running multiple platforms, runaway memory leaks in any single container can trigger the Linux kernel Out-Of-Memory (OOM) killer. VibeGrid enforces **strict cgroup memory limits** across all containers:

| Container Name | Role | Base Image | Mem Limit | Healthcheck Probe |
|---|---|---|:---:|---|
| `vibegrid_postgres` | Relational Core Store | `postgres:16-alpine` | `1024 MB` | `pg_isready -U vibegrid` |
| `vibegrid_mongo` | Auth & Media NoSQL | `mongo:7-jammy` | `1024 MB` | `mongosh --eval 'db.adminCommand("ping")'` |
| `vibegrid_redis` | Cache & Rate Limiting | `redis:7-alpine` | `512 MB` | `redis-cli ping` |
| `vibegrid_rabbitmq` | Async Event Bus | `rabbitmq:3-management-alpine` | `512 MB` | `rabbitmq-diagnostics -q ping` |
| `vibegrid_minio` | S3 Media Asset Store | `minio/minio:RELEASE...` | `512 MB` | `/minio/health/live` |
| `vibegrid_auth` | Auth Microservice | `node:20-alpine` | `384 MB` | `curl -f http://localhost:8001/health` |
| `vibegrid_media` | Media Microservice | `node:20-alpine` | `384 MB` | `curl -f http://localhost:8002/health` |
| `vibegrid_email` | Email Microservice | `node:20-alpine` | `256 MB` | `curl -f http://localhost:8003/health` |
| `vibegrid_onboarding`| Onboarding Service | `node:20-alpine` | `256 MB` | `curl -f http://localhost:8004/health` |
| `vibegrid_realtime` | Realtime Gateway | `node:20-alpine` | `384 MB` | `curl -f http://localhost:8005/health` |
| `vibegrid_api_gateway`| Nginx API Router | `nginx:1.25-alpine` | `256 MB` | `curl -f http://localhost:8000/health` |
| `vibegrid_reverse_proxy`| Ingress Reverse Proxy | `nginx:1.25-alpine` | `256 MB` | `curl -f http://localhost:8090/health` |
| `vibegrid_bff` | Next.js 14 App UI | `node:20-alpine` | `512 MB` | `curl -f http://localhost:3000/api/health` |

---

## 4. Path-Filtered CI/CD Multi-Service Pipelines

To avoid rebuilding all 14 containers on every single commit, the GitHub Actions deployment workflow implements **Granular Path-Filtering**:

```yaml
# Sample from .github/workflows/deploy-auth.yml
name: Deploy Auth Microservice
on:
  push:
    branches: [main]
    paths:
      - 'services/auth/**'
      - 'packages/**'
      - '.github/workflows/deploy-auth.yml'
```

### Deployment Pipeline Stages:
1. **Source Checkout & Secrets Sync:** Syncs RSA keys (`jwt.private.key`, `jwt.public.key`) to build context.
2. **Deterministic Build:** Builds standalone Docker image tagged with Git commit SHA.
3. **AppArmor Profile Reload:** Refreshes AppArmor profiles into Linux kernel via `apparmor_parser -r`.
4. **Zero-Downtime Rolling Update:** Deploys new container, waits for healthcheck to pass, and terminates old replica.

---

## 5. Automated Cache Warming & Post-Deploy Health Verification

Every successful production deploy automatically executes `scripts/warm-cache.sh`:
1. Queries Edge Gateway health endpoints.
2. Hydrates public feeds (`/`, `/explore`, `/communities`).
3. Fetches taxonomy categories and vibes into Redis.
4. Generates dynamic `sitemap.xml` and warms the Edge cache before real human traffic arrives.

---

## 6. 24/7 Container Resource Monitoring via Telegram Bot

Production health is monitored 24/7 via `scripts/monitor-health.sh` triggered periodically via cron:
- **Thresholds:** Checks container PID count (`PID_WARN=150`), CPU usage (`CPU_WARN=85%`), and Memory (`MEM_WARN=85%`).
- **Telegram Bot API Alerts:** If any container crashes, becomes unhealthy, or exceeds thresholds, an instant alert is dispatched to the administrator's Telegram channel:
  ```bash
  curl -s -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    -d chat_id="${TELEGRAM_CHAT_ID}" \
    -d parse_mode="HTML" \
    -d text="🚨 <b>VibeGrid Production Alert</b>%0AContainer <code>vibegrid_auth</code> memory exceeded 85%%0ACurrent: 91%"
  ```
