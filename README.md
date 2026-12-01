# 🚀 VibeGrid Services — Distributed Microservices Cluster

> **Enterprise Senior / Staff Software Engineering Portfolio Project**  
> Architected, implemented, and maintained by **Ahmed Manakhly** ([manakhly.tech](https://manakhly.tech) | [GitHub Profile](https://github.com/Ahmed-Manakhly))  
>  
> 🌐 **Live Production Endpoint:** [https://www.vibegrid.manakhly.tech](https://www.vibegrid.manakhly.tech)  
> 📖 **Companion Web App Repository:** [`VibeGrid`](https://github.com/Ahmed-Manakhly/VibeGrid) (Next.js 14 BFF & Web Application)

---

## ⚡ 10-Second Architectural Overview
- **System Architecture:** Distributed Polyglot Microservices cluster (Fastify, Express, Socket.io, TypeScript) orchestrated via Docker Compose and an Nginx API Gateway.
- **Data & Storage Topologies:** Multi-database persistence using PostgreSQL 16 (Relational transactional core), MongoDB 7 (Auth credentials & media metadata), Redis 7 (Cache, distributed locks, rate limiting), MinIO (S3 asset storage), and RabbitMQ (Asynchronous event bus).
- **Security & Sandboxing:** Linux kernel AppArmor profiles (`vibegrid-restrict-*`), non-root container runtimes (`UID:GID 1000:1000`), Argon2id password hashing, RS256 asymmetric JWT key confinement, SSRF cloud metadata IP shields, and 3-layer rate limiting.
- **Observability:** High-speed structured JSON logging via Pino with canonical 7-field PII redaction, non-root directory safety fallbacks, and end-to-end `X-Request-ID` correlation tracing.
- **Multi-App VPS Production Gateway:** Running live on Ubuntu 24.04 LTS behind a Host Edge Nginx reverse proxy with dynamic Docker DNS resolution (`127.0.0.11`) and 24/7 Telegram Bot container resource monitoring.
- **Test Baseline:** 32 test suites, 158 automated tests passing across 7 workspace packages (114 tests in Auth microservice), strict type safety.

---

## 🚀 Quick Start & Multi-Repo Integration

> 🔗 **Companion BFF & Web UI Repository (`VibeGrid`):**
> `VibeGrid_Services` provides the distributed backend microservices, datastores, and Nginx API Gateway (`:8000` / `:8090`). To run the full web application, Server Actions, UI, and the HTTP seeding bots (`seeding_scripts/`), pair this cluster with the companion frontend/BFF repository: **[`VibeGrid`](https://github.com/Ahmed-Manakhly/VibeGrid)**.

### How Both Repositories Connect:
1. **Shared Docker Network (`vibegrid_net`):** Both `VibeGrid_Services/infrastructure/docker-compose.dev.yml` and `VibeGrid/docker-compose.dev.yml` attach to the external `vibegrid_net` bridge network.
2. **Gateway & Service Routing:** `VibeGrid` BFF communicates with microservices through `vibegrid_api_gateway:8000` (inside Docker) or `http://localhost:8000` (local host dev).
3. **Cryptographic & DB Contract:** `VibeGrid/.env` shares `POSTGRES_*` / `REDIS_PASSWORD` credentials and mounts the RS256 `JWT_PUBLIC_KEY` issued by `VibeGrid_Services/services/auth`.

Looking to run the microservices locally, launch the multi-service Docker cluster, seed the databases via `VibeGrid/seeding_scripts/`, or run API integration tests?  
👉 **[Read the Full QUICKSTART Guide (Shared Two-Repo Runbook)](./QUICKSTART.md)**

---

## 📖 Complete Documentation Book Framework

The `VibeGrid_Services` backend cluster contains comprehensive, publication-grade engineering documentation organized as a unified chapter book inside the [`docs/`](./docs) directory:

| Chapter | Document Title | Technical Architecture Scope |
|:---:|:---|:---|
| 📘 **00** | **[Staff-Level Architecture Guide](./docs/00_STAFF_LEVEL_ARCHITECTURE_GUIDE.md)** | Distributed microservices domain mapping, polyglot persistence, asynchronous message topologies, and port assignments (8001-8005). |
| 📘 **01** | **[Project Overview & Microservices Matrix](./docs/01_PROJECT_OVERVIEW.md)** | High-level system overview, service decomposition, core business capabilities, and runtime container matrix. |
| 📘 **02** | **[Portfolio Case Study & Performance Ledger](./docs/02_PORTFOLIO_CASE_STUDY.md)** | Architectural trade-offs, capacity calculations, latency benchmarks, and failure mitigation strategies. |
| 📘 **03** | **[High-Level Design (HLD) & Event-Driven Topology](./docs/03_HIGH_LEVEL_DESIGN_HLD.md)** | Strategic & Tactical DDD model, RabbitMQ event bus, transactional outbox pattern, and microservice bounded contexts. |
| 📘 **04** | **[Database Design & Multi-DB Ledger](./docs/04_DATABASE_DESIGN_AND_LEDGER.md)** | Data modeling across PostgreSQL 16, MongoDB 7, Redis 7, and MinIO S3, including indexing strategies and foreign-key reset cascades. |
| 📘 **05** | **[Feature Deep Dives & Low-Level Design (LLD)](./docs/05_FEATURE_DEEP_DIVES_AND_LLD.md)** | Low-level class diagrams, GoF design patterns (Factory, Strategy, Adapter), and algorithmic implementations. |
| 📘 **06** | **[Security Architecture, Logging & Linux AppArmor](./docs/06_SECURITY_LOGGING_AND_APPARMOR.md)** | 3-layer rate limiting, RS256 token confinement, Argon2id, SSRF metadata shield, Pino PII redaction, and AppArmor kernel profiles. |
| 📘 **07** | **[DevOps, Containers & VPS Gateway Architecture](./docs/07_DEVOPS_CONTAINERS_AND_CICD.md)** | Multi-app VPS architecture (`manakhly.tech`), 2-tier Nginx proxy with dynamic DNS, strict memory caps, and path-filtered GitHub Actions. |
| 📘 **08** | **[Environment Seeding & Testing Automation](./docs/08_ENVIRONMENT_SEEDING_AND_TESTING.md)** | The 8-flow deterministic seeding bot engine, Postman QA collection automation, and unit/integration test specifications. |
| 📘 **09** | **[Environment Operations & Disaster Recovery Runbook](./docs/09_ENVIRONMENT_OPERATIONS_RUNBOOK.md)** | 24/7 Telegram bot monitoring (`monitor-health.sh`), zero-downtime rolling deploys, database backup/restore procedures, and troubleshooting. |

---

## 🏛️ Microservice Ports & Cluster Topology

| Service | Internal Port | Host Port | Runtime & Framework | Primary Storage |
|---|:---:|:---:|---|---|
| **Auth Service** | `8001` | `8001` | Fastify / TypeScript | MongoDB 7 (Argon2id, RS256) |
| **Media Service** | `8002` | `8002` | Express / TypeScript | MongoDB 7 & MinIO Object Storage |
| **Email Service** | `8003` | `8003` | Fastify / TypeScript | Redis 7 & Nodemailer AMQP Queue |
| **Onboarding Service** | `8004` | `8004` | Express / TypeScript | PostgreSQL 16 & Prisma ORM |
| **Realtime Service** | `8005` | `8005` | Node.js / Socket.io | Redis 7 Pub/Sub & Socket Adapter |
| **Internal API Gateway** | `8000` | `8000` (Internal) | Nginx Reverse Proxy | AppArmor Sandboxed |
| **Inner Ingress Proxy** | `8090` | `8090` | Nginx Reverse Proxy | Dynamic DNS (`127.0.0.11`) |

```mermaid
flowchart TD
    Client["Client / External Ingress"] --> Gateway["API Gateway (:8000) / Reverse Proxy (:8090)"]
    
    subgraph Services["Microservices Cluster"]
        Gateway --> Auth["Auth Service (:8001)"]
        Gateway --> Media["Media Service (:8002)"]
        Gateway --> Email["Email Service (:8003)"]
        Gateway --> Onb["Onboarding Service (:8004)"]
        Gateway --> RT["Realtime Gateway (:8005)"]
    end
    
    subgraph Data["Persistence & Event Bus"]
        Auth --> Mongo[("MongoDB 7")]
        Media --> Mongo
        Media --> Minio[("MinIO S3")]
        Onb --> Postgres[("PostgreSQL 16")]
        RT --> Redis[("Redis 7")]
        Auth -.->|AMQP Events| RabbitMQ[("RabbitMQ Bus")]
        RabbitMQ -.->|Consume| Email
    end
```

---

## 🔬 Automated Testing Baseline

```bash
# Run tests across all 7 workspace packages:
pnpm test

# Run isolated auth microservice tests (114 tests):
pnpm --filter @vibegrid/auth test

# Typecheck workspace:
pnpm --filter @vibegrid/auth typecheck
```
- **Automated Test Results:** **32/32 suites, 158/158 tests passing across all packages (100% PASS, 0 failures)**.
- **Combined Monorepo Baseline:** **71 test suites, 327 automated tests passing across the entire platform.**
