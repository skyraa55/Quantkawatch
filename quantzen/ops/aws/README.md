# QuantZen AWS EC2 Deployment (EC2 + ALB + WAF)

This folder contains production starter artifacts for deploying QuantZen middleware and payment-service on Dockerized EC2 instances behind ALB and AWS WAF.

## Target Architecture

Route53 -> ACM TLS certificate -> AWS WAF (regional Web ACL) -> Application Load Balancer -> EC2 Auto Scaling Group (private subnets) -> Docker Compose (`docker-compose.prod.yml`) -> QuantZen services -> CloudWatch metrics/logs.

Access to EC2 is through AWS Systems Manager Session Manager (no inbound SSH required).

## Services Exposed

- Public edge (ALB target): `api-gateway` on instance port `8080`
- Internal-only containers: `quantzen-middleware`, `payment-service`
- Shared Redis is external (`REDIS_URL`, ElastiCache-ready)

## Files

- `bootstrap/user-data.sh`: EC2 bootstrap script for first boot.
- `systemd/quantzen-compose.service`: systemd unit to keep Compose stack running.
- `scripts/ecr-push.sh`: Build/tag/push middleware and payment-service images to ECR.
- `ALB_HEALTHCHECKS.md`: Health check paths and expected status codes.
- `CLOUDWATCH.md`: Log and alarm setup notes.
- `ENVIRONMENT_VARIABLES.md`: Required runtime configuration.
- `SECURITY_GROUPS.md`: SG recommendations.
- `IAM.md`: EC2 instance profile/IAM permissions recommendations.
- `WAF.md`: WAF baseline rules and rate-limiting guidance.
- `AUTOSCALING.md`: ASG sizing and scaling recommendations.
- `terraform/`: Minimal IaC starter (VPC, subnets, ALB, WAF, ASG, IAM profile, alarms).

## Deployment Flow (High Level)

1. Build and push images to ECR with `scripts/ecr-push.sh`.
2. Provision infra using `terraform/` templates.
3. Put production env values in SSM Parameter Store/Secrets Manager.
4. Launch ASG instances with `bootstrap/user-data.sh` (no `git pull`; instances pull pinned ECR images only).
5. Attach Route53 alias to ALB DNS.
6. Verify `/healthz` and `/readyz` via ALB.

## Notes

- Keep `DEMO_MODE=false` in production.
- Keep `QZ_CONTROL_PLANE_PROTECTION=true` in production.
- Restrict `QZ_CORS_ALLOWED_ORIGINS` to exact control-plane domains.
