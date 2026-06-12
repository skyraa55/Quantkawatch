# Auto Scaling Recommendations

## Starter Capacity

- `min_size = 2`
- `desired_capacity = 2`
- `max_size = 6`

Use at least 2 instances across 2 AZs for availability.

## Scale-Out Triggers

- ASG average CPU > 70% for 10 minutes.
- ALB target response time p95 > 1.5s for 10 minutes.
- ALB 5xx from targets rising with CPU pressure.

## Scale-In Triggers

- ASG average CPU < 20% for 30 minutes.
- Ensure a cooldown period (e.g., 300s) to avoid oscillation.

## Health Checks

- ALB target group path: `/healthz`
- Use ELB health checks for ASG replacement.

## Cost Control

- Keep max size conservative initially.
- Use scheduled scaling for known peak windows.
- Monitor NAT Gateway and data transfer costs; add VPC endpoints where possible.
