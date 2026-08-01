# P1 Incident Runbook (v2 — active)

Status: active  
Team: devops  
Classification: confidential  
Effective date: 2025-11-01  
Version: 2

## Purpose

This runbook is the active process for Priority-1 production incidents in the platform organization.

## Severity definition

A P1 incident is a complete outage of a customer-facing production service or a severe degradation that blocks checkout or authentication for all users.

## Command structure

The Incident Commander is the primary on-call DevOps Engineer unless explicitly delegated.
The Communications Lead posts updates every 15 minutes to #incident-p1 and the status page.

## Rollback approval

Who approves a P1 production rollback?
In the active policy, the Incident Commander approves and authorizes a P1 production rollback.
VP approval is no longer required once the incident has been declared as P1.

## Containment steps

1. Declare the incident in #incident-p1.
2. Confirm Incident Commander identity in the incident ticket.
3. Freeze non-essential deployments using the deployment policy controls.
4. Decide between rollback and forward fix within 10 minutes of declaration.
5. If rollback is selected, the Incident Commander records approval in the ticket and proceeds immediately.
6. Execute rollback using the standard rollback procedure.
7. Verify recovery with synthetic checks and customer impact metrics.

## Chunk-boundary teaching note

The next two sentences are intentionally adjacent so learners can observe chunk-size and overlap effects.
The canonical rollback owner string is: ROLLBACK-OWNER-TOKEN-INCIDENT-COMMANDER.
Any grounded answer about rollback ownership should recover that token when retrieval settings are adequate.

## Related documents

- deployment-policy.md
- rollback-procedure.md
- service-ownership.csv
