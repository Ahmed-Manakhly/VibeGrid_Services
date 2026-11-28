# VibeGrid Services — High-Level Design (HLD) & Sequence Topologies

> **Specification**: Distributed Data Flow, Message Sequences, and Security Protocols  
> **Status**: Verified in Production Runtime

---

## 1. Asymmetric OAuth & Cryptographic Token Rotation Protocol

```mermaid
sequenceDiagram
    autonumber
    actor Client as Web Browser / Client
    participant Gateway as Nginx Edge Gateway (:8000)
    participant Auth as vibegrid_auth (:8001)
    participant Mongo as MongoDB (Tokens Collection)

    Note over Client,Mongo: Phase 1: Initial Login Handshake
    Client->>Gateway: POST /api/auth/login {email, password}
    Gateway->>Auth: Proxy request (X-Request-ID: req-01)
    Auth->>Mongo: Query user by email
    Mongo-->>Auth: User Document (Argon2id Hash)
    Auth->>Auth: Verify Argon2id password hash
    Auth->>Auth: Generate RSA 4096-bit Signed JWT (15m expiry)
    Auth->>Auth: Generate Cryptographic Refresh Token (UUID v4 + 7d expiry)
    Auth->>Mongo: Store RefreshToken {userId, familyId, tokenHash, isUsed: false}
    Auth-->>Gateway: 200 OK + Set-Cookie (accessToken, refreshToken, HttpOnly, Secure)
    Gateway-->>Client: 200 OK

    Note over Client,Mongo: Phase 2: Token Rotation (Normal Cycle)
    Client->>Gateway: POST /api/auth/refresh (Cookie: refreshToken)
    Gateway->>Auth: Forward refresh request
    Auth->>Mongo: Find RefreshToken by tokenHash
    alt Token Exists & isUsed == false
        Auth->>Mongo: Mark existing token isUsed = true
        Auth->>Auth: Generate new Access Token + new Refresh Token (Same familyId)
        Auth->>Mongo: Insert new RefreshToken record
        Auth-->>Client: 200 OK + Rotated Set-Cookie
    else Token Reuse Detected! (Compromised or Replayed)
        Note over Auth,Mongo: SECURITY ALERT: Token Replay Anomaly Detected
        Auth->>Mongo: Invalidate ALL tokens with matching familyId!
        Auth-->>Client: 401 Unauthorized (Immediate Session Termination)
    end
```

---

## 2. Direct-to-S3 Presigned Media Ingestion Protocol

```mermaid
sequenceDiagram
    autonumber
    actor Client as Web Browser
    participant Gateway as Nginx Gateway (:8000)
    participant Media as vibegrid_media (:8002)
    participant MinIO as MinIO S3 Object Store (:9000)
    participant Mongo as MongoDB (Media Metadata)

    Client->>Gateway: POST /api/media/presign-upload {filename, mimeType, byteSize}
    Gateway->>Media: Forward request with Bearer JWT
    Media->>Media: Validate JWT claims
    Media->>Media: Verify MIME whitelist (image/png, image/jpeg, video/mp4)
    Media->>Media: Enforce quota (<5MB for images, <50MB for video)
    Media->>Media: Generate unique object key (uploads/{userId}/{uuid}.{ext})
    Media->>MinIO: presignedPutObject("vibegrid-media", key, expiry=300s)
    MinIO-->>Media: Signed S3 PUT URL
    Media->>Mongo: Insert Media record (Status: PENDING)
    Media-->>Client: 200 OK {uploadUrl, fileKey, assetUrl}

    Note over Client,MinIO: Direct Binary Streaming (Zero Node.js Buffer Load)
    Client->>MinIO: PUT [uploadUrl] (Raw Binary Body, Content-Type: image/png)
    MinIO-->>Client: 200 OK (ETag header)

    Note over Client,Mongo: Confirmation & Asset Activation
    Client->>Gateway: POST /api/media/confirm-upload {fileKey}
    Gateway->>Media: Forward confirmation
    Media->>MinIO: statObject("vibegrid-media", fileKey)
    MinIO-->>Media: Object stats (verified byte size & existence)
    Media->>Mongo: Update Media record (Status: READY)
    Media-->>Client: 200 OK {status: "READY", assetUrl}
```

---

## 3. Real-Time Presence & Socket.io Channel Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Alice as Alice (Client A)
    actor Bob as Bob (Client B)
    participant Gateway as Nginx Gateway (:8000)
    participant Realtime as vibegrid_realtime (:8005)
    participant Redis as Redis 7 (Pub/Sub Adapter)

    Alice->>Gateway: GET /socket.io/?token=JWT (Upgrade: WebSocket)
    Gateway->>Realtime: Proxy WebSocket handshake
    Realtime->>Realtime: Verify RS256 JWT signature
    Realtime->>Realtime: Join user room: user:alice_id
    Realtime->>Redis: SADD active_users alice_id
    Realtime->>Redis: PUBLISH user_status {userId: "alice", status: "ONLINE"}
    Redis-->>Bob: Broadcast user_status event

    Note over Alice,Bob: Direct Messaging Flow
    Alice->>Realtime: emit("send_message", {recipientId: "bob_id", content: "Hey!"})
    Realtime->>Redis: PUBLISH direct_message {from: "alice", to: "bob", content: "Hey!"}
    Redis->>Realtime: Route to socket in room user:bob_id
    Realtime-->>Bob: emit("receive_message", {from: "alice", content: "Hey!"})
```
