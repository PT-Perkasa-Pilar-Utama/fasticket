# 12 — Workflow Engine

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Out of scope (US-19 removed 2026-12-14)
**Phase:** Archived design record

This document is retained as the design record for a future Workflow decision. It is not part of the MVP and no workflow endpoint or screen is delivered. See `../decisions/2026-12-14-us19-workflow-out-of-scope.md`. The original text below is preserved for that future decision.

## 12.1 Concern

Admins create ordered automations that assign tickets and send notifications when a ticket event matches a trigger and optional conditions. The engine must be deterministic, auditable, and safe when several workflows match.

## 12.2 Decision Matrix

| Concern | Decision | Rationale |
| --- | --- | --- |
| Trigger | `ticket.created` and `ticket.status_changed` | Covers creation and every transition |
| Matching | Active workflow, From/To/Trigger status match, priority condition, created-before condition | Mirrors US-19 fields |
| Multiple matches | Run all matches ascending by `execution_order`, then creation time | Honors the explicit order field |
| Assignment conflict | Last assignment wins | Simple and predictable; execution log records both |
| Notification | One in-app notification per matching workflow with `send_notification` | No deduplication in MVP |
| Recursion | None: actions do not re-trigger evaluation in the same request | Prevents loops |
| Failure | Log and continue | One bad rule must not block a ticket |
| Simulation | Dry run, no writes | Required by AC-19.11 |
| Retry | None in MVP | No queue; operator sees the failure |
| Execution record | One row per workflow per event with a name snapshot | Audit and debugging |

## 12.3 Interface

~~~ts
export interface TicketEvent {
  type: "ticket.created" | "ticket.status_changed";
  ticketId: string;
  fromStatus: TicketStatus | null;
  toStatus: TicketStatus;
  occurredAt: Date;
}

export interface WorkflowExecutionResult {
  workflowId: string;
  workflowName: string;
  matched: boolean;
  actions: Array<{ type: "assign"; userId: string } | { type: "notify"; userId: string }>;
  result: "applied" | "skipped" | "failed";
  error?: string;
}

export interface WorkflowEngine {
  evaluate(event: TicketEvent): Promise<WorkflowExecutionResult[]>;
  simulate(workflowId: string, ticketId: string, simulatedStatus: TicketStatus): Promise<WorkflowExecutionResult>;
}
~~~

`evaluate` is called after the ticket transaction commits. It reads the ticket snapshot, evaluates workflows, calls the Tickets service to assign, calls Notifications, and writes execution rows. `simulate` never writes.

## 12.4 Conditions

| Field | Semantics |
| --- | --- |
| From | Ticket status before the event; null for created |
| To | Ticket status after the event |
| Trigger Status | Status that must equal the event's resulting status |
| Priority | Exact priority match, optional |
| Created Before (hour) | Ticket age in hours is greater than or equal to the value, optional |

All supplied conditions must hold. Empty conditions are ignored.

## 12.5 Actions

- `Assign To`: the target must be an active Agent in the ticket's destination division. If not, the action fails and is logged; the workflow result is `failed`.
- `Send Notification`: creates an in-app notification for the ticket creator and assignee, skipping duplicates within the same execution.

## 12.6 Execution Order

1. Sort active workflows by `execution_order` ascending, then `created_at` ascending.
2. Evaluate each; skipped workflows still produce a `matched: false` execution row for traceability.
3. Apply actions in order.
4. Write one execution row per workflow.
5. Continue after a failure.

## 12.7 Security

- Workflow CRUD, activation, and simulation are Admin only (`workflow.*` permissions).
- No arbitrary code, expressions, or webhooks; the field set is fixed.
- Assignment cannot cross divisions.
- Simulation requires `workflow.execute` and returns no hidden ticket data outside the Admin scope.

## 12.8 Performance

| Target | Value |
| --- | --- |
| Workflows evaluated per event | at most 25 active |
| Evaluation time | under 50 ms p95 |
| Execution log write | inside the same request after the ticket commit |
| Notification fan-out | at most 2 recipients per matched workflow |

## 12.9 Component Contract

~~~text
apps/api/src/modules/workflow/
├─ index.ts
├─ routes.ts        # CRUD, activate, simulate
├─ service.ts       # evaluate, simulate, ordering
├─ repository.ts    # workflows, workflow_executions
└─ service.test.ts
~~~

## 12.10 What This Does NOT Do

- No scheduled or cron workflows.
- No external webhooks or HTTP actions.
- No scripting or expression language.
- No retry queue; failures are visible, not retried.
- No cross-division assignment.
- No recursive chaining within one event.

## 12.11 Cross-References

| Concern | Source |
| --- | --- |
| Workflow fields | `06-data-model.md` section 6.3 |
| Ticket transitions | `06-data-model.md` section 6.4 |
| Notifications | `05-module-definitions.md` section 5.6 |
| Audit events | `15-audit-trail.md` |
| AC source | AC-19.01 to AC-19.12 |

## 12.12 Open Follow-Ups

1. BA confirmation of the "all matches" behavior. Trigger: first workflow card review.
2. Notification deduplication across workflows. Trigger: first complaint about duplicate notifications.
3. Retry policy if failure volume grows. Trigger: more than five failed executions per week.