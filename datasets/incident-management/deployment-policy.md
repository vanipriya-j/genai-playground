# Deployment Policy

Status: active  
Team: devops  
Classification: internal  
Environment: production

## Change windows

Production deployments are allowed on weekdays between 10:00 and 16:00 local time unless an active P1 incident requires emergency action.

## Emergency deployments

During a declared P1 incident, the Incident Commander may authorize emergency deployments or rollbacks outside the normal window.

## Freeze rules

When a P1 is active:

- Feature deployments are frozen.
- Hotfixes require Incident Commander acknowledgement.
- Database migrations are blocked unless they are part of the recovery plan.

## Irrelevant but similar terminology

This policy mentions "approval", "production", and "rollback" in a deployment context.
It does not define who approves a P1 production rollback; that belongs in the incident runbook.
