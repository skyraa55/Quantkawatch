# Security Group Recommendations

## ALB Security Group

Inbound:
- `443/tcp` from `0.0.0.0/0`
- `80/tcp` from `0.0.0.0/0` (only if you redirect to 443)

Outbound:
- `8080/tcp` to EC2 application SG

## EC2 Application Security Group

Inbound:
- `8080/tcp` only from ALB SG

Outbound:
- `443/tcp` to AWS APIs/ECR/SSM/CloudWatch
- `53/udp` and `53/tcp` for DNS resolution
- Keep broad egress only if needed during bootstrap; tighten later with VPC endpoints.

## Do Not Open

- `22/tcp` (use SSM Session Manager instead)
- `4001`, `4010`, `6379` from public internet

## Network Placement

- ALB in public subnets.
- EC2 instances in private subnets.
- NAT gateway or VPC endpoints for outbound pulls/API calls.
