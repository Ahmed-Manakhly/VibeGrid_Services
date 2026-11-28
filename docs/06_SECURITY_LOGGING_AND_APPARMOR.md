# VibeGrid Services — Security, Logging & System Hardening

> **Standards**: OWASP ASVS Level 2, AppArmor Sandboxing, Pino Observability  
> **Status**: Verified in Production Cluster

---

## 1. Security Architecture & Threat Defense

### 1.1 Ingress Rate Limiting Architecture
To prevent credential stuffing, token brute-forcing, and resource exhaustion, rate limiting is implemented across two distinct network layers:

1. **Edge Nginx Ingress Layer (`gateway.conf`)**:
   ```nginx
   # Restrict authentication endpoints to 10 requests/minute per IP with burst allowance of 5
   limit_req_zone $binary_remote_addr zone=auth_limit:10m rate=10r/m;
   limit_conn_zone $binary_remote_addr zone=addr_limit:10m;

   location /api/auth/login {
       limit_req zone=auth_limit burst=5 nodelay;
       limit_conn addr_limit 10;
       proxy_pass http://auth_backend;
   }
   ```

2. **Application Service Layer (`services/auth/src/middleware/rateLimiter.ts`)**:
   - Secondary token-bucket limiter backed by Redis 7.
   - Tracks failed password attempts per account ID. When 10 failed attempts occur within 15 minutes, the account is temporarily locked, mitigating distributed botnet attacks that rotate client IP addresses.

### 1.2 Cryptographic Token Safeguards
- **Algorithm Confinement**: The JWT validation parser strictly specifies `algorithms: ['RS256']`. This prevents classic cryptographic downgrade attacks (e.g. `alg: "none"` or HS256 key-confusion exploits using public keys).
- **Argon2id Password Hashing**: Passwords are saved using Argon2id (`m=65536, t=3, p=4`), offering robust resistance against GPU/ASIC-assisted brute-force dictionary attacks.

---

## 2. Structured Logging & PII Redaction

VibeGrid Services enforces high-speed, structured JSON observability using **Pino**:

### 2.1 PII Masking Rules
To prevent sensitive user information from leaking into log aggregators or disk files, the logger enforces automatic field masking:
```typescript
import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'password',
      'token',
      'refreshToken',
      'email'
    ],
    censor: '[REDACTED_PII]'
  }
});
```

### 2.2 Trace Correlation with `X-Request-ID`
Every incoming HTTP request and WebSocket handshake is assigned a unique `X-Request-ID` at the Edge Nginx Gateway. This ID propagates through all downstream microservice logs, enabling instant multi-service trace reconstruction:

```json
{
  "level": 30,
  "time": 1732812000142,
  "pid": 58,
  "service": "vibegrid_auth",
  "reqId": "req-98fa-4b12-990a",
  "msg": "Token verification successful",
  "userId": "6741b2c4e...",
  "responseTimeMs": 4.2
}
```
