# VibeGrid Services — Project Overview & Quickstart Guide

This guide covers getting started with the **VibeGrid Services** distributed backend, including local environment setup, container orchestration, and verified seeding commands.

---

## 1. System Requirements

- **Node.js**: `v20.x` or higher
- **pnpm**: `v9.15.0` or higher (`npm install -g pnpm@9.15.0`)
- **Docker & Docker Compose**: Docker Engine `24.x`+ with Compose V2
- **RAM**: Minimum 4GB available for the full container cluster

---

## 2. Local Development Setup

> 🔗 **Two-Repository Architecture:** `VibeGrid_Services` must be paired with the companion **[`VibeGrid`](https://github.com/Ahmed-Manakhly/VibeGrid)** repository (Next.js 14 BFF, Web UI, and `seeding_scripts/`). See [`QUICKSTART.md`](../QUICKSTART.md) for the complete end-to-end startup guide.

### 2.1 Clone Both Repositories & Install Dependencies
```bash
# Clone the distributed backend cluster and companion BFF/UI repository side by side
git clone https://github.com/Ahmed-Manakhly/VibeGrid_Services.git
git clone https://github.com/Ahmed-Manakhly/VibeGrid.git

# Create the shared Docker bridge network
docker network create vibegrid_net

cd VibeGrid_Services

# Install workspace dependencies using pnpm
pnpm install
```

### 2.2 Configure Environment Variables
Copy the development environment templates for all services:
```bash
cp .env.example .env
cp services/auth/.env.example services/auth/.env
cp services/media/.env.example services/media/.env
cp services/realtime/.env.example services/realtime/.env
cp services/onboarding/.env.example services/onboarding/.env
cp services/email/.env.example services/email/.env
```

### 2.3 Spin Up Infrastructure via Docker Compose
To launch backing datastores (PostgreSQL, MongoDB, Redis, RabbitMQ, MinIO), the 5 microservices, and the API Gateway:
```bash
docker compose -f infrastructure/docker-compose.dev.yml up -d --build
```

Verify that all containers are healthy:
```bash
docker compose -f infrastructure/docker-compose.dev.yml ps
```

---

## 3. Database Seeding & Evaluation Personas

The HTTP seeding bots reside in the companion [`VibeGrid`](https://github.com/Ahmed-Manakhly/VibeGrid) repository (`VibeGrid/seeding_scripts/`) and populate the cluster through the Next.js BFF (`http://localhost:3000/api/*`):

```bash
# Run the automated 8-flow seeding pipeline for local development
cd ../VibeGrid/seeding_scripts
node run_all.js
```

### Pre-Seeded Test Accounts (Default Seed Password: `Password#2026!`)

| Persona | Email | Role / Focus |
| :--- | :--- | :--- |
| **System Admin** | `admin@vibegrid.manakhly.tech` | Pre-bootstrapped Admin (`V1b3Gr1d_Adm!n2026`) |
| **Developer Super Admin** | `dev@vibegrid.manakhly.tech` | Pre-bootstrapped Super Admin (`V1b3Gr1d_D3v!2026`) |
| **Staff DevOps Lead** | `developer_01@vibegrid.manakhly.tech` | `@omar_farooq` — Seeded persona with MinIO avatar & posts |
| **AI Systems Researcher** | `creator_02@vibegrid.manakhly.tech` | `@sarah_chen` — Seeded persona with guilds & discussions |

---

## 4. Running Tests & Quality Verification

VibeGrid Services maintains comprehensive automated test suites across all packages:

```bash
# Run all unit and integration tests across the workspace
npx pnpm -r test

# Run tests with code coverage reporting
npx pnpm -r test -- --coverage

# Typecheck the entire TypeScript codebase
npx pnpm -r exec tsc --noEmit
```
