# IAM Instance Role Recommendations

Attach an EC2 instance profile with least-privilege permissions for:

- AWS Systems Manager:
  - `AmazonSSMManagedInstanceCore`
- ECR image pulls:
  - `AmazonEC2ContainerRegistryReadOnly`
- CloudWatch agent/log publishing:
  - `CloudWatchAgentServerPolicy`
- Secrets/parameters read-only (scoped):
  - `ssm:GetParameter`, `ssm:GetParameters`, `ssm:GetParametersByPath`
  - `secretsmanager:GetSecretValue`
  - `kms:Decrypt` (for keys used by those secrets)

## Scope Down Resources

Restrict parameter and secret ARNs to QuantZen prefixes, for example:

- `arn:aws:ssm:<region>:<account-id>:parameter/quantzen/prod/*`
- `arn:aws:secretsmanager:<region>:<account-id>:secret:quantzen/prod/*`

Avoid wildcard `*` access in production roles.
