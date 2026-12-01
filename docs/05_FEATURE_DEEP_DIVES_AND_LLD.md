# VibeGrid Services — API Specification & Component Contracts

This document provides complete endpoint contracts, request/response JSON payloads, and error codes for the VibeGrid microservices cluster.

---

## 1. Authentication Service (`/api/auth`)

### 1.1 User Registration
- **Endpoint**: `POST /api/auth/register`
- **Headers**: `Content-Type: application/json`

#### Request Payload
```json
{
  "email": "ahmed.tech@vibegrid.com",
  "username": "ahmed_tech",
  "password": "Password#2026!",
  "displayName": "Ahmed Tech"
}
```

#### Success Response (`201 Created`)
```json
{
  "status": "success",
  "message": "User registered successfully.",
  "data": {
    "user": {
      "id": "6741b2c4e12fa89012345678",
      "email": "ahmed.tech@vibegrid.com",
      "username": "ahmed_tech",
      "role": "USER",
      "isEmailVerified": false
    }
  }
}
```

#### Error Responses
- `400 Bad Request` (Validation Error):
  ```json
  {
    "status": "fail",
    "code": "VALIDATION_ERROR",
    "message": "Password must be at least 8 characters long and contain at least one symbol."
  }
  ```
- `409 Conflict` (Duplicate Account):
  ```json
  {
    "status": "fail",
    "code": "USER_ALREADY_EXISTS",
    "message": "An account with this email address already exists."
  }
  ```

---

### 1.2 User Login
- **Endpoint**: `POST /api/auth/login`
- **Headers**: `Content-Type: application/json`

#### Request Payload
```json
{
  "email": "admin@vibegrid.manakhly.tech",
  "password": "V1b3Gr1d_Adm!n2026"
}
```

#### Success Response (`200 OK`)
Sets `accessToken` (15m expiry) and `refreshToken` (7d expiry) as `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
```json
{
  "status": "success",
  "data": {
    "accessToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY3NDFhMTAwZj...z8",
    "user": {
      "id": "6741a100f99bc12345678901",
      "email": "admin@vibegrid.manakhly.tech",
      "username": "vibegrid_admin",
      "displayName": "VibeGrid Admin",
      "role": "ADMIN"
    }
  }
}
```

---

## 2. Media Service (`/api/media`)

### 2.1 Request Presigned S3 Upload URL
- **Endpoint**: `POST /api/media/presign-upload`
- **Headers**: `Authorization: Bearer <jwt>`, `Content-Type: application/json`

#### Request Payload
```json
{
  "filename": "code_snippet_demo.png",
  "mimeType": "image/png",
  "byteSize": 1048576
}
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "uploadUrl": "https://www.vibegrid.manakhly.tech/vibegrid-media/uploads/user_123/snippet_demo.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=...",
    "fileKey": "uploads/user_123/snippet_demo.png",
    "assetUrl": "https://www.vibegrid.manakhly.tech/media/uploads/user_123/snippet_demo.png",
    "expiresInSeconds": 300
  }
}
```

#### Error Responses
- `400 Bad Request` (Unsupported MIME Type):
  ```json
  {
    "status": "fail",
    "code": "UNSUPPORTED_MIME_TYPE",
    "message": "Allowed formats: image/jpeg, image/png, image/webp, image/gif, video/mp4."
  }
  ```
- `413 Payload Too Large`:
  ```json
  {
    "status": "fail",
    "code": "QUOTA_EXCEEDED",
    "message": "File size exceeds the 5MB image quota limit."
  }
  ```

---

## 3. Realtime WebSocket Events (`/socket.io`)

### 3.1 Connection Handshake
Clients connect over secure WebSockets passing their JWT token:
```text
wss://www.vibegrid.manakhly.tech/socket.io/?token=<jwt>&EIO=4&transport=websocket
```

### 3.2 Event Contracts

| Event | Direction | Payload Contract | Description |
| :--- | :--- | :--- | :--- |
| `send_message` | Client &rarr; Server | `{"recipientId": "user_456", "content": "Check out this PR", "clientMsgId": "msg_01"}` | Dispatches a 1:1 message |
| `receive_message` | Server &rarr; Client | `{"messageId": "msg_99", "senderId": "user_123", "content": "Check out this PR", "timestamp": "2026-11-28T18:40:00Z"}` | Delivers message to active recipient socket |
| `typing_start` | Client &rarr; Server | `{"recipientId": "user_456"}` | Broadcasts typing indicator to peer |
| `typing_stop` | Client &rarr; Server | `{"recipientId": "user_456"}` | Clears typing indicator |

---

## 4. Low-Level Design (LLD): Tactical DDD & GoF Patterns

Across `services/auth/src/` and the Next.js BFF domain modules, VibeGrid implements strict Object-Oriented Clean Architecture:

### 4.1 Domain Entities & Immutable Value Objects
- **Value Objects (`domain/value-objects/`):** `EmailValidator.vo.ts` and `PasswordComplexityValidator.vo.ts` encapsulate invariant validation at construction time, rejecting malformed domains or weak passwords before reaching persistence.
- **Aggregate Entities (`domain/entities/`):** `UserAuth.entity.ts`, `RefreshToken.entity.ts`, `RevokedToken.entity.ts`, and `EmailToken.entity.ts` enforce state transitions (`familyId` reuse detection, token revocation) through domain methods rather than exposed public fields.

### 4.2 Ports, Adapters & Dependency Injection (`bootstrap/container.ts`)
| Design Pattern | Concrete Implementation in Cluster | Engineering Benefit |
|---|---|---|
| **Repository & Port/Adapter** | `IUserAuthRepository` $\leftarrow$ `MongoUserAuthRepo`; `ITokenSigner` $\leftarrow$ `RS256TokenSigner`; `IPasswordHasher` $\leftarrow$ `Argon2Hasher` | Enables swapping MongoDB, JWT algorithms, or hashers without modifying any of the 18 Use Cases; allows 100% in-memory unit testing |
| **Factory & Composition Root** | `bootstrap/container.ts` & `bootstrap/createApp.ts` | Centralizes dependency wiring and bootstrap admin provisioning (`ensureBootstrapUsers.ts`) at startup |
| **Publisher / Observer (EDA)** | `IEventPublisher` $\leftarrow$ `RabbitMQPublisher` emitting `UserRegistered`, `EmailVerificationRequested`, `PasswordResetRequested` | Decouples synchronous HTTP auth latency (`44ms`) from asynchronous email/onboarding consumers |
| **Strategy / Sliding Window** | Redis Sorted Set Lua rate limiter & `Argon2id` parameter isolation | Enforces distributed brute-force protection without race conditions across service replicas |
