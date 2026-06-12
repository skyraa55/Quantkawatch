# WAF Baseline Recommendations

Attach a regional AWS WAF Web ACL to the ALB.

## Start With

1. AWS Managed Core Rule Set
2. AWS Managed Known Bad Inputs Rule Set
3. AWS Managed SQLi Rule Set
4. AWS Managed Amazon IP Reputation List
5. Rate-based rule for source IP (block or challenge)

## Suggested Rate Rule

- Aggregate key: source IP
- Limit: `1000` requests / 5 minutes (tune based on normal traffic)
- Action: `Block`

## Optional Hardening

- Geo match allow-list/deny-list depending on business region.
- URI-specific lower limits for expensive endpoints:
  - `/api/upi/create`
  - `/api/upi/status/*`
  - `/internal/enforce` (should generally be non-public)
- Bot Control (if budget allows).

## Cost Safety Note

WAF rate limits should be treated as the first bill-protection layer, with app-level rate limits as the second layer.
