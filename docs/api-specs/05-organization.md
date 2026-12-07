# 05 — Organization

**Version:** 0.1  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Draft for review  
**Phase:** Spec

Divisions, projects, and categories. Read access is open to authenticated users who need the values in ticket forms; writes are Admin only. See `01-conventions.md`.

## 5.1 Divisions

### Division DTO

`{ id, name, createdAt, updatedAt }`.

### `GET /api/v1/divisions`

**Purpose:** list active divisions for filters and ticket forms.

**Access:** `division.read` (all seeded roles except none; Admin all).

**Input (query):** `q`, `page`, `pageSize`, `sort` (name, createdAt), `order`.

**Output:** `200` collection.

**Errors:** `FORBIDDEN`, `VALIDATION_ERROR`.

**Traceability:** US-03, AC-03.01.

### `POST /api/v1/divisions`

**Purpose:** create a division.

**Access:** Admin; `division.create`.

**Input:** `{ "name": string }` (2 to 120).

**Behavior:** validate, insert, audit `division.created`.

**Output:** `201` Division DTO.

**Errors:** `VALIDATION_ERROR`, `FORBIDDEN`.

**Traceability:** US-03, AC-03.02, AC-03.03.

### `PATCH /api/v1/divisions/:id`

**Purpose:** rename a division.

**Access:** Admin; `division.update`.

**Input:** `{ "name": string }`.

**Behavior:** validate, update, audit `division.updated`.

**Output:** `200` Division DTO.

**Errors:** `VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-03, AC-03.05, AC-03.06.

### `DELETE /api/v1/divisions/:id`

**Purpose:** archive a division.

**Access:** Admin; `division.delete`.

**Behavior:** reject if any active user belongs to it (AC-03.10); otherwise set `deleted_at`, audit `division.deleted`, `204`.

**Output:** `204`.

**Errors:** `DIVISION_IN_USE`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-03, AC-03.07 to AC-03.10.

## 5.2 Projects

### Project DTO

`{ id, name, startDate, endDate, createdAt, updatedAt }`; `endDate` may be null.

### `GET /api/v1/projects`

**Purpose:** list active projects for filters and ticket forms.

**Access:** `project.read`.

**Input (query):** `q`, `page`, `pageSize`, `sort` (name, startDate, createdAt), `order`.

**Output:** `200` collection.

**Errors:** `FORBIDDEN`, `VALIDATION_ERROR`.

**Traceability:** US-04, AC-04.01.

### `POST /api/v1/projects`

**Purpose:** create a project.

**Access:** Admin; `project.create`.

**Input:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| name | string | yes | 2 to 160 |
| startDate | date | yes | `YYYY-MM-DD` |
| endDate | date | no | Must be after startDate (AC-04.11) |

**Behavior:** validate dates, insert, audit `project.created`.

**Output:** `201` Project DTO.

**Errors:** `VALIDATION_ERROR`, `FORBIDDEN`.

**Traceability:** US-04, AC-04.02, AC-04.03, AC-04.10, AC-04.11.

### `PATCH /api/v1/projects/:id`

**Purpose:** update a project.

**Access:** Admin; `project.update`.

**Input:** `name`, `startDate`, `endDate` (any subset; endDate may be null).

**Behavior:** validate date range, update, audit `project.updated`.

**Output:** `200` Project DTO.

**Errors:** `VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-04, AC-04.04, AC-04.05.

### `DELETE /api/v1/projects/:id`

**Purpose:** archive a project.

**Access:** Admin; `project.delete`.

**Behavior:** reject if any ticket in the project is not Done (AC-04.12); otherwise soft delete, audit, `204`.

**Output:** `204`.

**Errors:** `PROJECT_HAS_ACTIVE_TICKETS`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-04, AC-04.06 to AC-04.09, AC-04.12.

## 5.3 Categories

### Category DTO

`{ id, name, createdAt, updatedAt }`.

### `GET /api/v1/categories`

**Purpose:** list active categories for filters and ticket forms.

**Access:** `category.read`.

**Input (query):** `q`, `page`, `pageSize`, `sort` (name, createdAt), `order`.

**Output:** `200` collection.

**Errors:** `FORBIDDEN`, `VALIDATION_ERROR`.

**Traceability:** US-05, AC-05.01.

### `POST /api/v1/categories`

**Purpose:** create a category.

**Access:** Admin; `category.create`.

**Input:** `{ "name": string }` (2 to 160).

**Behavior:** insert, audit `category.created`.

**Output:** `201` Category DTO.

**Errors:** `VALIDATION_ERROR`, `FORBIDDEN`.

**Traceability:** US-05, AC-05.02, AC-05.03.

### `PATCH /api/v1/categories/:id`

**Purpose:** rename a category.

**Access:** Admin; `category.update`.

**Input:** `{ "name": string }`.

**Behavior:** update, audit `category.updated`.

**Output:** `200` Category DTO.

**Errors:** `VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-05, AC-05.05, AC-05.06.

### `DELETE /api/v1/categories/:id`

**Purpose:** archive a category.

**Access:** Admin; `category.delete`.

**Behavior:** reject if any ticket in the category is not Done (AC-05.10); otherwise soft delete, audit, `204`.

**Output:** `204`.

**Errors:** `CATEGORY_HAS_ACTIVE_TICKETS`, `NOT_FOUND`, `FORBIDDEN`.

**Traceability:** US-05, AC-05.07 to AC-05.10.