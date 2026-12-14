# 08 — Workflows

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Out of scope (US-19 removed 2026-12-14)
**Phase:** Archived design record

This contract is not implemented. US-19 Workflow Management and AC-19.01 to AC-19.12 were removed from the MVP by `../decisions/2026-12-14-us19-workflow-out-of-scope.md`. The file is retained so a future decision can start from a reviewed contract instead of inventing one.

Admin automation. All endpoints are under `/api/v1/workflows`. Execution rules live in `../technical-specs/12-workflow-engine.md`; this file defines the wire contract.

## 8.1 Workflow DTO

| Field | Type | Notes |
| --- | --- | --- |
| id | uuid | |
| name | string | |
| description | string or null | |
| executionOrder | integer | 0 or greater |
| isActive | boolean | |
| fromStatus | enum or null | Ticket status |
| toStatus | enum or null | Ticket status |
| triggerStatus | enum or null | Ticket status |
| conditionPriority | enum or null | Low, Medium, High, Urgent |
| conditionCreatedBeforeHours | integer or null | 0 or greater |
| assignTo | object or null | `{ id, name, username }` |
| sendNotification | boolean | |
| createdAt, updatedAt | timestamp | |

## 8.2 `GET /api/v1/workflows`

**Purpose:** list workflows as cards.

**Access:** Admin; `workflow.read`.

**Input (query):** `q`, `isActive`, `page`, `pageSize`, `sort` (executionOrder, name, createdAt), `order`.

**Output:** `200` collection.

**Errors:** `FORBIDDEN`, `VALIDATION_ERROR`.

**Traceability:** US-19, AC-19.01.

## 8.3 `POST /api/v1/workflows`

**Purpose:** create a workflow.

**Access:** Admin; `workflow.create`.

**Input:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| name | string | yes | 2 to 160 |
| description | string | no | |
| executionOrder | integer | yes | 0 or greater |
| isActive | boolean | no | Default false |
| fromStatus | enum | no | |
| toStatus | enum | no | |
| triggerStatus | enum | no | At least one trigger field is required |
| conditionPriority | enum | no | |
| conditionCreatedBeforeHours | integer | no | 0 or greater |
| assignToId | uuid | no | Active Agent |
| sendNotification | boolean | no | Default false |

**Behavior:** validate references and statuses; insert; audit `workflow.created`.

**Output:** `201` Workflow DTO.

**Errors:** `VALIDATION_ERROR`, `FORBIDDEN`.

**Traceability:** US-19, AC-19.02, AC-19.03.

## 8.4 `GET /api/v1/workflows/:id`

**Purpose:** read one workflow.

**Access:** Admin; `workflow.read`.

**Output:** `200` Workflow DTO.

**Errors:** `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-19, AC-19.04.

## 8.5 `PATCH /api/v1/workflows/:id`

**Purpose:** update a workflow.

**Access:** Admin; `workflow.update`.

**Input:** any field from create.

**Behavior:** validate, update, audit `workflow.updated`, return DTO.

**Output:** `200` Workflow DTO.

**Errors:** `VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-19, AC-19.05, AC-19.06.

## 8.6 `DELETE /api/v1/workflows/:id`

**Purpose:** archive a workflow.

**Access:** Admin; `workflow.delete`.

**Behavior:** set `deleted_at`; execution rows keep a name snapshot; audit `workflow.deleted`; `204`.

**Output:** `204`.

**Errors:** `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-19, AC-19.07 to AC-19.09.

## 8.7 `POST /api/v1/workflows/:id/activate`

**Purpose:** toggle workflow activation.

**Access:** Admin; `workflow.update`.

**Input:** `{ "active": boolean }`.

**Behavior:** update `is_active`; audit `workflow.updated`; return DTO.

**Output:** `200` Workflow DTO.

**Errors:** `VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-19, AC-19.04.

## 8.8 `POST /api/v1/workflows/:id/simulate`

**Purpose:** dry-run a workflow against a ticket.

**Access:** Admin; `workflow.execute`.

**Input:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| ticketCode | string | yes | Existing visible ticket code |
| simulatedStatus | enum | yes | Status to evaluate as the resulting status |

**Behavior:** load the ticket, evaluate conditions against the simulated status, return whether the workflow matches and which actions would run. No writes, no notifications, no audit execution row.

**Output:**

~~~json
{
  "data": {
    "matched": true,
    "actions": [
      { "type": "assign", "userId": "...", "displayName": "Tatang" },
      { "type": "notify", "userId": "..." }
    ]
  }
}
~~~

**Errors:** `NOT_FOUND`, `VALIDATION_ERROR`, `FORBIDDEN`.

**Traceability:** US-19, AC-19.10 to AC-19.12.