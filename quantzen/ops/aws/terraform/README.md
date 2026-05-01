# Terraform Starter

This is a minimal starter for EC2-first QuantZen deployment.

## Creates

- VPC with 2 public + 2 private subnets
- Internet Gateway + single NAT Gateway (starter baseline)
- ALB + HTTPS listener + target group
- WAF Web ACL attached to ALB
- Security groups for ALB and app EC2
- Launch template + Auto Scaling Group
- Target tracking Auto Scaling policies (CPU + optional ALB request count)
- IAM role/profile for EC2 (SSM, ECR read, CloudWatch, secret/parameter read)
- CloudWatch alarms (CPU, target 5xx, target latency)

## Availability Note

- This starter uses a single NAT Gateway for cost efficiency.
- For stricter multi-AZ resilience, use one NAT Gateway per AZ and private route tables per AZ.

## Usage

1. Create `terraform.tfvars` with at least:

```hcl
aws_region          = "ap-south-1"
ami_id              = "ami-xxxxxxxx"
certificate_arn     = "arn:aws:acm:..."
env_ssm_parameter   = "/quantzen/prod/env_file"
kms_key_arns        = ["arn:aws:kms:ap-south-1:123456789012:key/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"]
```

2. Apply:

```bash
terraform init
terraform plan
terraform apply
```

3. Point Route53 alias record to output `alb_dns_name` + `alb_zone_id`.
