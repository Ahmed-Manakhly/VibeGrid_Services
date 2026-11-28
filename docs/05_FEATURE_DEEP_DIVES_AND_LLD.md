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
  "email": "alex_rivers@vibegrid.manakhly.tech",
  "username": "alex_rivers",
  "password": "Password#2026!",
  "displayName": "Alex Rivers"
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
      "email": "alex_rivers@vibegrid.manakhly.tech",
      "username": "alex_rivers",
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
  "email": "developer_01@vibegrid.manakhly.tech",
  "password": "Password#2026!"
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
      "email": "developer_01@vibegrid.manakhly.tech",
      "username": "omar_farooq",
      "displayName": "Omar Farooq",
      "role": "SUPER_ADMIN"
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
