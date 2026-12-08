import {
  type ApiCollection,
  buildPaginationMeta,
  type CreateProjectInput,
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  ERROR_CODES,
  type ListProjectsQuery,
  type ProjectDto,
  type UpdateProjectInput,
} from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError, notFoundError, validationError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { hasActiveTicketsForProject } from "../tickets/service";
import { drizzleProjectsRepository, type ProjectsRepository } from "./projects-repository";

export interface ProjectsServiceDeps {
  repository: ProjectsRepository;
  hasActiveTicketsForProject: (projectId: string, tx?: DbExecutor) => Promise<boolean>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
}

export interface ProjectsService {
  listProjects(query: ListProjectsQuery): Promise<ApiCollection<ProjectDto>>;
  createProject(actor: Actor, input: CreateProjectInput, meta: RequestMeta): Promise<ProjectDto>;
  updateProject(
    actor: Actor,
    id: string,
    input: UpdateProjectInput,
    meta: RequestMeta,
  ): Promise<ProjectDto>;
  deleteProject(actor: Actor, id: string, meta: RequestMeta): Promise<void>;
}

function isValidIsoDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function assertValidProjectDates(startDate: string, endDate: string | null): void {
  if (!isValidIsoDate(startDate)) {
    throw validationError("Tanggal mulai tidak valid.", [
      { field: "startDate", message: "Start Date is invalid" },
    ]);
  }
  if (endDate === null) return;
  if (!isValidIsoDate(endDate)) {
    throw validationError("Tanggal selesai tidak valid.", [
      { field: "endDate", message: "End Date is invalid" },
    ]);
  }
  if (endDate <= startDate) {
    throw validationError("Select End Date After Start Date", [
      { field: "endDate", message: "Select End Date After Start Date" },
    ]);
  }
}

export function createProjectsService(deps: ProjectsServiceDeps): ProjectsService {
  return {
    async listProjects(query) {
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
      const sort = query.sort ?? "createdAt";
      const order = query.order ?? "desc";

      const result = await deps.repository.listProjects({
        q: query.q,
        page,
        pageSize,
        sort,
        order,
      });

      return {
        data: result.items,
        meta: buildPaginationMeta(page, pageSize, result.total),
      };
    },

    async createProject(actor, input, meta) {
      const endDate = input.endDate ?? null;
      assertValidProjectDates(input.startDate, endDate);

      return deps.repository.runInTransaction(async (tx) => {
        const created = await deps.repository.insertProject(
          { name: input.name, startDate: input.startDate, endDate },
          tx,
        );
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "project.created",
            entityType: "project",
            entityId: created.id,
            metadata: {
              name: created.name,
              startDate: created.startDate,
              endDate: created.endDate,
            },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return created;
      });
    },

    async updateProject(actor, id, input, meta) {
      return deps.repository.runInTransaction(async (tx) => {
        // Lock the project row FOR UPDATE before merging partial dates so
        // concurrent PATCHes cannot commit an endDate <= startDate range.
        const existing = await deps.repository.lockActiveProjectForUpdate(id, tx);
        if (!existing) throw notFoundError("Project tidak ditemukan.");

        const effectiveStart = input.startDate ?? existing.startDate;
        const effectiveEnd = input.endDate !== undefined ? input.endDate : existing.endDate;
        assertValidProjectDates(effectiveStart, effectiveEnd);

        const updated = await deps.repository.updateProject(
          id,
          { ...input, updatedAt: new Date() },
          tx,
        );
        if (!updated) throw notFoundError("Project tidak ditemukan.");
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "project.updated",
            entityType: "project",
            entityId: id,
            metadata: { changedFields: Object.keys(input) },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return updated;
      });
    },

    async deleteProject(actor, id, meta) {
      await deps.repository.runInTransaction(async (tx) => {
        const existing = await deps.repository.lockActiveProjectForUpdate(id, tx);
        if (!existing) throw notFoundError("Project tidak ditemukan.");

        if (await deps.hasActiveTicketsForProject(id, tx)) {
          throw new DomainError(
            ERROR_CODES.PROJECT_HAS_ACTIVE_TICKETS,
            409,
            "This Project still has Active Ticket",
          );
        }

        await deps.repository.softDeleteProject(id, new Date(), tx);
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "project.deleted",
            entityType: "project",
            entityId: id,
            metadata: { name: existing.name },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });
    },
  };
}

export const projectsService: ProjectsService = createProjectsService({
  repository: drizzleProjectsRepository,
  hasActiveTicketsForProject,
  recordAudit,
});
