# 🏛️ VibeGrid Services — High-Level Design (HLD) & Event-Driven Architecture (EDA)

> **Standards:** Strategic & Tactical DDD, Event-Driven Architecture (EDA), Asymmetric Token Cryptography, Direct-to-S3 Presigned Media, Socket.io Realtime Mesh  
> **Target Topology:** Multi-Service Cluster (Fastify, Express, Socket.io, TypeScript)

---

## 📖 Table of Contents
1. [Strategic Domain-Driven Design (DDD) Bounded Contexts](#1-strategic-domain-driven-design-ddd-bounded-contexts)
2. [Event-Driven Architecture (EDA) via RabbitMQ Event Bus](#2-event-driven-architecture-eda-via-rabbitmq-event-bus)
3. [Asymmetric OAuth, HttpOnly Cookies & Cryptographic Token Rotation](#3-asymmetric-oauth-httponly-cookies--cryptographic-token-rotation)
4. [Direct-to-S3 Presigned Media Ingestion with MinIO](#4-direct-to-s3-presigned-media-ingestion-with-minio)
5. [Realtime Socket.io Mesh & Redis Pub/Sub Adapter](#5-realtime-socketio-mesh--redis-pubsub-adapter)
6. [Capacity Calculations & Scalability Math](#6-capacity-calculations--scalability-math)

---

## 1. Strategic Domain-Driven Design (DDD) Bounded Contexts

VibeGrid is structured into five isolated microservice bounded contexts and a Next.js 14 BFF, each maintaining complete domain encapsulation and dedicated persistence:

```mermaid
flowchart TD
    subgraph Edge["Ingress Boundary"]
        Client["Browser Client / Mobile App"] --> EdgeNginx["Host Edge Nginx (:443)"]
        EdgeNginx --> Gateway["vibegrid_api_gateway (:8000)"]
    end

    subgraph BoundedContexts["Microservices Cluster"]
        Gateway --> Auth["Authentication & Identity Bounded Context (:8001)\n(Fastify + MongoDB + Argon2id)"]
        Gateway --> Media["Media Ingestion Bounded Context (:8002)\n(Express + MongoDB + MinIO S3)"]
        Gateway --> Realtime["Realtime Presence & Chat Context (:8005)\n(Socket.io + Redis Adapter)"]
        Gateway --> Onboarding["Developer Onboarding Context (:8004)\n(Express + PostgreSQL + Prisma)"]
    end

    subgraph AsyncBus["Event-Driven Message Fabric"]
        Auth -.->|user.registered| RabbitMQ["RabbitMQ Event Bus (Topic Exchange)"]
        RabbitMQ -.->|Queue: email.welcome| Email["Transactional Email Context (:8003)\n(Fastify + Nodemailer)"]
    end
```

### Bounded Context Boundaries:
1. **Identity & Access Management (`vibegrid_auth`):** Owns user registration, email verification, password resets, OAuth provider handshakes (Google, GitHub), credential hashing, and RS256 token issuance.
2. **Media & Content Asset Pipeline (`vibegrid_media`):** Owns image attachments, avatar processing, MIME type sanitization, presigned upload URLs, and MinIO S3 metadata.
3. **Realtime Mesh & Ephemeral State (`vibegrid_realtime`):** Owns online presence, typing relays, unread badge counters, and WebSocket room multiplexing backed by Redis.
4. **Developer Onboarding (`vibegrid_onboarding`):** Owns developer profile initialization, initial persona setup, and developer interest mapping.
5. **Transactional Email & Notifications (`vibegrid_email`):** Asynchronously consumes lifecycle events from RabbitMQ to dispatch verification emails, password reset OTPs, and security alerts.

---

## 2. Event-Driven Architecture (EDA) via RabbitMQ Event Bus

To prevent synchronous HTTP blocking and cascading microservice failures, critical lifecycle workflows are entirely asynchronous and decoupled via **RabbitMQ (AMQP 0-9-1)**.

### The Topic Exchange Topology:
- **Exchange Name:** `vibegrid.events` (Topic Exchange, Durable)
- **Dead Letter Queue (DLQ):** Failed messages automatically route to `vibegrid.dlx` with exponential backoff and max 3 retry attempts.

```mermaid
sequenceDiagram
    autonumber
    actor User as Developer Client
    participant Auth as vibegrid_auth (:8001)
    participant Bus as RabbitMQ (vibegrid.events)
    participant Email as vibegrid_email (:8003)
    participant SMTP as SMTP / Nodemailer

    User->>Auth: POST /api/auth/register (Email, Password, Name)
    Auth->>Auth: Hash with Argon2id & Insert into MongoDB
    Auth->>Auth: Generate 6-digit OTP Token
    Auth-->>Bus: Publish `user.registered` (email, otpToken, name)
    Auth-->>User: 201 Created (Set-Cookie: access_token, refresh_token)
    
    Note over Bus,Email: Asynchronous Non-Blocking Handoff
    Bus->>Email: Consume `user.registered` from queue `email.registration`
    Email->>SMTP: Dispatch Emerald/Gold Brand Email Template with OTP
    SMTP-->>User: Delivers Verification Email
```

---

## 3. Asymmetric OAuth, HttpOnly Cookies & Cryptographic Token Rotation

Authentication enforces strict cryptographic boundaries and seamless single-sign-on (SSO) across Google and GitHub.

### 3.1 Dual-Token Lifecycle & HttpOnly Cookies
- **`access_token`:** Short-lived (15 minutes), RS256-signed JWT containing `sub` (userId), `email`, and `role`. Stored in an `HttpOnly`, `SameSite: Lax`, `Secure`, `Path: /` cookie.
- **`refresh_token`:** Long-lived (7 days), cryptographically random string stored hashed in MongoDB. Rotated on every single refresh call; if a used token is presented again, **all user sessions are immediately revoked (Automatic Replay Attack Detection)**.

### 3.2 OAuth Handshake Flow (Google & GitHub)
```mermaid
sequenceDiagram
    autonumber
    actor User as Developer Browser
    participant BFF as Next.js BFF (:3000)
    participant Auth as Auth Microservice (:8001)
    participant Provider as Google / GitHub OAuth

    User->>BFF: Click "Sign in with Google / GitHub"
    BFF->>Provider: Redirect with client_id, scope, and CSRF state
    User->>Provider: Authorizes permissions
    Provider-->>BFF: Redirect /api/auth/callback/[provider]?code=xxx
    BFF->>Auth: POST /api/auth/oauth/callback (code, provider)
    Auth->>Provider: Exchange authorization code for UserProfile & Verified Email
    Auth->>Auth: Find or Create User in MongoDB
    Auth->>Auth: Issue RS256 JWT & Refresh Token
    Auth-->>BFF: Sets HttpOnly Set-Cookie headers
    BFF-->>User: 302 Redirect to `/` (Home Feed)
```

---

## 4. Direct-to-S3 Presigned Media Ingestion with MinIO

To guarantee high-speed file transfers and eliminate Node.js event-loop buffering, media files never transit through backend application servers:

```mermaid
sequenceDiagram
    autonumber
    actor User as Client Browser
    participant BFF as Next.js BFF (:3000)
    participant Media as Media Service (:8002)
    participant MinIO as MinIO Object Storage (:9000)

    User->>BFF: Select Image (Avatar / Post Attachment)
    BFF->>Media: POST /api/media/upload-intent (filename, fileSizeBytes, mimeType)
    Media->>Media: Validate MIME type (strips executable scripts) & Size <= 10MB
    Media->>MinIO: Generate Presigned S3 PUT URL (TTL: 300s)
    Media-->>BFF: Returns { uploadUrl, fileId, key }
    BFF-->>User: Returns Presigned URL
    
    User->>MinIO: Direct HTTP PUT binary stream to uploadUrl
    MinIO-->>User: 200 OK (ETag returned)
    
    User->>BFF: POST /api/media/confirm-upload (fileId)
    BFF->>Media: POST /api/media/confirm-upload
    Media->>MinIO: HeadObject to verify file existence & exact byte size
    Media->>Media: Mark status: "VERIFIED" in MongoDB
    Media-->>User: Public URL: `https://www.vibegrid.manakhly.tech/api/media/[key]`
```

---

## 5. Realtime Socket.io Mesh & Redis Pub/Sub Adapter

Real-time instant messaging and presence tracking are powered by `vibegrid_realtime`:
- **Redis Adapter (`@socket.io/redis-adapter`):** Enables horizontal scaling across multiple Socket.io nodes. A message sent on Instance A is published to Redis Pub/Sub and broadcast to the recipient connected on Instance B.
- **Heartbeat & Disconnect Grace Period:** 10-second ping/pong cycle with a 30-second disconnect buffer to prevent flaky offline toggles during page navigations.
- **Conversation Channel Confinement:** Users can only join socket rooms corresponding to conversations they belong to, verified via database membership queries.

---

## 6. Capacity Calculations & Scalability Math

### Bandwidth & Ingress Sizing:
- **Active Concurrency Target:** 10,000 Concurrent Active Users (DAU $\approx$ 100,000).
- **Read-to-Write Ratio:** 100:1 (Feed browsing dominates over post creation).
- **Network Throughput:** Direct-to-S3 presigned uploads offload 98% of payload bandwidth from application servers directly to MinIO/Edge reverse proxy, enabling the 2-Core / 8GB VPS to comfortably sustain 1,500+ requests/second.
