# QuantZen EC2 Production Deployment Guide

This guide documents the first production-ready EC2 deployment path for QuantZen middleware using Docker Compose on EC2 instances behind ALB + WAF.

## 1. Architecture

Route53 -> ACM TLS cert -> AWS WAF -> ALB (HTTPS) -> EC2 ASG in private subnets -> Docker Compose stack:

- `api-gateway` (edge, port 8080)
- `quantzen-middleware` (internal)
- `payment-service` (internal)
- External Redis (`REDIS_URL`, ElastiCache-ready/shared across instances)

Operational layers:

- CloudWatch metrics/logs
- SSM Session Manager for access
- SSM Parameter Store / Secrets Manager for secrets

## 2. Prerequisites

- AWS account with permissions for VPC, ALB, ASG, IAM, WAF, Route53, ACM.
- Domain hosted in Route53.
- ACM certificate (regional, same region as ALB).
- ECR repositories for middleware and payment-service images.
- SSM parameter path for `.env.production` and secret values.

## 3. Build and Push Images

1. Build and push with:

```bash
ops/aws/scripts/ecr-push.sh
```

2. Copy printed image URIs into `.env.production` values:

- `MIDDLEWARE_IMAGE=...`
- `PAYMENT_SERVICE_IMAGE=...`

## 4. Secret Injection Pattern

Use Parameter Store / Secrets Manager instead of checked-in secrets.

Recommended:

- Store full env file payload at `/quantzen/prod/env_file` (SecureString).
- Store sensitive values in Secrets Manager and materialize into env file during CI/CD.
- Restrict role access to `quantzen/prod/*` prefixes only.

Runtime files expected:

- `/opt/quantzen/.env.production`
- `/opt/quantzen/config/*` (policy/service/key registries)

## 5. Provision Infrastructure

Use starter Terraform in `ops/aws/terraform`:

```bash
cd ops/aws/terraform
terraform init
terraform plan
terraform apply
```

Set required vars:

- `ami_id`
- `certificate_arn`
- `env_ssm_parameter`

## 6. EC2 Bootstrap

Use `ops/aws/bootstrap/user-data.sh` in Launch Template user data (or use `terraform/user_data.sh.tmpl`).

Bootstrap performs:

- Docker installation
- Validates deployment manifests are pre-baked into the AMI
- Env file fetch from SSM
- Optional config pull from S3
- ECR login
- `docker compose -f docker-compose.prod.yml up -d`
- systemd unit installation (`quantzen-compose.service`)

## 7. Health Checks

- ALB target group health path: `/healthz` on port `8080`
- Readiness verification: `/readyz`
- Middleware health/readiness: `:4001/healthz`, `:4001/readyz`
- Payment health/readiness: `:4010/healthz`, `:4010/readyz`

## 8. Rollback Process

1. Update `.env.production` to previous known-good image tags.
2. Run:

```bash
docker compose --env-file /opt/quantzen/.env.production -f /opt/quantzen/app/docker-compose.prod.yml pull
docker compose --env-file /opt/quantzen/.env.production -f /opt/quantzen/app/docker-compose.prod.yml up -d
```

3. Confirm ALB healthy targets and `/readyz` response.

## 9. Scaling Guidance

- Start with 2 instances (`min=2 desired=2 max=6`).
- Scale out on CPU > 70% and latency growth.
- Scale in conservatively with cooldowns.
- Keep ALB health checks strict and short.

## 10. Rate-Limiting Guidance

QuantZen now enforces application-level token-bucket controls in middleware and payment-service.

Middleware controls:

- Per-IP: `QZ_RATE_LIMIT_IP_RPS`, `QZ_RATE_LIMIT_IP_BURST`
- Per-identity/API key: `QZ_RATE_LIMIT_IDENTITY_RPS`, `QZ_RATE_LIMIT_IDENTITY_BURST`
- Expensive routes: `QZ_RATE_LIMIT_EXPENSIVE_RPS`, `QZ_RATE_LIMIT_EXPENSIVE_BURST`

Payment-service controls:

- Per-IP + expensive route controls via `PAYMENT_RATE_LIMIT_*`

Responses return structured `429` with `retry_after_seconds`.

## 11. Cost-Control Guidance

- Keep log level at `info` (avoid debug/trace in prod).
- Use bounded Docker log rotation (`max-size`, `max-file`).
- Keep WAF rate-limiting enabled.
- Keep conservative ASG max size until real traffic baseline exists.
- Use request size/timeouts/circuit breakers to prevent expensive long-hanging workloads.
- Keep demo mode disabled: `DEMO_MODE=false`.

## 12. Security Checklist

- [ ] `DEMO_MODE=false`
- [ ] `QZ_CONTROL_PLANE_PROTECTION=true`
- [ ] `QZ_CORS_ALLOWED_ORIGINS` set to exact trusted origins
- [ ] No inbound SSH (use SSM Session Manager)
- [ ] EC2 SG allows `8080` only from ALB SG
- [ ] Internal ports (`4001`, `4010`) not public
- [ ] WAF managed rules + rate-based rule attached to ALB
- [ ] TLS certificate active on ALB 443 listener
- [ ] Secrets loaded from SSM/Secrets Manager, not from git
- [ ] CloudWatch alarms active for 5xx, latency, CPU

## 13. TODO / Known Gaps

- No automated DB/config migration pipeline is included yet; config lifecycle is file-driven.
- CloudWatch log shipping can be improved further by switching from local Docker log driver to centralized `awslogs` or FireLens-compatible path.
- End-to-end chaos/failure drills (WAF flood simulation, AZ failover) should be added before broad production traffic.
