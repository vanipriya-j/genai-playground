# Rollback Procedure

Status: active  
Team: devops  
Classification: internal  
Environment: production

## Preconditions

- Incident ticket exists
- Target release identified
- Monitoring dashboards open

## Steps

1. Identify the last known good release SHA.
2. Trigger rollback from the deployment console.
3. Watch error rate, latency, and saturation for 10 minutes.
4. If metrics remain unhealthy, escalate to the Incident Commander for a forward-fix decision.

## Approval reminder

This procedure explains how to execute a rollback.
It does not replace the approval policy in the active P1 incident runbook.
