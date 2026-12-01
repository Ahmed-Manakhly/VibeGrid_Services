# 🚀 VibeGrid Quick Start & Operations Guide

> **Authoritative How-To Guide for Local Development, Docker Cluster, Seeding Engine, and Postman API Testing.**  
> Applicable across both repositories: `VibeGrid` (Next.js 14 BFF & UI) and `VibeGrid_Services` (Distributed Microservices).

---

## 📖 Table of Contents
0. [Prerequisites & Two-Repo Integration Setup](#0-prerequisites--two-repo-integration-setup)
1. [Environment Setup & Secrets](#1-environment-setup--secrets)
2. [Local Host Development](#2-local-host-development)
3. [Docker Multi-Service Cluster](#3-docker-multi-service-cluster)
4. [Deterministic Seeding Engine (8 Bot Flows)](#4-deterministic-seeding-engine-8-bot-flows)
5. [Database Cleaners & Safe Resets](#5-database-cleaners--safe-resets)
6. [Pre-Configured Personas & Reviewer Credentials](#6-pre-configured-personas--reviewer-credentials)
7. [Comprehensive Automated & Postman Testing](#7-comprehensive-automated--postman-testing)
8. [Port Allocation & Architecture Summary](#8-port-allocation--architecture-summary)

---

## 0. Prerequisites & Two-Repo Integration Setup

> ⚠️ **Both Repositories Are Required Together:**
> - **[`VibeGrid_Services`](https://github.com/Ahmed-Manakhly/VibeGrid_Services)** provides the backing infrastructure (PostgreSQL, MongoDB, Redis, RabbitMQ, MinIO), the Nginx API Gateway (`:8000`), and the 5 microservices (`Auth :8001`, `Media :8002`, `Email :8003`, `Onboarding :8004`, `Realtime :8005`).
> - **[`VibeGrid`](https://github.com/Ahmed-Manakhly/VibeGrid)** provides the Next.js 14 BFF (`:3000`), React 19 UI, Server Actions, and the HTTP seeding bots (`seeding_scripts/`).

### Clone Both Repositories Side-by-Side & Create Shared Network:
```bash
mkdir -p ~/projects && cd ~/projects

# 1. Clone Backend Microservices & Infrastructure (START THIS FIRST)
git clone https://github.com/Ahmed-Manakhly/VibeGrid_Services.git

# 2. Clone Next.js BFF & Frontend Web App
git clone https://github.com/Ahmed-Manakhly/VibeGrid.git

# 3. Create the shared external Docker network connecting both repos
docker network create vibegrid_net
```

### How the Two Repos Integrate:
- **Network Bridge:** Both `VibeGrid_Services/infrastructure/docker-compose.dev.yml` and `VibeGrid/docker-compose.dev.yml` attach to the external `vibegrid_net` network.
- **API Gateway Routing:** `VibeGrid/.env` points `BASE_API_URL_DEV="http://localhost:8000"` (for host `npm run dev`) and `BASE_API_URL_DOCKER_DEV="http://vibegrid_api_gateway:8000"` (for Docker container execution).
- **Shared Credentials & JWT Key:** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, and `REDIS_PASSWORD` in `VibeGrid/.env` must match `VibeGrid_Services/.env`, and `JWT_PUBLIC_KEY` in `VibeGrid/.env` must match the RS256 public key generated for `VibeGrid_Services/services/auth`.

---

## 1. Environment Setup & Secrets

VibeGrid enforces a **Two-Tier Environment Architecture**:
- **Tier 1 (Docker Orchestrator):** `VibeGrid_Services/.env` drives all Docker containers and network communication.
- **Tier 2 (Service Local Envs):** Each service folder (`services/*/`) has its own `.env` for native host testing (`npm test`).

### Initialize Environment Files:
```bash
# 1. Root Microservices Orchestrator & Services
cd ~/projects/VibeGrid_Services
cp .env.example .env
cp services/auth/.env.example services/auth/.env
cp services/media/.env.example services/media/.env
cp services/email/.env.example services/email/.env
cp services/onboarding/.env.example services/onboarding/.env
cp services/realtime/.env.example services/realtime/.env

# 2. Next.js BFF & Frontend
cd ~/projects/VibeGrid
cp .env.example .env
cp seeding_scripts/.env.example seeding_scripts/.env
```

---

## 2. Local Host Development

### Running the Backend Services:
Ensure databases (PostgreSQL, MongoDB, Redis, RabbitMQ, MinIO) are running via Docker:
```bash
cd ~/projects/VibeGrid_Services
docker compose -f infrastructure/docker-compose.dev.yml up -d postgres mongo redis rabbitmq minio
```

Run any microservice natively:
```bash
cd ~/projects/VibeGrid_Services/services/auth
npm install
npm run dev # Runs on http://localhost:8001
```

### Running the Next.js 14 BFF Web Application:
```bash
cd ~/projects/VibeGrid
npm install
npx prisma generate
npm run dev # Runs on http://localhost:3000
```

---

## 3. Docker Multi-Service Cluster

To launch the full 14-container distributed ecosystem with healthchecks, non-root users, and memory limits:

### Development Cluster:
```bash
cd ~/projects/VibeGrid_Services
docker compose -f infrastructure/docker-compose.dev.yml up -d --build
```

### Verify Container Health:
```bash
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```
All services expose health endpoints:
- Auth: `http://localhost:8001/health`
- Media: `http://localhost:8002/health`
- Email: `http://localhost:8003/health`
- Onboarding: `http://localhost:8004/health`
- Realtime: `http://localhost:8005/health`
- BFF UI: `http://localhost:3000/api/health`

---

## 4. Deterministic Seeding Engine (8 Bot Flows)

VibeGrid features an enterprise HTTP seeding engine that operates through the Next.js BFF (`/api/*`), giving 100% environment parity between local development and production VPS.

### Execution Options:

#### Option A: Run Full Seeding Pipeline (All 8 Flows)
```bash
cd ~/projects/VibeGrid

# Run locally against http://localhost:3000/api (Flows 01 -> 07; add 'all' to include Flow 00 Taxonomy)
node seeding_scripts/run_all.js all

# Or run against Production VPS (uses PROD_API_URL in seeding_scripts/.env):
node seeding_scripts/run_all.js prod all
```

#### Option B: Granular Flow-by-Flow Execution
```bash
cd ~/projects/VibeGrid

# Flow 00: Core Taxonomy & Vibes
node seeding_scripts/00_taxonomy_flow/bot.js

# Flow 01: 8 Developer Personas with MinIO Avatars & Interests
node seeding_scripts/01_auth_profile_flow/bot.js

# Flow 06: Developer Communities / Guilds
node seeding_scripts/06_communities_flow/bot.js

# Flow 02: Rich Posts (Images, Dilemma Polls, Solutions, Snippets)
node seeding_scripts/02_posts_media_flow/bot.js

# Flow 03: Dense Social Graph (Follows & Connections)
node seeding_scripts/03_social_graph_flow/bot.js

# Flow 04: Engagement Matrix (Likes, Threaded Comments, Poll Votes)
node seeding_scripts/04_engagement_flow/bot.js

# Flow 05: Bookmarks & Realtime Notifications
node seeding_scripts/05_notifications_flow/bot.js

# Flow 07: 1-on-1 Direct Messaging Threads
node seeding_scripts/07_messages_flow/bot.js
```

---

## 5. Database Cleaners, Safe Resets & Production Re-Seed

We enforce a strict two-tier database maintenance dichotomy (configured via `VPS_SSH_HOST` in `seeding_scripts/.env`):

### Tier 1: Targeted Bot Resets (Preserves Real User Data)
Deletes **only** bot-created records (`@vibegrid.manakhly.tech`), flushes Redis, and automatically replenishes `data_input.json`:
```bash
cd ~/projects/VibeGrid

# Local targeted reset (individual flow or all flows):
node seeding_scripts/02_posts_media_flow/reset.js
node seeding_scripts/reset_all.js

# Production VPS targeted bot reset over SSH (preserves real human accounts):
bash seeding_scripts/remote_reset_all.sh --confirm
```

### Tier 2: Nuclear Database Wipers (Bare-Metal Clean Across All DBs)
Wipes 100% of Auth MongoDB, restarts Auth to re-bootstrap admins (`admin@` & `dev@`), wipes Media MongoDB, and wipes PostgreSQL + Redis:
```bash
# Local bare-metal clean:
cd ~/projects/VibeGrid_Services && npm run clean:mongo:all && docker restart vibegrid_auth_dev
cd ~/projects/VibeGrid && node seeding_scripts/raw_db_wipers/wipe_postgres_redis.js --confirm

# Production VPS bare-metal clean over SSH (Auth Mongo + Media Mongo + PostgreSQL + Redis):
cd ~/projects/VibeGrid
bash seeding_scripts/raw_db_wipers/remote_wipe_raw_db.sh --confirm

# Re-seed Production after a Nuclear Wipe (replenish queue + run all 8 flows):
cp seeding_scripts/data_reference.json seeding_scripts/data_input.json
rm -f seeding_scripts/session_state.json seeding_scripts/*_flow/session_state.json
node seeding_scripts/run_all.js prod all
```

---

## 6. Pre-Configured Personas & Reviewer Credentials

### System Administrators (Bootstrapped):
| Role | Email | Password | Verification Status |
|---|---|---|:---:|
| **Admin** | `admin@vibegrid.manakhly.tech` | `V1b3Gr1d_Adm!n2026` | Pre-verified (`true`) |
| **Developer (Super Admin)** | `dev@vibegrid.manakhly.tech` | `V1b3Gr1d_D3v!2026` | Pre-verified (`true`) |

### Seeding Personas (Generated by Flow 01):
All personas use password: `Password#2026!` (defined in `seeding_scripts/data_reference.json`):
- `developer_01@vibegrid.manakhly.tech` (`@omar_farooq` — Staff Infrastructure & DevOps Lead)
- `creator_02@vibegrid.manakhly.tech` (`@sarah_chen` — Distributed Systems & AI Researcher)
- `tester_03@vibegrid.manakhly.tech` (`@youssef_dev` — Systems Programmer & Rustacean)
- `architect_04@vibegrid.manakhly.tech` (`@elena_code` — Principal Frontend Architect)
- `lead_05@vibegrid.manakhly.tech` (`@noah_mansour` — Engineering Lead)
- `engineer_06@vibegrid.manakhly.tech` (`@maya_systems` — Distributed Systems Engineer)
- `engineer_07@vibegrid.manakhly.tech` (`@zaid_backend` — Backend & API Engineer)
- `security_08@vibegrid.manakhly.tech` (`@tariq_security` — Application Security Specialist)

---

## 7. Comprehensive Automated & Postman Testing

### Monorepo Automated Tests (327 Tests, 100% PASS):

#### 1. Next.js BFF & Application Core (`VibeGrid`):
```bash
cd ~/projects/VibeGrid

# Run full test suite in band:
npm test -- --runInBand

# Run single targeted test:
npm test -- src/lib/__tests__/seo.test.ts

# TypeScript compilation check:
npx tsc --noEmit
```

#### 2. Microservices Cluster (`VibeGrid_Services`):
```bash
cd ~/projects/VibeGrid_Services

# Run tests across all 7 workspace packages:
pnpm test

# Run isolated auth microservice tests (114 tests):
pnpm --filter @vibegrid/auth test
```

### Postman QA Suite Verification:
1. Import collections from `VibeGrid/tests/postman/` or `VibeGrid_Services/tests/postman/`:
   - `VibeGrid_BFF_API.postman_collection.json`
   - `VibeGrid_Microservices.postman_collection.json`
2. Select Environment:
   - `VibeGrid Local` (`baseUrl`: `http://localhost:3000`)
   - `VibeGrid Production` (`baseUrl`: `https://www.vibegrid.manakhly.tech`)
3. Run Collection with Postman Runner or Newman CLI:
   ```bash
   newman run VibeGrid_BFF_API.postman_collection.json -e VibeGrid_Local.postman_environment.json
   ```

---

## 8. Port Allocation & Architecture Summary

| Service / Component | Internal Port | Host / Ingress Port | Protocol / Technology |
|---|:---:|:---:|---|
| **Next.js 14 BFF Web UI** | `3000` | `3000` / `8090` (Prod) | React 19, Server Actions, REST |
| **Auth Microservice** | `8001` | `8001` | Fastify, TypeScript, Mongo, Argon2id, RS256 |
| **Media Microservice** | `8002` | `8002` | Express, TypeScript, Mongo, MinIO S3 |
| **Email Microservice** | `8003` | `8003` | Fastify, TypeScript, Redis, Nodemailer |
| **Onboarding Microservice**| `8004` | `8004` | Express, TypeScript, PostgreSQL, Prisma |
| **Realtime Gateway** | `8005` | `8005` | Socket.io, Node.js, Redis Adapter |
| **Internal API Gateway** | `8000` | `8000` (Docker internal) | Nginx Reverse Proxy & Token Confinement |
| **PostgreSQL 16** | `5432` | `5432` | Relational Core Data & Outbox Events |
| **MongoDB 7** | `27017` | `27017` | Auth Credentials & Media Metadata |
| **Redis 7** | `6379` | `6379` | Distributed Cache, Locks, Rate Limiting |
| **RabbitMQ** | `5672` | `5672` (AMQP), `15672` (UI)| Async Event Bus & Notification Outbox |
| **MinIO Object Storage** | `9000` | `9000` (S3), `9001` (Console) | S3-Compatible Media Asset Store |
