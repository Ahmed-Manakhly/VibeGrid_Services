# VibeGrid Services — Database Design & Schema Ledger

> **Database Engines**: MongoDB 7.0 (Microservices), PostgreSQL 16 (BFF Feeds), Redis 7 (Cache)  
> **Status**: Verified in Production Cluster

---

## 1. Storage Partitioning Strategy

| Engine | Cluster Service | Purpose & Justification | Persistence & Durability |
| :--- | :--- | :--- | :--- |
| **MongoDB 7.0** | `vibegrid_auth`, `vibegrid_media` | Dynamic documents, atomic token array operations, flexible asset schemas | WiredTiger engine with checkpointing & oplog |
| **PostgreSQL 16** | `VibeGrid BFF` | Strict relational graph (posts, comments, follows, likes, guilds) | WAL-backed relational tables with foreign key cascades |
| **MinIO S3** | `vibegrid_media` | Binary object storage for user avatars, banners, and media uploads | Distributed bit-rot protection with volume mounts |
| **Redis 7.0** | `vibegrid_realtime` | Sub-millisecond channel pub/sub, socket session mapping, ephemeral rate limits | In-memory with AOF (Append-Only File) persistence |

---

## 2. Microservice MongoDB Schemas (`vibegrid_auth` & `vibegrid_media`)

### 2.1 Collection: `users` (`vibegrid_auth`)
Stores core identity, credentials, and verification state:

```typescript
interface IUserDocument {
  _id: ObjectId;
  email: string;                  // Unique, indexed, normalized lowercase
  username: string;               // Unique, indexed, alphanumeric + underscores
  passwordHash: string;           // Argon2id cryptographic hash (m=65536, t=3, p=4)
  isEmailVerified: boolean;       // Defaults to false; true for pre-seeded test accounts
  verificationToken?: string;     // Cryptographic token for email activation link
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
  profile: {
    displayName: string;
    avatarUrl?: string;
    bio?: string;
    githubUsername?: string;
  };
  failedLoginAttempts: number;    // Counter for brute-force lockouts
  lockoutUntil?: Date;            // 15-minute temporary lockout threshold
  createdAt: Date;
  updatedAt: Date;
}
```

### 2.2 Collection: `refresh_tokens` (`vibegrid_auth`)
Implements refresh token rotation with family reuse anomaly detection:

```typescript
interface IRefreshTokenDocument {
  _id: ObjectId;
  userId: ObjectId;               // Indexed foreign key to users collection
  familyId: string;               // UUID v4 grouping tokens in the same rotation session
  tokenHash: string;              // SHA-256 hash of the presented refresh token
  isUsed: boolean;                // Flagged true upon rotation; reuse burns entire family
  expiresAt: Date;                // TTL Index (MongoDB automatically purges after 7 days)
  createdAt: Date;
}
```

### 2.3 Collection: `media_files` (`vibegrid_media`)
Tracks asset lifecycle from presigned grant to storage confirmation:

```typescript
interface IMediaFileDocument {
  _id: ObjectId;
  uploaderId: string;             // User ID of the uploader
  bucket: string;                 // Default: "vibegrid-media"
  key: string;                    // S3 object key: uploads/{userId}/{uuid}.{ext}
  mimeType: string;               // Validated MIME type (e.g., "image/webp")
  byteSize: number;               // Verified byte size
  status: "PENDING" | "READY" | "FAILED";
  etag?: string;                  // S3 object ETag returned upon confirmation
  createdAt: Date;
  updatedAt: Date;
}
```
