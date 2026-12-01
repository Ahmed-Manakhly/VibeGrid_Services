# 🗄️ VibeGrid Services — Database Design & Polyglot Persistence Ledger

> **Standards:** Polyglot Persistence (PostgreSQL 16 + MongoDB 7 + Redis 7 + MinIO S3), Strategic Data Partitioning, Deterministic Seeding Foreign-Key Cascades  
> **Source Repositories:** `VibeGrid` & `VibeGrid_Services`

---

## 📖 Table of Contents
1. [The Polyglot Persistence Philosophy](#1-the-polyglot-persistence-philosophy)
2. [Data Store Responsibilities & Isolation](#2-data-store-responsibilities--isolation)
3. [MongoDB 7 Schemas (`vibegrid_auth` & `vibegrid_media`)](#3-mongodb-7-schemas-vibegrid_auth--vibegrid_media)
4. [PostgreSQL 16 Relational Schema (`vibegrid_onboarding` & BFF Core)](#4-postgresql-16-relational-schema-vibegrid_onboarding--bff-core)
5. [Redis 7 Data Structures & TTL Matrix](#5-redis-7-data-structures--ttl-matrix)
6. [Deterministic Database Reset Order (Zero Foreign Key Deadlocks)](#6-deterministic-database-reset-order-zero-foreign-key-deadlocks)

---

## 1. The Polyglot Persistence Philosophy

VibeGrid rejects single-database monolithic storage in favor of **Polyglot Persistence**. Each data store is selected specifically for the mathematical and performance profile of its domain:

| Storage Engine | Technology | Data Modeling Pattern | Architectural Justification |
|---|---|---|---|
| **Transactional Relational Core** | **PostgreSQL 16** | Strict Relational Schema (ACID, Foreign Keys, Indexes) | Social graph, posts, dilemma polls, comments, likes, and relational outbox events requiring strict transaction integrity. |
| **Authentication & Credentials** | **MongoDB 7** | Document Store (JSON Schema validation) | Identity provider records, flexible OAuth metadata, and refresh token document rotation. |
| **Media Metadata Store** | **MongoDB 7** | Document Store | Unstructured S3 object metadata, EXIF tags, MIME types, and upload lifecycle states (`PENDING`, `VERIFIED`). |
| **Distributed Cache & Locking** | **Redis 7** | Key-Value, Sorted Sets, Hashes | Ephemeral timelines, single-flight stampede caches, Lua distributed mutex locks, and sliding window rate limiters. |
| **Blob & Asset Storage** | **MinIO S3** | Object Storage (Buckets, ACLs) | High-resolution user avatars, post image attachments, and media binary streams. |

---

## 2. Data Store Responsibilities & Isolation

```mermaid
flowchart TD
    subgraph Polyglot persistence
        Postgres[("PostgreSQL 16\n(BFF & Onboarding)")]
        MongoAuth[("MongoDB 7 (Auth DB)\n(vibegrid_auth)")]
        MongoMedia[("MongoDB 7 (Media DB)\n(vibegrid_media)")]
        RedisStore[("Redis 7\n(Sessions & Caches)")]
        MinIOStore[("MinIO S3\n(Media Asset Buckets)")]
    end

    BFF["Next.js BFF Core"] --> Postgres
    BFF --> RedisStore
    AuthService["Auth Microservice (:8001)"] --> MongoAuth
    MediaService["Media Microservice (:8002)"] --> MongoMedia
    MediaService --> MinIOStore
    OnbService["Onboarding Service (:8004)"] --> Postgres
```

---

## 3. MongoDB 7 Schemas (`vibegrid_auth` & `vibegrid_media`)

### 3.1 Collection: `users` (`vibegrid_auth`)
```json
{
  "_id": "ObjectId('6741b2c4e8b1a2001c9a1001')",
  "email": "ahmed.tech@vibegrid.com",
  "passwordHash": "$argon2id$v=19$m=65536,t=3,p=4$...",
  "role": "DEVELOPER",
  "isEmailVerified": true,
  "oauth": {
    "googleId": "104928192837192",
    "githubId": "3829102"
  },
  "verificationToken": null,
  "createdAt": "2026-11-20T10:00:00.000Z",
  "updatedAt": "2026-11-20T10:00:00.000Z"
}
```
- **Indexes:** `email` (Unique), `oauth.googleId` (Sparse), `oauth.githubId` (Sparse).

### 3.2 Collection: `refresh_tokens` (`vibegrid_auth`)
```json
{
  "_id": "ObjectId('6741b2c4e8b1a2001c9a1002')",
  "userId": "ObjectId('6741b2c4e8b1a2001c9a1001')",
  "tokenHash": "sha256(random_bytes)",
  "family": "fam-492a-b01c",
  "isRevoked": false,
  "expiresAt": "2026-11-27T10:00:00.000Z"
}
```
- **Indexes:** `tokenHash` (Unique), `userId`, `expiresAt` (TTL index for automatic MongoDB expiration).

---

## 4. PostgreSQL 16 Relational Schema (`vibegrid_onboarding` & BFF Core)

PostgreSQL manages the application data graph via **Prisma ORM**:

### Core Relational Entities:
1. **`User` & `UserProfile`:** Maps global user ID across MongoDB and Postgres; stores bio, Arabic localized name, MinIO avatar URL, tech stacks, and GitHub/LinkedIn handles.
2. **`Post` & `PostTag`:** Rich post entities supporting 4 post types (`VIBE`, `QUESTION`, `SHOWCASE`, `ARTICLE`), code snippets, syntax language tag, and guild association.
3. **`Poll`, `PollOption` & `PollVote`:** Tech dilemma poll system with expiration timestamps and atomic single-vote constraints (`@@unique([pollId, userId])`).
4. **`Follow`:** Bidirectional social graph relationship (`@@unique([followerId, followingId])`).
5. **`DirectMessage` & `Conversation`:** 1-on-1 private messaging with read receipts and cleared message markers.
6. **`TransactionalOutbox`:** Atomic outbox pattern table ensuring reliable event publishing to RabbitMQ without distributed transaction hazards.

---

## 5. Redis 7 Data Structures & TTL Matrix

| Key Pattern | Data Structure | Purpose | TTL | Invalidation Trigger |
|---|---|---|:---:|---|
| `feed:home:public` | JSON String | Public homepage feed | 120s (±10% Jitter) | New post published / deleted |
| `cache:taxonomy:categories`| JSON String | Categories & Vibes list | 3600s | Admin taxonomy update |
| `lock:poll:vote:{pollId}` | String (Mutex) | Atomic vote tally lock | 5000ms | Atomic Lua release |
| `ratelimit:auth:{ip}` | Sorted Set (`ZSET`)| Sliding window rate limiter | 60s | Natural window expiration |
| `socket:user:{userId}` | Set | Active socket IDs for user | In-memory | Socket disconnect event |

---

## 6. Deterministic Database Reset Order (Zero Foreign Key Deadlocks)

During automated test resets and developer environment cleaning (`wipe_postgres_redis.js`), databases must be wiped in **strict reverse foreign-key dependency order**:

```
1. DirectMessage & Conversation (Child leaves)
   ↓
2. PollVote & PollOption (Poll children)
   ↓
3. Like, Bookmark, Comment, ReGrid (Engagement leaves)
   ↓
4. Post & PostTag (Content core)
   ↓
5. CommunityMember & Community (Guild tables)
   ↓
6. UserInterests, Category & Vibe (Taxonomy)
   ↓
7. UserProfile & User (Parent identities)
   ↓
8. MongoDB (Auth users & Media metadata) & Redis flushdb
```
*Result:* 100% clean wiping with zero foreign-key constraint violations or orphaned records.
