variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Prefix for named resources"
  type        = string
  default     = "quantzen-prod"
}

variable "vpc_cidr" {
  type    = string
  default = "10.42.0.0/16"
}

variable "public_subnet_cidrs" {
  type    = list(string)
  default = ["10.42.0.0/24", "10.42.1.0/24"]
}

variable "private_subnet_cidrs" {
  type    = list(string)
  default = ["10.42.10.0/24", "10.42.11.0/24"]
}

variable "instance_type" {
  type    = string
  default = "t3.small"
}

variable "ami_id" {
  description = "AMI for EC2 instances"
  type        = string
}

variable "key_name" {
  description = "Optional EC2 key pair"
  type        = string
  default     = null
}

variable "desired_capacity" {
  type    = number
  default = 2

  validation {
    condition     = var.desired_capacity >= 2
    error_message = "desired_capacity must be >= 2 for production availability."
  }
}

variable "min_size" {
  type    = number
  default = 2

  validation {
    condition     = var.min_size >= 2
    error_message = "min_size must be >= 2 for production availability."
  }
}

variable "max_size" {
  type    = number
  default = 6

  validation {
    condition     = var.max_size >= var.min_size
    error_message = "max_size must be >= min_size."
  }
}

variable "app_port" {
  description = "Instance port serving ALB traffic"
  type        = number
  default     = 8080
}

variable "certificate_arn" {
  description = "ACM certificate ARN for ALB HTTPS listener"
  type        = string
}

variable "allowed_ingress_cidrs" {
  description = "CIDRs allowed to reach ALB"
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "env_ssm_parameter" {
  description = "SSM parameter that stores full .env.production content"
  type        = string
  default     = "/quantzen/prod/env_file"
}

variable "config_s3_uri" {
  description = "Optional S3 URI for runtime config files"
  type        = string
  default     = ""
}

variable "waf_rate_limit" {
  description = "WAF source-IP requests per 5-minute window"
  type        = number
  default     = 1000
}

variable "asg_target_cpu_utilization" {
  description = "Target tracking value for ASG average CPU utilization"
  type        = number
  default     = 60
}

variable "asg_target_alb_requests_per_target" {
  description = "Target tracking value for ALB requests per target"
  type        = number
  default     = 800
}

variable "enable_alb_request_scaling" {
  description = "Enable target tracking based on ALB request count per target"
  type        = bool
  default     = true
}

variable "kms_key_arns" {
  description = "Specific KMS key ARNs allowed for decrypt operations used by SSM/SecretsManager."
  type        = list(string)
  default     = []
}
