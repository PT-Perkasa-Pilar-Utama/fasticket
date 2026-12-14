# Spec Decision — Workflow Execution

> **Superseded 2026-12-14:** US-19 Workflow is out of scope. See `2026-12-14-us19-workflow-out-of-scope.md`. This record is retained as the design rationale for a future decision.


| Field | Content |
| --- | --- |
| **Decision** | Every active matching workflow runs in ascending `execution_order`, once per triggering event; the last assignment wins and every matching notification is sent. |
| **Date** | 2026-12-07 |
| **Question** | Q-18 |
| **Decider** | Tech Lead (project owner) |

## Reason

US-19 exposes an explicit `Execution Order` field, which only has meaning if more than one workflow can run for the same event. Running all matches in order keeps that field authoritative, makes the audit trail complete, and avoids silently ignoring rules the Admin created.

## Decision detail

- Trigger: ticket created or status changed; the ticket snapshot at event time is evaluated.
- Matching: active workflow, `From`/`To` status and `Trigger Status` match, and conditions (`Priority`, `Created Before (hour)`) hold.
- Order: ascending `execution_order`; ties broken by workflow creation time.
- Actions: `Assign To` sets the assignee (later assignment overwrites earlier); `Send Notification` emits one in-app notification per matching workflow.
- No recursive chaining: actions performed by a workflow do not re-trigger workflow evaluation inside the same request. A later ticket event evaluates again.
- Every execution writes a row to the workflow execution log with workflow ID, ticket ID, event, matched conditions, actions applied, and result.
- Failure in one workflow is logged and does not block the remaining workflows or the ticket transition.
- Test Workflow is a dry run: it returns whether conditions match and which actions would run, without writing.
- No retry queue in MVP; a failed action is visible in the execution log and the audit trail.

## Rejected alternatives

| Alternative | Why rejected |
| --- | --- |
| First match only | Deterministic and conflict-free, but makes later rules unreachable and wastes `execution_order`. |
| All matches, reject conflicts | Safest, but adds conflict-resolution UI and behavior the BA did not ask for. |
| Wait for BA | Safest for requirements, but the behavior must exist for the workflow card to be testable. |

## Challenge (presented before closing)

“All matches” can apply two assignments, and the last one wins. A mis-ordered workflow can route a ticket to the wrong Agent. The Tech Lead accepted this, with the execution log and Admin-visible order as the control.

## Consequences

- Workflow execution is synchronous, in-process, and idempotent per event.
- The execution log is an audit source and must be queryable by ticket and workflow.
- Tests must cover ordering, last-write-wins, no-recursion, dry run, and failure isolation.
- This concern gets its own ad-hoc spec doc (`12-workflow-engine.md`) cited by the ticket and workflow modules.
