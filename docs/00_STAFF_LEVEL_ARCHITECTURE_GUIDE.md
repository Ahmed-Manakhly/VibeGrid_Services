# VibeGrid Services — System Architecture & Engineering Guide

Welcome to the technical architecture guide for **VibeGrid Services**—the distributed backend engine powering the real-time social platform for modern software engineers.

---

## 1. Architectural Philosophy

VibeGrid was designed from the ground up to handle high-frequency developer collaboration: live code sharing, syntax-highlighted discussions, community guilds, and real-time direct messaging. 

To deliver instant user feedback while preserving system resilience under load, the backend follows three core architectural tenets:

1. **Compute & Ingestion Isolation**: High-throughput binary file uploads (code snippets, screen recordings, media) must never contend for CPU cycles or memory buffers with low-latency REST endpoints.
2. **Asynchronous Event-Driven Decoupling**: Critical user interaction paths (such as registration and login) execute with sub-50ms latency. Peripheral tasks—such as sending welcome emails, syncing search indexes, and provisioning starter guild memberships—are processed asynchronously via message queues.
3. **Stateless Scalability with Asymmetric Cryptography**: Every microservice authenticates requests statelessly using RSA public-key cryptography, avoiding centralized authentication bottlenecks.

---

## 2. Distributed System Topology

The VibeGrid Services cluster coordinates five core services and four stateful data layers, orchestrated via Docker and fronted by a reverse proxy gateway.

```mermaid
flowchart TD
    subgraph Ingress
        Client["Web / Mobile Client"]
        Gateway["API Gateway (Nginx :8000)"]
    end

    subgraph Microservices Cluster
        Auth["Auth Service (:8001)\nRS256 JWT & Token Rotation"]
        Media["Media Service (:8002)\nPresigned S3 Uploads"]
        Realtime["Realtime Service (:8005)\nWebSockets & Ephemeral Presence"]
        Onboarding["Onboarding Worker (:8004)\nQueue Consumer"]
        Email["Email Worker (:8003)\nQueue Consumer"]
    end

    subgraph Data & Message Hubs
        Mongo[("MongoDB 7.0\nAuth State & Media Metadata")]
        RedisHub[("Redis 7.0\nSocket.io Pub/Sub Adapter")]
        RabbitMQ["RabbitMQ 3.12 (AMQP)\nExchange: domain.events"]
        MinIOStore[("MinIO Distributed S3\nBucket: vibegrid-media")]
    end

    Client -->|HTTPS / WSS| Gateway
    Gateway -->|/api/auth/*| Auth
    Gateway -->|/api/media/*| Media
    Gateway -->|/socket.io/*| Realtime

    Auth --> Mongo
    Auth -->|Publish user.registered| RabbitMQ

    Media --> Mongo
    Media --> MinIOStore

    Realtime <--> RedisHub

    RabbitMQ -->|Consume q.user.onboarding| Onboarding
    RabbitMQ -->|Consume q.email.notifications| Email
```

### 2.1 Service Port & Routing Map

| Service | Internal Port | Public Gateway Route | Backing Datastore / Bus | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **API Gateway** | `8000` | `/*` | Nginx 1.25 | SSL termination, reverse proxying, rate-limiting |
| **Auth Service** | `8001` | `/api/auth/*` | MongoDB, RabbitMQ Producer | User credentials, Argon2id hashing, RS256 token lifecycle |
| **Media Service** | `8002` | `/api/media/*` | MongoDB, MinIO S3 SDK | Binary MIME validation, presigned direct S3 upload URLs |
| **Realtime Service** | `8005` | `/socket.io/*` | Redis 7 Adapter | Persistent WebSocket rooms, typing indicators, live alerts |
| **Onboarding Worker** | `8004` | *Internal AMQP* | RabbitMQ Consumer, MongoDB | Auto-joining starter guilds, seeding initial feeds |
| **Email Worker** | `8003` | *Internal AMQP* | RabbitMQ Consumer, Nodemailer | Transactional email queues, retry handling |

