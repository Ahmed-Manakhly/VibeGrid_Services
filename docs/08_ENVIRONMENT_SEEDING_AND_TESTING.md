# VibeGrid Services — Seeding Architecture & Test Benchmarks

A practical guide to the microservices seeding engine, test execution, and pre-seeded reviewer personas.

---

## 1. Test Automation Benchmark

Testing is distributed across isolated domain test suites using Vitest, Supertest, and Mock AMQP brokers:

### 1.1 Test Suite Breakdown
- **Auth Microservice (`services/auth/tests/`)**: 14 test suites
  - RS256 token signature validation and algorithm pinning.
  - Argon2id password hash generation and verification.
  - Refresh token rotation and instant token-family burn upon replay.
  - Rate-limiter brute-force lockout triggers.
- **Media Microservice (`services/media/tests/`)**: 8 test suites
  - MinIO S3 presigned PUT URL generation and signature validation.
  - Binary MIME sniffing and file extension whitelist enforcement.
  - Quota validation (>5MB rejection for images).
- **Realtime Microservice (`services/realtime/tests/`)**: 6 test suites
  - Socket.io connection handshake authentication via RS256 JWT.
  - Redis 7 Pub/Sub channel event distribution across simulated cluster nodes.
  - Ephemeral user room joining and typing indicator broadcasts.
- **Worker Pools (`services/email/tests/`, `services/onboarding/tests/`)**: 4 test suites
  - RabbitMQ channel consumer assertions.
  - Dead-letter queue routing (`dlx.onboarding.retry`) on message processing errors.

### 1.2 Running the Test Suite
```bash
# Run all 32 suites across all microservices
npx pnpm -r test

# Run tests with coverage reporting
npx pnpm -r test -- --coverage
```

---

## 2. Port Management & Process Clearing

```bash
# Check running processes across microservices
lsof -i :3000,8000,8001,8002,8003,8004,8005

# Kill all microservice + BFF ports in one line
fuser -k 3000/tcp 8000/tcp 8001/tcp 8002/tcp 8003/tcp 8004/tcp 8005/tcp
```

---

## 3. Database Wiping & Fresh Start Protocol

To perform a clean reset across all datastores:

### Step 1: Wipe MongoDB (Auth Credentials + Media Assets)
```bash
cd ~/projects/VibeGrid_Services

# Remove users only (preserves admins)
node services/auth/scripts/clean_mongo.js

# Remove all users including admins
node services/auth/scripts/clean_mongo.js --include-admins

# Clean Media MongoDB assets
node services/media/scripts/clean_media_mongo.js

# Full Mongo Cleanup (Auth + Media DBs) shortcut:
npm run clean:mongo:all
```

### Step 2: Restart Auth Service (Re-seeds Bootstrap Admins)
```bash
# If running in Docker:
docker restart vibegrid_auth_dev

# If running locally via NPM:
cd ~/projects/VibeGrid_Services/services/auth && npm run dev
```

### Step 3: Wipe PostgreSQL & Flush Redis (BFF Entities)
```bash
cd ~/projects/VibeGrid
node seeding_scripts/raw_db_wipers/wipe_postgres_redis.js --confirm

# On Remote Production VPS:
bash seeding_scripts/raw_db_wipers/remote_wipe_raw_db.sh --confirm
```

---

## 4. Pre-Bootstrapped Reviewer Accounts (Password: `Password#2026!`)

| Role / Persona | Email Address | Handle | Profile Description |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@vibegrid.manakhly.tech` | `@admin` | Pre-verified platform administrator |
| **Developer / Super Admin** | `dev@vibegrid.manakhly.tech` | `@dev` | Full administrative root debugging |
| **Staff Infrastructure Lead** | `developer_01@vibegrid.manakhly.tech` | `@omar_farooq` | Distributed systems, Kubernetes, and event-driven architecture |
| **AI / ML Researcher** | `creator_02@vibegrid.manakhly.tech` | `@sarah_chen` | LLM fine-tuning, PyTorch, and multimodal agent pipelines |
| **Senior Full-Stack Engineer** | `tech_lead_03@vibegrid.manakhly.tech` | `@alex_rivers` | React Server Components, TypeScript, and high-scale BFFs |
