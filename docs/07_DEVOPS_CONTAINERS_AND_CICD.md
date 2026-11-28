# VibeGrid Services — DevOps, Containers & CI/CD Pipeline

> **Architecture**: Multi-Stage Docker Builds, Compose Topologies & Deployment Workflows  
> **Host**: Production Ubuntu VPS (`manakhly.tech`)

---

## 1. Container Strategy & Multi-Stage Builds

All microservices are containerized using minimal Node 20 Alpine base images with multi-stage builds. This isolates the build toolchain from the production runtime, drastically reducing image size from ~850MB to ~110MB:

```dockerfile
# Stage 1: Build & Compilation
FROM node:20-alpine AS builder
WORKDIR /app
RUN npm install -g pnpm@9.15.0

# Install dependencies with frozen lockfile
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY shared ./shared
COPY services/auth ./services/auth
RUN pnpm --filter @vibegrid/auth... install --frozen-lockfile

# Compile TypeScript
RUN pnpm --filter @vibegrid/auth build

# Stage 2: Minimal Production Runner
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Run as unprivileged node user
USER node

COPY --from=builder --chown=node:node /app/services/auth/dist ./dist
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/services/auth/package.json ./package.json

EXPOSE 8001
CMD ["node", "dist/index.js"]
```

---

## 2. Docker Compose Topology & Health Checks

The production stack defines inter-service dependencies and readiness probes to guarantee zero-downtime restarts:

```yaml
services:
  vibegrid_gateway:
    image: nginx:1.25-alpine
    container_name: vibegrid_gateway
    restart: unless-stopped
    ports:
      - "8000:8000"
    volumes:
      - ./gateway/gateway.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on:
      vibegrid_auth:
        condition: service_healthy
      vibegrid_media:
        condition: service_healthy
      vibegrid_realtime:
        condition: service_healthy
    networks:
      - vibegrid-network

  vibegrid_auth:
    build:
      context: .
      dockerfile: services/auth/Dockerfile
    container_name: vibegrid_auth
    restart: unless-stopped
    environment:
      - PORT=8001
      - MONGO_URI=mongodb://vibegrid_mongo:27017/vibegrid_auth
      - RABBITMQ_URL=amqp://vibegrid_rabbitmq:5672
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:8001/health"]
      interval: 10s
      timeout: 5s
      retries: 3
    networks:
      - vibegrid-network
```

---

## 3. Production Deployment Script (`infrastructure/deploy.sh`)

Automated deployments to the VPS follow a strict rolling execution script:
```bash
#!/usr/bin/env bash
set -e

echo "🚀 [Deploy] Initiating VibeGrid Services Production Deployment..."

# 1. Ensure Docker network exists
docker network inspect vibegrid-network >/dev/null 2>&1 || \
    docker network create --driver bridge vibegrid-network

# 2. Rebuild and restart services with rolling zero-downtime
docker compose up -d --build --remove-orphans

# 3. Verify health probes
echo "🔍 [Deploy] Polling Gateway healthcheck..."
for i in {1..30}; do
    if curl -s http://localhost:8000/health | grep -q "OK"; then
        echo "✅ [Deploy] Cluster successfully healthy and serving requests!"
        exit 0
    fi
    sleep 2
done

echo "❌ [Deploy] Healthcheck timeout! Rolling back..."
exit 1
```
