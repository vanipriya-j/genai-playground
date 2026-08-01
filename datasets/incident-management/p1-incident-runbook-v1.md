# P1 Incident Runbook (v1 — archived)

Status: archived  
Team: devops  
Classification: confidential  
Effective date: 2024-01-15

## Purpose

This runbook describes the initial response process for Priority-1 production incidents.

## Severity definition

A P1 incident is a complete outage of a customer-facing production service or a severe degradation that blocks checkout or authentication for all users.

## Command structure

The Incident Commander for P1 events is the on-call Engineering Manager.
The Communications Lead posts updates every 30 minutes.

## Rollback approval (legacy)

Who approves a P1 production rollback?
In version 1 of this policy, production rollbacks during a P1 required approval from the VP of Engineering before execution.

## Containment steps

1. Declare the incident in #incident-p1.
2. Assign Incident Commander.
3. Freeze non-essential deployments.
4. Evaluate rollback versus forward fix.
5. Obtain VP of Engineering approval before rollback.
6. Execute rollback using the deployment console.

## Notes

This document is retained for historical comparison and should not be used for active incidents.
