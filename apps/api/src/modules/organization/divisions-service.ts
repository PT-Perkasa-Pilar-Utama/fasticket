import {
  type ApiCollection,
  buildPaginationMeta,
  type CreateDivisionInput,
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  type DivisionDto,
  ERROR_CODES,
  type ListDivisionsQuery,
  type UpdateDivisionInput,
} from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError, notFoundError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { hasActiveUsersInDivision } from "../users/service";
import { type DivisionsRepository, drizzleDivisionsRepository } from "./divisions-repository";

export interface DivisionsServiceDeps {
  repository: DivisionsRepository;
  hasActiveUsersInDivision: (divisionId: string, tx?: DbExecutor) => Promise<boolean>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
}

export interface DivisionsService {
  listDivisions(query: ListDivisionsQuery): Promise<ApiCollection<DivisionDto>>;
  createDivision(actor: Actor, input: CreateDivisionInput, meta: RequestMeta): Promise<DivisionDto>;
  updateDivision(
    actor: Actor,
    id: string,
    input: UpdateDivisionInput,
    meta: RequestMeta,
  ): Promise<DivisionDto>;
  deleteDivision(actor: Actor, id: string, meta: RequestMeta): Promise<void>;
}

export function createDivisionsService(deps: DivisionsServiceDeps): DivisionsService {
  return {
    async listDivisions(query) {
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
      const sort = query.sort ?? "createdAt";
      const order = query.order ?? "desc";

      const result = await deps.repository.listDivisions({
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

    async createDivision(actor, input, meta) {
      return deps.repository.runInTransaction(async (tx) => {
        const created = await deps.repository.insertDivision(input.name, tx);
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "division.created",
            entityType: "division",
            entityId: created.id,
            metadata: { name: created.name },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return created;
      });
    },

    async updateDivision(actor, id, input, meta) {
      const existing = await deps.repository.findDivisionById(id);
      if (!existing) throw notFoundError("Divisi tidak ditemukan.");

      return deps.repository.runInTransaction(async (tx) => {
        const updated = await deps.repository.updateDivision(id, input.name, new Date(), tx);
        if (!updated) throw notFoundError("Divisi tidak ditemukan.");
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "division.updated",
            entityType: "division",
            entityId: id,
            metadata: { previousName: existing.name, name: updated.name },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return updated;
      });
    },

    async deleteDivision(actor, id, meta) {
      await deps.repository.runInTransaction(async (tx) => {
        // Lock the division row FOR UPDATE so concurrent user assignments
        // (which acquire FOR SHARE) cannot commit against an archived division.
        const existing = await deps.repository.lockActiveDivisionForDelete(id, tx);
        if (!existing) throw notFoundError("Divisi tidak ditemukan.");

        if (await deps.hasActiveUsersInDivision(id, tx)) {
          throw new DomainError(ERROR_CODES.DIVISION_IN_USE, 409, "Failed to Delete Division");
        }

        await deps.repository.softDeleteDivision(id, new Date(), tx);
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "division.deleted",
            entityType: "division",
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

export const divisionsService: DivisionsService = createDivisionsService({
  repository: drizzleDivisionsRepository,
  hasActiveUsersInDivision,
  recordAudit,
});
