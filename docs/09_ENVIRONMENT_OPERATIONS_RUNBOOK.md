# VibeGrid Services — Operations & Incident Recovery Runbook

A practical guide for triaging incidents, managing message queues, and inspecting logs on the production VPS.

---

## 1. Quick Emergency Diagnostic Commands

```bash
# Check status and health of all microservices and datastores
docker compose ps

# Tail aggregate cluster logs in real time
docker compose logs -f --tail=100

# Inspect specific service logs
docker logs -f --tail=200 vibegrid_gateway
docker logs -f --tail=200 vibegrid_auth
docker logs -f --tail=200 vibegrid_media
docker logs -f --tail=200 vibegrid_realtime
docker logs -f --tail=200 vibegrid_onboarding
docker logs -f --tail=200 vibegrid_email
```

---

## 2. Standard Incident Runbooks

### Runbook 1: RabbitMQ Poison Message & Dead-Letter Buildup
- **Symptoms**: `vibegrid_onboarding` worker CPU spikes; unacknowledged message queue builds up.
- **Diagnostic**:
  ```bash
  # Check queue depths in RabbitMQ
  docker exec -it vibegrid_rabbitmq rabbitmqctl list_queues name messages_ready messages_unacknowledged
  ```
- **Remediation**:
  1. Purge poison messages from dead letter retry exchange:
     ```bash
     docker exec -it vibegrid_rabbitmq rabbitmqctl purge_queue q.user.onboarding.retry.10s
     ```
  2. Restart the worker service:
     ```bash
     docker restart vibegrid_onboarding
     ```

### Runbook 2: Redis Connection Loss / Fail-Open Behavior
- **Symptoms**: WebSocket connections drop; real-time typing indicators stop updating.
- **Diagnostic**:
  ```bash
  # Verify Redis response time
  docker exec -it vibegrid_redis redis-cli ping
  # Inspect active memory usage
  docker exec -it vibegrid_redis redis-cli info memory
  ```
- **Remediation**:
  If Redis runs out of memory, flush expired keys or trigger memory defragmentation:
  ```bash
  docker exec -it vibegrid_redis redis-cli memory purge
  docker restart vibegrid_redis vibegrid_realtime
  ```

### Runbook 3: MinIO S3 Storage Volume Saturation
- **Symptoms**: `POST /api/media/presign-upload` returns HTTP 500; MinIO logs report disk full.
- **Diagnostic**:
  ```bash
  df -h /var/lib/docker/volumes/vibegrid_minio_data/_data
  ```
- **Remediation**:
  Clean unconfirmed orphaned uploads older than 24 hours:
  ```bash
  # Execute MinIO retention cleanup script
  docker exec -it vibegrid_minio mc rm --recursive --force --older-than 1d vibegrid/vibegrid-media/uploads/temp/
  ```

### Runbook 4: Log Rotation & Disk Space Recovery
If Docker container logs consume excessive disk space on the VPS host:
```bash
# Truncate active JSON log files across containers safely
truncate -s 0 /var/lib/docker/containers/*/*-json.log
```
