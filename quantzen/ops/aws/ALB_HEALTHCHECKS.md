# ALB Health Check Paths

Use the ALB target group health check against the Docker edge port (`8080`) on EC2 instances.

## Recommended Target Group Health Check

- Protocol: `HTTP`
- Path: `/healthz`
- Success codes: `200`
- Interval: `15s`
- Timeout: `5s`
- Healthy threshold: `2`
- Unhealthy threshold: `3`

## Readiness Verification

- Path: `/readyz`
- Expected: `200` only when middleware can reach Redis and payment-service and the upstream circuit breaker is closed.
- Use this for manual smoke checks and deployment verification.

## Container-Level Health Paths

- API gateway: `/healthz` (proxies middleware health)
- Middleware: `/healthz`, `/readyz`, `/metrics`
- Payment service: `/healthz`, `/readyz`, `/metrics`
