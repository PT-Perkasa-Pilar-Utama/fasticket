# 04 — Roles and Permissions

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

All endpoints are under `/api/v1`. Admin only unless stated. See `01-conventions.md`.

## 4.1 Role DTO

| Field | Type | Notes |
| --- | --- | --- |
| id | uuid | |
| name | string | Unique among active roles |
| description | string or null | |
| isSystem | boolean | Admin, User, Agent, Head of Division |
| permissionKeys | string[] | Example: `ticket.assign_member` |
| userCount | integer | Users currently assigned |
| createdAt, updatedAt | timestamp | |

## 4.2 `GET /api/v1/roles`

**Purpose:** list roles as cards.

**Access:** Admin; `role.read`.

**Input (query):** `q` (name), `page`, `pageSize`, `sort` (name, createdAt), `order`.

**Behavior:** select active roles, include permission keys and user count. System roles are included.

**Output:** `200` collection of Role DTOs.

**Errors:** `FORBIDDEN`, `VALIDATION_ERROR`.

**Traceability:** US-02, AC-02.01.

## 4.3 `POST /api/v1/roles`

**Purpose:** create a role with a permission matrix.

**Access:** Admin; `role.create`.

**Input:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| name | string | yes | 2 to 80, unique among active |
| description | string | no | |
| permissionKeys | string[] | yes | Known keys only; may be empty |

**Behavior:** validate keys against `permissions`, insert role, insert `role_permissions`, audit `role.created`.

**Output:** `201` Role DTO.

**Errors:** `VALIDATION_ERROR`, `FORBIDDEN`.

**Traceability:** US-02, AC-02.02 to AC-02.04.

## 4.4 `GET /api/v1/roles/:id`

**Purpose:** read a role and its permissions.

**Access:** Admin; `role.read`.

**Output:** `200` Role DTO.

**Errors:** `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-02, AC-02.05, AC-02.12.

## 4.5 `PATCH /api/v1/roles/:id`

**Purpose:** update name or description.

**Access:** Admin; `role.update`.

**Input:** `name` and/or `description`. System role names are locked; descriptions may change.

**Behavior:** validate uniqueness, update, audit `role.updated`, return DTO.

**Output:** `200` Role DTO.

**Errors:** `VALIDATION_ERROR`, `SYSTEM_ROLE`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-02, AC-02.05 to AC-02.08.

## 4.6 `DELETE /api/v1/roles/:id`

**Purpose:** archive a role.

**Access:** Admin; `role.delete`.

**Behavior:** reject system roles; reject roles with users; set `deleted_at`; audit `role.deleted`; `204`.

**Output:** `204`.

**Errors:** `SYSTEM_ROLE`, `ROLE_IN_USE`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-02, AC-02.09 to AC-02.11.

## 4.7 `PUT /api/v1/roles/:id/permissions`

**Purpose:** replace the permission matrix of a role.

**Access:** Admin; `role.assign_permission`.

**Input:** `{ "permissionKeys": ["ticket.read", "ticket.update"] }`.

**Behavior:**

1. Validate every key exists.
2. Delete current `role_permissions` for the role.
3. Insert the new set in one transaction.
4. Revoke sessions of users with that role so cached permissions cannot go stale.
5. Audit `role.permissions_changed`.
6. Return the updated Role DTO.

**Output:** `200` Role DTO.

**Errors:** `VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-02, AC-02.03, AC-02.06, AC-02.07.

## 4.8 `GET /api/v1/permissions`

**Purpose:** list every permission key for the checkbox matrix.

**Access:** Admin; `role.read`.

**Output:**

~~~json
{
  "data": [
    {
      "module": "ticket",
      "actions": ["create", "read", "update", "delete", "assign_member", "set_priority"]
    }
  ]
}
~~~

**Errors:** `FORBIDDEN`.

**Traceability:** US-02, AC-02.03.