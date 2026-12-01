# 🤖 VibeGrid Services — Deterministic Seeding Bot Engine & Automated Simulation

> **Standards:** Autonomous HTTP Seeding Bots, Millensys Consumable Queue Pattern, Real-User Persona Behavioral Simulation  
> **Source Component:** `VibeGrid/seeding_scripts/` (Shared across Local Dev & Production VPS)

---

## 📖 Table of Contents
1. [The Autonomous Seeding Philosophy](#1-the-autonomous-seeding-philosophy)
2. [The Millensys Consumable Queue Pattern](#2-the-millensys-consumable-queue-pattern)
3. [The 8-Flow Sequential Simulation Pipeline](#3-the-8-flow-sequential-simulation-pipeline)
4. [Arabized Personas & Rich Media Fixtures](#4-arabized-personas--rich-media-fixtures)
5. [Two-Tier Cleaners: Targeted Bot Resets vs Nuclear Wipers](#5-two-tier-cleaners-targeted-bot-resets-vs-nuclear-wipers)
6. [Local vs Production Environment Parity](#6-local-vs-production-environment-parity)

---

## 1. The Autonomous Seeding Philosophy

A social network platform cannot be evaluated or demonstrated with an empty database or static SQL fixtures that bypass application business rules.

VibeGrid implements **Autonomous HTTP Seeding Bots**:
- Bots act as **real web clients**, making genuine HTTP REST requests through the Next.js BFF (`/api/*`).
- Every seeded post, comment, like, dilemma poll, and follow passes through identical authentication, Zod DTO validation, Prisma constraints, and cache revalidation pipelines as real human users.
- **Result:** The database contains mathematically verified, realistic developer activity with zero artificial SQL shortcuts.

---

## 2. The Millensys Consumable Queue Pattern

The seeding engine operates on a deterministic queue model across two synchronized JSON files:
- **`data_input.json` (The Consumable Queue):** Contains the pending actions to be executed by bots. As bots successfully execute each flow, they pop items from `data_input.json`.
- **`data_reference.json` (The Permanent Source of Truth):** Preserves the master template of all personas, posts, and engagement items. When a bot reset is triggered, `data_reference.json` refills `data_input.json` instantly.

```mermaid
flowchart LR
    Ref["data_reference.json\n(Master Blueprint)"] -->|Refill on Reset| Input["data_input.json\n(Active Queue)"]
    Input -->|Consume via HTTP| Bots["Autonomous Seeding Bots (00..07)"]
    Bots -->|POST /api/*| BFF["Next.js BFF Gateway"]
    BFF --> DB[("Postgres / Mongo / Redis / MinIO")]
```

---

## 3. The 8-Flow Sequential Simulation Pipeline

The seeding engine executes 8 deterministic flows in strict dependency order:

```mermaid
flowchart TD
    F00["Flow 00: Taxonomy & Vibes\n(15 Categories, 12 Tech Vibes)"] --> F01["Flow 01: Auth & Personas\n(8 Devs, MinIO Avatars, Topic Interests)"]
    F01 --> F06["Flow 06: Developer Communities\n(5 Guilds: Next.js, DevOps, AI/ML, Security, Mobile)"]
    F06 --> F02["Flow 02: Rich Posts & Tech Dilemmas\n(34 Rich Posts, Code Snippets, Polls, Q&A)"]
    F02 --> F03["Flow 03: Dense Social Graph\n(Bidirectional Developer Follows)"]
    F03 --> F04["Flow 04: Engagement Matrix\n(40 Likes, 7 Threaded Comments, 13 Poll Votes)"]
    F04 --> F05["Flow 05: Bookmarks & Realtime Notifications\n(14 Saved Items, Verified Notifications)"]
    F05 --> F07["Flow 07: 1-on-1 Direct Messaging\n(Private Chat Threads & WebSockets)"]
```

### Flow Specifications:
1. **Flow 00 (Taxonomy):** Logs in as pre-bootstrapped Admin over HTTP, publishes 15 development categories (`Frontend`, `Backend`, `DevOps`, `AI/ML`, `Security`) and 12 technical vibes (`Clean Code`, `Architecture`, `Debugging`).
2. **Flow 01 (Auth & Personas):** Registers 8 developer personas with localized Arabic names, uploads genuine image fixtures to MinIO for user avatars, and maps initial topic interests.
3. **Flow 06 (Communities):** Admin establishes 5 developer communities, and all 8 personas automatically enroll as active guild members.
4. **Flow 02 (Rich Posts):** Personas publish 34 diverse technical posts across 4 canonical formats:
   - High-resolution tech image showcases
   - Tech dilemma polls (e.g. *PostgreSQL vs MongoDB for Auth?*, *GraphQL vs REST in 2026?*)
   - Technical Q&A posts with marked accepted solutions
   - Formatted code snippets with syntax highlighting
5. **Flow 03 (Social Graph):** Simulates organic developer networking by executing targeted follow requests across personas.
6. **Flow 04 (Engagement Matrix):** Casts dilemma poll votes, likes posts, marks accepted answers, and engages in multi-level threaded discussions.
7. **Flow 05 (Bookmarks):** Personas save reference code snippets and technical articles into their private bookmark vaults.
8. **Flow 07 (Direct Messaging):** Initiates real-time private conversation threads between personas, verifying WebSocket message delivery and unread counter badges.

---

## 4. Seeded Personas & Rich Media Fixtures

All 8 developer personas feature realistic profiles and high-resolution fixtures stored in `seeding_scripts/fixtures/` (Password: `Password#2026!`):
- **Omar Farooq** (`developer_01@vibegrid.manakhly.tech` / `@omar_farooq`) &mdash; Staff Infrastructure & DevOps Lead
- **Sarah Chen** (`creator_02@vibegrid.manakhly.tech` / `@sarah_chen`) &mdash; Distributed Systems & AI Researcher
- **Youssef El-Sayed** (`tester_03@vibegrid.manakhly.tech` / `@youssef_dev`) &mdash; Systems Programmer & Rustacean
- **Elena Rostova** (`architect_04@vibegrid.manakhly.tech` / `@elena_code`) &mdash; Principal Frontend Architect
- **Noah Mansour** (`lead_05@vibegrid.manakhly.tech` / `@noah_mansour`) &mdash; Engineering Lead
- **Maya Lin** (`engineer_06@vibegrid.manakhly.tech` / `@maya_systems`) &mdash; Distributed Systems Engineer
- **Zaid Al-Harbi** (`engineer_07@vibegrid.manakhly.tech` / `@zaid_backend`) &mdash; Backend & API Engineer
- **Tariq Hassan** (`security_08@vibegrid.manakhly.tech` / `@tariq_security`) &mdash; Application Security Specialist

---

## 5. Two-Tier Cleaners: Targeted Bot Resets vs Nuclear Wipers

We enforce a strict separation between targeted bot resets and bare-metal database wiping:

| Cleaning Scope | Local Script | Production VPS Script | Behavior | Safe for Real Users? |
|---|---|---|---|:---:|
| **Tier 1: Targeted Bot Reset** | `node seeding_scripts/reset_all.js` | `bash seeding_scripts/remote_reset_all.sh --confirm` | Deletes only bot records (`@vibegrid.manakhly.tech`), flushes Redis, and refills `data_input.json`. | 🟢 **YES (Preserves human accounts)** |
| **Tier 2: Nuclear Raw Wiper** | `node seeding_scripts/raw_db_wipers/wipe_postgres_redis.js --confirm` (+ `npm run clean:mongo:all`) | `bash seeding_scripts/raw_db_wipers/remote_wipe_raw_db.sh --confirm` | Wipes 100% of Auth Mongo, restarts `vibegrid_auth` (re-seeds admins), wipes Media Mongo, PostgreSQL, and Redis. | 🔴 **NO (Bare-metal clean)** |

---

## 6. Local vs Production Environment Parity (Clean & Re-Seed)

The seeding engine requires zero code changes to run against production:
```bash
cd ~/projects/VibeGrid

# 1. Targeted Bot Reset on Production VPS (preserves real human users):
bash seeding_scripts/remote_reset_all.sh --confirm

# OR Nuclear Bare-Metal Wipe on Production VPS (wipes ALL data + re-bootstraps admins):
bash seeding_scripts/raw_db_wipers/remote_wipe_raw_db.sh --confirm
cp seeding_scripts/data_reference.json seeding_scripts/data_input.json
rm -f seeding_scripts/session_state.json seeding_scripts/*_flow/session_state.json

# 2. Re-Seed All 8 Flows Against Live Production VPS:
node seeding_scripts/run_all.js prod all
```
The runner dynamically resolves `PROD_API_URL` from `seeding_scripts/.env` via `seeding_scripts/shared/config.js`, executing standard HTTP REST requests identically across `http://localhost:3000/api` and `https://www.vibegrid.manakhly.tech/api`.
