# 🛡️ VibeGrid Services — Security Architecture, Logging & Linux AppArmor

> **Standards:** OWASP ASVS Level 2, Linux Kernel AppArmor Profiles, Pino Enterprise Observability, RFC-033, RFC-036  
> **Status:** Production Verified on Ubuntu 24.04 LTS VPS Cluster

---

## 📖 Table of Contents
1. [Multi-Tier Threat Defense Architecture](#1-multi-tier-threat-defense-architecture)
2. [3-Layer Ingress & Rate Limiting Matrix](#2-3-layer-ingress--rate-limiting-matrix)
3. [Cryptographic Token & Password Safeguards](#3-cryptographic-token--password-safeguards)
4. [SSRF Guard & Cloud Metadata Blocklist](#4-ssrf-guard--cloud-metadata-blocklist)
5. [Structured Logging & Canonical 7-Path PII Masking](#5-structured-logging--canonical-7-path-pii-masking)
6. [Trace Correlation with `X-Request-ID`](#6-trace-correlation-with-x-request-id)
7. [Linux Kernel AppArmor Profiles](#7-linux-kernel-apparmor-profiles)

---

## 1. Multi-Tier Threat Defense Architecture

VibeGrid implements defense-in-depth across the operating system kernel, container network boundaries, API gateway reverse proxies, and application code:

```mermaid
flowchart TD
    User["Public Internet Traffic"] --> Edge["Edge Host Nginx\n(SSL Termination & Rate Limiting)"]
    Edge --> RevProxy["vibegrid_reverse_proxy (:8090)\n(Dynamic Docker DNS Resolver)"]
    RevProxy --> Gateway["vibegrid_api_gateway (:8000)\n(AppArmor Sandboxed)"]
    
    subgraph Microservices["Isolated Docker Network (vibegrid_internal)"]
        Gateway --> Auth["vibegrid_auth (:8001)\n(Argon2id + RS256 JWT)"]
        Gateway --> Media["vibegrid_media (:8002)\n(MIME Type Sanitizer + MinIO)"]
        Gateway --> Realtime["vibegrid_realtime (:8005)\n(Socket.io + Redis Adapter)"]
        Gateway --> Email["vibegrid_email (:8003)\n(Nodemailer Queue)"]
        Gateway --> Onboarding["vibegrid_onboarding (:8004)\n(Postgres + Prisma)"]
    end
    
    subgraph KernelSecurity["Linux OS Security Boundary"]
        AppArmor["AppArmor Profiles (*-restrict-*)\n(Blocks execution of shells, raw socket injection)"]
        NonRoot["Non-Root Containers\n(UID:GID 1000:1000 node user)"]
        MemLimit["Strict Cgroup Memory Limits\n(Prevents OOM Cascades on 8GB VPS)"]
    end
    
    Microservices --- KernelSecurity
```

---

## 2. 3-Layer Ingress & Rate Limiting Matrix

To defend against credential stuffing, brute-force dictionary attacks, and Denial of Service (DoS), rate limiting is enforced across three sequential architectural layers:

| Layer | Component | Mechanism | Limit Rule | Rejection Behavior |
|---|---|---|---|---|
| **Layer 1: Edge Host** | Host Nginx (`/etc/nginx/sites-available/vibegrid.conf`) | `limit_req_zone` (Leaky Bucket) | `10 req/sec` per IP (Burst: 20) | HTTP 429 Too Many Requests |
| **Layer 2: API Gateway** | Container Nginx (`gateway.conf`) | `limit_req_zone` (Auth Endpoints) | `10 req/min` on `/api/auth/login` (Burst: 5) | HTTP 429 with `Retry-After` header |
| **Layer 3: Application** | `RedisCacheService` / `rateLimiter.ts` | Redis Sorted Set Sliding Window (Lua script) | `5 req/min` for password reset & OTP | Application-level error envelope |

---

## 3. Cryptographic Token & Password Safeguards

### 3.1 Asymmetric RS256 Key Confinement
- **Private Key Isolation:** Only the Auth Service (`vibegrid_auth`) mounts `jwt.private.key` to sign access and refresh tokens.
- **Public Key Distribution:** Downstream consumers (BFF, Media, Realtime) mount **only** `jwt.public.key` in read-only mode (`:ro`).
- **Algorithm Pinning:** The JWT verification middleware explicitly pins `algorithms: ['RS256']`. This physically blocks classic cryptographic downgrade exploits (e.g. `alg: "none"` or HS256 HMAC confusion attacks using public keys).

### 3.2 Argon2id Password Hashing
User passwords are hashed using Argon2id with memory-hard parameters configured to resist GPU and ASIC dictionary attacks:
- **Memory Cost (`m`):** `65536` KiB (64 MB)
- **Time Iterations (`t`):** `3`
- **Parallelism (`p`):** `4` threads

---

## 4. SSRF Guard & Cloud Metadata Blocklist

In the Next.js BFF (`/api/link-preview`), users can provide arbitrary URLs to fetch Open Graph previews. To prevent **Server-Side Request Forgery (SSRF)** attacks probing internal Docker networks or cloud infrastructure:

1. **DNS Pre-Resolution:** Resolves domain IP addresses before initiating HTTP connections.
2. **Private Network Blocklist:** Rejects loopback addresses (`127.0.0.0/8`, `::1`), RFC 1918 private subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), and carrier-grade NAT.
3. **Cloud Metadata IP Shield:** Explicitly blocks AWS/GCP metadata IP `169.254.169.254` and link-local addresses.
4. **Stream Response Cap:** Enforces a 512 KB stream cutoff to prevent buffer exhaustion and decompression bombs.

---

## 5. Structured Logging & Canonical 7-Path PII Masking

Observability is powered by high-speed JSON logging via **Pino** (server runtime) and **EdgeLogger** (Edge middleware). 

### Canonical PII Redaction Paths:
To maintain GDPR compliance and prevent credentials from leaking into log files or monitoring pipelines, the logger automatically censors:
1. `req.headers.authorization`
2. `req.headers.cookie` & `set-cookie`
3. `password`
4. `token` & `refreshToken`
5. `email`
6. `message.to` (Nodemailer recipient field)
7. `fileSizeBytes` & temporary upload tokens

### Zero-EACCES Non-Root Logging Guard:
Containers run under non-root user `node` (UID 1000). To prevent container crash-loops when volume permissions drift, the logging engine evaluates `ENABLE_FILE_LOGGING`:
- If `ENABLE_FILE_LOGGING=false` or permission is denied, file rotation (`pino-roll`) is automatically disabled.
- The logger safely redirects structured JSON output to `stdout`, allowing Docker daemon to capture logs without permission failures.

---

## 6. Trace Correlation with `X-Request-ID`

Every request entering through the Host Nginx Edge Gateway receives a unique correlation identifier (`X-Request-ID`).
- **Propagation:** The header is forwarded through the API Gateway, Next.js BFF, and microservice REST and AMQP calls.
- **Log Correlation:** Every log entry across all 5 microservices includes `"reqId": "req-xxxx"`, enabling instant single-trace reconstruction across distributed services.

---

## 7. Linux Kernel AppArmor Profiles

All production containers in `docker-compose.yml` run locked under custom AppArmor profiles loaded into the Ubuntu 24.04 kernel.

### Profile Architecture (`*-restrict-*`):
- `vibegrid-restrict-nginx`: Restricts the API Gateway from executing arbitrary binaries (`/bin/sh`, `/bin/bash` denied).
- `vibegrid-restrict-db`: Prevents PostgreSQL and MongoDB from initiating outbound WAN socket connections, confining them strictly to the internal Docker network.
- `vibegrid-restrict-minio`: Confines MinIO object storage strictly to its data volume `/data`.

### Automated CI/CD Kernel Loading:
The GitHub Actions deployment runner automatically discovers and synchronizes profiles during deployment:
```bash
# Automated loading in deploy-infra.yml
sudo cp infrastructure/apparmor/vibegrid-restrict-* /etc/apparmor.d/
sudo apparmor_parser -r /etc/apparmor.d/vibegrid-restrict-*
```