---

## 3. Asymmetric Authentication & Token Rotation

Security in VibeGrid balances stateless performance with rapid session invalidation.

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Gateway as Gateway (:8000)
    participant Auth as Auth Service (:8001)
    participant DB as MongoDB (Tokens)

    Note over Client,DB: User Login & Session Establishment
    Client->>Gateway: POST /api/auth/login {email, password}
    Gateway->>Auth: Forward request (X-Request-ID attached)
    Auth->>DB: Query user by email
    Auth->>Auth: Verify Argon2id password hash
    Auth->>Auth: Sign RS256 Access Token (15m expiry)
    Auth->>Auth: Generate Cryptographic Refresh Token (7d expiry, familyId)
    Auth->>DB: Store RefreshToken record (isUsed = false)
    Auth-->>Client: 200 OK + Set-Cookie (accessToken, refreshToken, HttpOnly, Secure)

    Note over Client,DB: Silent Token Refresh (Every 15 minutes)
    Client->>Gateway: POST /api/auth/refresh
    Gateway->>Auth: Forward cookie
    Auth->>DB: Lookup RefreshToken by hash
    alt Valid & Unused Token
        Auth->>DB: Mark old token isUsed = true
        Auth->>Auth: Issue new Access Token + new Refresh Token (Same familyId)
        Auth->>DB: Insert new RefreshToken record
        Auth-->>Client: 200 OK + Rotated Cookies
    else Reuse Anomaly Detected! (Compromised or Cloned Session)
        Auth->>DB: Invalidate ALL tokens in this familyId!
        Auth-->>Client: 401 Unauthorized (Immediate session revocation)
    end
```

---

## 4. Clean Architecture Compliance & Evolution Roadmap

### 4.1 Auth Microservice Clean Architecture (`services/auth`)
`services/auth` implements full **Onion / Clean Architecture**:
- **Domain Layer (`domain/`):** Pure entities (`UserAuth`, `RefreshToken`, `RevokedToken`, `EmailToken`), immutable Value Objects (`EmailValidator`, `PasswordComplexityValidator`), Domain Events (`UserRegistered`, `EmailVerificationRequested`, `PasswordResetRequested`), and abstract Ports (`IUserAuthRepository`, `IRefreshTokenRepo`, `ITokenSigner`, `IPasswordHasher`, `IEventPublisher`).
- **Application Layer (`application/use-cases/`):** **18 single-purpose Use Cases** (`RegisterUser`, `Authenticate`, `RefreshToken`, `OAuthLogin`, `ValidateTokenGuard`, `RevokeToken`, `VerifyEmail`, `ResetPassword`, `AdminGetUsers`, etc.) wired via `bootstrap/container.ts`.
- **Infrastructure Layer (`infrastructure/`):** `MongoUserAuthRepo`, `Argon2Hasher`, `RS256TokenSigner`, and `RabbitMQPublisher`—backed by **114 unit & integration tests**.

### 4.2 Architectural Trade-Offs & Planned Evolution (Phases 41–48)

| Identifier | Subsystem | Current State | Target Evolution |
| :--- | :--- | :--- | :--- |
| **TD-BE-01** | `services/media` | Direct MinIO S3 SDK calls with size/MIME validation | Wrap S3 client calls with a Circuit Breaker and dead-letter cleanup worker |
| **TD-BE-02** | `services/realtime` | Socket room checks + Redis Pub/Sub adapter | Transition all ephemeral connection maps to Redis Hashes with TTL expirations |
| **Phase 41–48** | **Platform Roadmap** | 40 MVP & hardening phases completed in production | Expand into Staff Moderation Portal (Phase 41), Multi-Emoji Reactions (42), Group Chat Rooms (44), Arabic RTL i18n (47), and Elasticsearch Hybrid Feed (48) |
