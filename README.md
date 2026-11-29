# VibeGrid Services — Distributed Microservices & Worker Pool

> **High-performance microservices and event-driven worker pool powering authentication, object storage presigning, real-time WebSockets, and asynchronous event processing for VibeGrid.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg?logo=typescript)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-9.15-orange.svg?logo=pnpm)](https://pnpm.io/)
[![Tests](https://img.shields.io/badge/Tests-32%20Suites%20%7C%20158%20Passed-brightgreen.svg)]()
[![RabbitMQ](https://img.shields.io/badge/RabbitMQ-AMQP%200--9--1-FF6600.svg?logo=rabbitmq)](https://www.rabbitmq.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-green.svg?logo=mongodb)](https://www.mongodb.com/)
[![MinIO](https://img.shields.io/badge/MinIO-S3%20Compatible-red.svg?logo=minio)](https://min.io/)

---

## ⚡ 10-Second Reviewer & Hiring Manager Scan

- **Live Production VPS:** [https://www.vibegrid.manakhly.tech](https://www.vibegrid.manakhly.tech)
- **Pre-Seeded Reviewer Credentials** (Password: `Password#2026!`):
  - **Staff Infrastructure Lead:** `developer_01@vibegrid.manakhly.tech` (`@omar_farooq`)
  - **AI / ML Researcher:** `creator_02@vibegrid.manakhly.tech` (`@sarah_chen`)
  - **Senior Full-Stack Engineer:** `tech_lead_03@vibegrid.manakhly.tech` (`@alex_rivers`)
- **Key Architecture & Verification Benchmarks:**
  - **158 Automated Microservices Tests** across 32 suites passing at 100% (Auth, Media, Realtime, Onboarding, Email, Contracts).
  - **Asymmetric Cryptography:** Stateless RS256 JWT validation using RSA public/private key pairs with rotation & token family reuse detection.
  - **Asynchronous Event-Driven Architecture (EDA):** RabbitMQ broker with Dead-Letter Exchanges (`dlx.onboarding.retry`) and delayed retry queues (`q.user.onboarding.retry.10s`).
  - **Secure Object Storage:** Presigned S3 upload/download URLs via MinIO with MIME whitelist validation & strict byte quota enforcement.

---

## 🏛️ Microservices Cluster Architecture & Clean Architecture Matrix

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                       CLEAN ARCHITECTURE & DDD AUDIT                        │
├──────────────────────────────────────┬──────────────────────────────────────┤
│ 1. VibeGrid (Next.js 14 BFF Monolith)│ 2. VibeGrid_Services (Microservices) │
├──────────────────────────────────────┼──────────────────────────────────────┤
│ • 12 Tactical DDD Domains:           │ • 5 Microservices:                   │
│   - vibe, social, community, qa,     │   - auth, media, onboarding, email,  │
│     engagement, notification, auth,  │     realtime                         │
│     messaging, safety, taxonomy,     │ • Strict 4-Layer Onion in each:      │
│     outbox, github                   │   - Domain (Entities, Value Objects, │
│ • Hexagonal Onion Structure:         │     Ports, Domain Events)            │
│   - Domain (Entities, Value Objects, │   - Application (Use Cases, DTOs)    │
│     Ports, Result<T>)                │   - Infrastructure (Prisma, RabbitMQ,│
│   - Application (Use Cases)          │     MinIO, Redis, Nodemailer)        │
│   - Infrastructure (Prisma Repos,    │   - Interface (Express HTTP, WS,     │
│     Pino Loggers, Redis Caches)      │     RabbitMQ Consumers)              │
│   - Presentation (Server Actions,    │ • Status: **100% Clean Arch**        │
│     API routes, Atomic UI)           │   (Zero DB leaks across layers)      │
│ • Status: **Backend 100% Clean**     │                                      │
│   (Zero direct prisma in actions)    │                                      │
└──────────────────────────────────────┴──────────────────────────────────────┘
```

```mermaid
flowchart LR
    ClientGateway["2-Layer Nginx Gateway (:80 / :443 / :8000)"] -->|/api/auth/*| AuthService["Auth Service (:8001)"]
    ClientGateway -->|/api/media/*| MediaService["Media Service (:8002)"]
    ClientGateway -->|/socket.io/*| RealtimeService["Realtime WebSocket Service (:8005)"]

    AuthService --> MongoAuth[("MongoDB (Auth)")]
    MediaService --> MongoMedia[("MongoDB (Media Metadata)")]
    MediaService --> MinIOStore[("MinIO S3 Bucket")]

    AuthService -.->|user.registered| RabbitMQ["RabbitMQ Broker (Exchange: domain.events)"]
    RabbitMQ -->|q.user.onboarding| OnboardingWorker["Onboarding Worker (:8004)"]
    RabbitMQ -->|q.email.notifications| EmailWorker["Email Notification Worker (:8003)"]

    RealtimeService <--> RedisHub[("Redis 7 (Pub/Sub & Adapter)")]
```

---

## 📦 Workspace Packages & Services

| Package / Service | Internal Port | Description | Primary Dependencies |
| :--- | :---: | :--- | :--- |
| **`@vibegrid/auth-service`** | `8001` | Asymmetric RS256 JWT, refresh token families, OAuth 2.0 (Google/GitHub), RBAC | Express, Mongoose, Jose, Bcrypt |
| **`@vibegrid/media-service`** | `8002` | MinIO presigned URL issuance, quota enforcement, image metadata tracking | AWS S3 SDK, Express, Mongoose |
| **`@vibegrid/email-service`** | `8003` | Transactional notification email delivery via AMQP worker queues | amqplib, Nodemailer, Pino |
| **`@vibegrid/onboarding-service`**| `8004` | RabbitMQ consumer processing asynchronous user profile initialization | amqplib, Pino, Mongoose |
| **`@vibegrid/realtime-service`** | `8005` | Socket.IO server with Redis adapter for distributed presence & instant messaging | Socket.IO, Redis, JSON Web Token |
| **`@vibegrid/contracts`** | Library | Shared TypeScript interfaces and JSON Schema event definitions | Zod, TypeScript |
| **`@vibegrid/logger`** | Library | Standardized Pino JSON logging with daily file rotation & correlation IDs | Pino, Pino-Roll |

---

## 🧪 Monorepo Test Scorecard

```text
Scope: 7 of 8 workspace projects
Test Suites: 32 passed, 32 total
Tests:       158 passed, 158 total (114 in Auth Service)
Snapshots:   0 total
Status:      100% PASS (Zero Failures, Zero Skipped)
```

Targeted suites verify:
- **Asymmetric Token Cryptography:** RS256 key loading, token verification, token revocation families.
- **OAuth & User Provisioning:** Google/GitHub profile linking and idempotent account creation.
- **Presigned URL Lifecycle:** S3 command builders, valid expiry headers, MIME-type whitelists.
- **WebSocket PubSub:** Multi-instance Redis adapter room synchronization and presence tracking.
- **Asynchronous Retry Queues:** RabbitMQ dead-letter retry logic and event contract validation.

---

## 🚀 Quick Start & Development

### Prerequisites
- Node.js 20+
- pnpm 9.15+
- Docker & Docker Compose

### 1. Installation
```bash
git clone https://github.com/Ahmed-Manakhly/VibeGrid_Services.git
cd VibeGrid_Services
pnpm install
```

### 2. Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

### 3. Launch Supporting Infrastructure
```bash
docker compose -f infrastructure/docker-compose.yml up -d
```

### 4. Run Microservices
```bash
# Start all microservices in parallel
pnpm dev:all

# Or run individual services
pnpm dev:auth
pnpm dev:media
pnpm dev:realtime
```

### 5. Run Verification & Tests
```bash
# Typecheck across all workspace packages
pnpm -r typecheck

# Run all 32 test suites across services
pnpm -r test
```

---

## 🛡️ Database Maintenance & Cleaners

The services include automated maintenance scripts:

```bash
# Clean authentication & media MongoDB collections
pnpm clean:mongo:all

# Specific cleaner options
node services/auth/scripts/clean_mongo.js --include-admins
node services/media/scripts/clean_media_mongo.js
```

---

## 📄 License
This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
