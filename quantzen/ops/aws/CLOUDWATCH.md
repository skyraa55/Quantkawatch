# CloudWatch Setup Notes

## Log Groups

Create explicit log groups (recommended retention: 14 or 30 days):

- `/quantzen/prod/middleware`
- `/quantzen/prod/payment-service`
- `/quantzen/prod/api-gateway`
- `/quantzen/prod/ec2/system`

If using Docker `awslogs` driver, set these names in compose. If using CloudWatch Agent + file tailing, map container logs into these groups.

## First Alarms To Configure

1. ALB `HTTPCode_ELB_5XX_Count` > 5 for 5 minutes.
2. ALB `HTTPCode_Target_5XX_Count` > 10 for 5 minutes.
3. ALB `TargetResponseTime` p95 > 1.5s for 10 minutes.
4. ASG average `CPUUtilization` > 70% for 10 minutes.
5. ASG average `CPUUtilization` < 20% for 30 minutes (for scale-in checks).
6. Optional: metric filter for `"error":"rate_limited"` spikes (abuse detection).

## Metric Filters (JSON logs)

Suggested metric filters from application logs:

- `event="http_request" status_code>=500`
- `error="rate_limited"`
- `error="upstream_circuit_open"`
- `event="sensitive_action"`

These support dashboarding for latency, error-rate, and security/audit events.
