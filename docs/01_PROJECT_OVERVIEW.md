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

### 2.1 Clone & Install Dependencies
```bash
# Clone the repository
git clone https://github.com/manakhly/VibeGrid_Services.git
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
To launch backing datastores (MongoDB, Redis, RabbitMQ, MinIO) and the API Gateway:
```bash
docker compose -f docker-compose.dev.yml up -d
```

Verify that all containers are healthy:
```bash
docker compose -f docker-compose.dev.yml ps
```

---

## 3. Database Seeding & Evaluation Personas

To populate the local cluster with realistic test data, users, and guild discussions:

```bash
# Run the automated seeding script for local development
node seeding_scripts/run_all.js local all
```

### Pre-Seeded Test Accounts (Default Password: `Password#2026!`)

| Persona | Email | Username | Description |
| :--- | :--- | :--- | :--- |
| **Platform Architect** | `developer_01@vibegrid.manakhly.tech` | `@omar_farooq` | Full administrative access, pre-verified |
| **AI Systems Engineer** | `creator_02@vibegrid.manakhly.tech` | `@sarah_chen` | Creator persona with pre-populated posts |
| **Frontend Lead** | `tech_lead_03@vibegrid.manakhly.tech` | `@alex_rivers` | Guild moderator with active discussions |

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
