# VibeGrid Services — Operations & Incident Recovery Runbook

A practical guide for triaging incidents, managing message queues, inspecting logs on the production VPS, and configuring 24/7 Telegram health alerting.

---

## 1. Quick Emergency Diagnostic Commands

```bash
# Check status and health of all microservices and datastores
docker compose ps

# Tail aggregate cluster logs in real time
docker compose logs -f --tail=100

# Inspect specific service logs
docker logs -f --tail=200 vibegrid_api_gateway
docker logs -f --tail=200 vibegrid_auth_dev
docker logs -f --tail=200 vibegrid_media_dev
docker logs -f --tail=200 vibegrid_realtime_dev
docker logs -f --tail=200 vibegrid_onboarding_dev
docker logs -f --tail=200 vibegrid_email_dev
```

---

## 2. 24/7 Container & Health Monitoring (`monitor-health.sh`)

> **Integration Status**: `PENDING_OWNER_CREDENTIALS` (Pending Human Owner Setup)  
> The monitoring engine and test harness (`--test-warning`, `--test-critical`) are implemented and ready on disk. Real-time outbound delivery to Telegram requires personal bot credentials.

### 2.1 Telegram Bot Alerting Setup Guide

To activate real-time Telegram alerts on container failure or endpoint degradation:

#### Step 1: Create a Telegram Bot with `@BotFather`
1. Open Telegram and search for `@BotFather`.
2. Send `/newbot` and follow the prompts to choose a bot name (e.g., `VibeGridAlertBot`) and username (e.g., `vibegrid_monitor_bot`).
3. Copy the **HTTP API Bot Token** provided (e.g., `7123456789:AAH...`).

#### Step 2: Retrieve your Personal / Group `CHAT_ID`
1. Start a conversation with your newly created bot by pressing **Start**.
2. Search for `@userinfobot` or `@RawDataBot` on Telegram and send `/start`.
3. Copy your numeric **Chat ID** (e.g., `123456789`).

#### Step 3: Populate `~/.vibegrid_alert.env`
Create the alert configuration file on your host machine or production VPS:
```bash
cat << 'EOF' > ~/.vibegrid_alert.env
# VibeGrid Alert Configuration
TELEGRAM_BOT_TOKEN="YOUR_BOT_TOKEN_HERE"
TELEGRAM_CHAT_ID="YOUR_CHAT_ID_HERE"

# Optional: Slack / Discord Webhook URL
ALERT_WEBHOOK_URL=""
EOF

# Restrict file permissions
chmod 600 ~/.vibegrid_alert.env
```

#### Step 4: Verify Delivery via Safe Test Mode
Run the built-in test harness to verify outbound message delivery without triggering real alarms:
```bash
bash scripts/monitor-health.sh --test-warning
bash scripts/monitor-health.sh --test-critical
bash scripts/monitor-health.sh --test-recovery
```

#### Step 5: Schedule via Crontab (Every 2 Minutes)
To run continuous background monitoring on the VPS:
```bash
crontab -e
# Add the following line:
*/2 * * * * bash /home/manakhly/projects/VibeGrid_Services/scripts/monitor-health.sh >/dev/null 2>&1
```

---

## 3. Standard Incident Runbooks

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
     docker restart vibegrid_onboarding_dev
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
  docker restart vibegrid_redis vibegrid_realtime_dev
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
