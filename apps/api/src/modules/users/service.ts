import {
  type ApiCollection,
  buildPaginationMeta,
  type CreateUserInput,
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  DEFAULT_ROLE,
  ERROR_CODES,
  type ListUsersQuery,
  type UpdateUserInput,
  type UserDto,
} from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError, getPgErrorInfo, notFoundError, validationError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { resolveSessionUserId, revokeAllSessions } from "../identity/service";
import { type ActiveDivisionRef, findActiveDivisionById } from "../organization/service";
import { hasTicketsForUser } from "../tickets/service";
import {
  findUserDivisionIdById,
  findDivisionHeadUserIds as lookupDivisionHeadUserIds,
} from "./lookups";
import {
  drizzleUsersRepository,
  selectActorByUserId,
  selectUsersSummaryByIds,
  type UserSummaryRecord,
  type UsersRepository,
} from "./repository";

const PG_UNIQUE_VIOLATION = "23505";

export interface UsersServiceDeps {
  repository: UsersRepository;
  findActiveDivisionById: (id: string, tx?: DbExecutor) => Promise<ActiveDivisionRef | null>;
  hasTicketsForUser: (userId: string, tx?: DbExecutor) => Promise<boolean>;
  revokeAllSessions: (userId: string, tx?: DbExecutor) => Promise<void>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  hashPassword: (password: string) => Promise<string>;
}

export interface UsersService {
  listUsers(query: ListUsersQuery): Promise<ApiCollection<UserDto>>;
  getUserById(id: string): Promise<UserDto>;
  createUser(actor: Actor, input: CreateUserInput, meta: RequestMeta): Promise<UserDto>;
  updateUser(actor: Actor, id: string, input: UpdateUserInput, meta: RequestMeta): Promise<UserDto>;
  deleteUser(actor: Actor, id: string, meta: RequestMeta): Promise<void>;
}

function mapUserUniqueViolation(error: unknown): never {
  const pgInfo = getPgErrorInfo(error);
  if (pgInfo?.code === PG_UNIQUE_VIOLATION) {
    if (pgInfo.constraint?.includes("username")) {
      throw new DomainError(ERROR_CODES.DUPLICATE_USERNAME, 409, "Username sudah terdaftar.");
    }
    if (pgInfo.constraint?.includes("email")) {
      throw new DomainError(ERROR_CODES.DUPLICATE_EMAIL, 409, "Email sudah terdaftar.");
    }
  }
  throw error;
}

async function resolveRoleId(
  repository: UsersRepository,
  requestedRoleId: string | undefined,
  executor?: DbExecutor,
): Promise<string> {
  const role = requestedRoleId
    ? await repository.findActiveRoleById(requestedRoleId, executor)
    : await repository.findActiveRoleByName(DEFAULT_ROLE, executor);

  if (!role) {
    throw validationError("Role tidak ditemukan atau tidak aktif.", [
      { field: "roleId", message: "Role tidak valid." },
    ]);
  }
  return role.id;
}

async function assertUniqueUsernameAndEmail(
  repository: UsersRepository,
  username: string | undefined,
  email: string | undefined,
  excludeUserId?: string,
): Promise<void> {
  if (username && (await repository.existsActiveUsername(username, excludeUserId))) {
    throw new DomainError(ERROR_CODES.DUPLICATE_USERNAME, 409, "Username sudah terdaftar.");
  }
  if (email && (await repository.existsActiveEmail(email, excludeUserId))) {
    throw new DomainError(ERROR_CODES.DUPLICATE_EMAIL, 409, "Email sudah terdaftar.");
  }
}

async function validateUpdateReferences(
  deps: UsersServiceDeps,
  input: UpdateUserInput,
  executor?: DbExecutor,
): Promise<void> {
  if (input.divisionId) {
    const division = await deps.findActiveDivisionById(input.divisionId, executor);
    if (!division) {
      throw validationError("Divisi tidak ditemukan.", [
        { field: "divisionId", message: "Divisi tidak valid." },
      ]);
    }
  }
  if (input.roleId) {
    await resolveRoleId(deps.repository, input.roleId, executor);
  }
}

function needsSessionRevocation(existing: UserDto, input: UpdateUserInput): boolean {
  const roleChanged = input.roleId !== undefined && input.roleId !== existing.role.id;
  const activeChanged = input.isActive !== undefined && input.isActive !== existing.isActive;
  return roleChanged || activeChanged;
}

export function createUsersService(deps: UsersServiceDeps): UsersService {
  return {
    async listUsers(query) {
      const page = query.page ?? DEFAULT_PAGE;
      const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
      const sort = query.sort ?? "createdAt";
      const order = query.order ?? "desc";

      const result = await deps.repository.listUsers({
        q: query.q,
        roleId: query.roleId,
        divisionId: query.divisionId,
        isActive: query.isActive,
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

    async getUserById(id) {
      const user = await deps.repository.findUserById(id);
      if (!user) throw notFoundError("Pengguna tidak ditemukan.");
      return user;
    },

    async createUser(actor, input, meta) {
      await assertUniqueUsernameAndEmail(deps.repository, input.username, input.email);
      const passwordHash = await deps.hashPassword(input.password);

      try {
        const createdId = await deps.repository.runInTransaction(async (tx) => {
          const division = await deps.findActiveDivisionById(input.divisionId, tx);
          if (!division) {
            throw validationError("Divisi tidak ditemukan.", [
              { field: "divisionId", message: "Divisi tidak valid." },
            ]);
          }
          const roleId = await resolveRoleId(deps.repository, input.roleId, tx);
          const userId = await deps.repository.insertUser(
            {
              username: input.username,
              name: input.name,
              email: input.email,
              passwordHash,
              divisionId: division.id,
              roleId,
            },
            tx,
          );
          await deps.recordAudit(
            {
              actorUserId: actor.userId,
              action: "user.created",
              entityType: "user",
              entityId: userId,
              metadata: {
                username: input.username,
                email: input.email,
                roleId,
                divisionId: division.id,
              },
              ipAddress: meta.ipAddress,
              userAgent: meta.userAgent,
            },
            tx,
          );
          return userId;
        });

        const created = await deps.repository.findUserById(createdId);
        if (!created) throw notFoundError("Pengguna tidak ditemukan.");
        return created;
      } catch (error) {
        mapUserUniqueViolation(error);
      }
    },

    async updateUser(actor, id, input, meta) {
      const existing = await deps.repository.findUserById(id);
      if (!existing) throw notFoundError("Pengguna tidak ditemukan.");

      await validateUpdateReferences(deps, input);
      await assertUniqueUsernameAndEmail(deps.repository, input.username, input.email, id);
      const shouldRevoke = needsSessionRevocation(existing, input);

      try {
        await deps.repository.runInTransaction(async (tx) => {
          await validateUpdateReferences(deps, input, tx);
          await deps.repository.updateUser(id, { ...input, updatedAt: new Date() }, tx);
          if (shouldRevoke) {
            await deps.revokeAllSessions(id, tx);
          }
          await deps.recordAudit(
            {
              actorUserId: actor.userId,
              action: "user.updated",
              entityType: "user",
              entityId: id,
              metadata: { changedFields: Object.keys(input) },
              ipAddress: meta.ipAddress,
              userAgent: meta.userAgent,
            },
            tx,
          );
        });

        const updated = await deps.repository.findUserById(id);
        if (!updated) throw notFoundError("Pengguna tidak ditemukan.");
        return updated;
      } catch (error) {
        mapUserUniqueViolation(error);
      }
    },

    async deleteUser(actor, id, meta) {
      if (actor.userId === id) {
        throw new DomainError(
          ERROR_CODES.SELF_DELETE_FORBIDDEN,
          409,
          "Admin tidak dapat menghapus akun miliknya sendiri.",
        );
      }

      const existing = await deps.repository.findUserById(id);
      if (!existing) throw notFoundError("Pengguna tidak ditemukan.");

      if (await deps.hasTicketsForUser(id)) {
        throw new DomainError(
          ERROR_CODES.USER_HAS_TICKETS,
          409,
          "Pengguna tidak dapat dihapus karena masih terkait dengan tiket.",
        );
      }

      await deps.repository.runInTransaction(async (tx) => {
        await deps.repository.softDeleteUser(id, new Date(), tx);
        await deps.revokeAllSessions(id, tx);
        await deps.recordAudit(
          {
            actorUserId: actor.userId,
            action: "user.deleted",
            entityType: "user",
            entityId: id,
            metadata: { username: existing.username },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });
    },
  };
}

export const usersService: UsersService = createUsersService({
  repository: drizzleUsersRepository,
  findActiveDivisionById,
  hasTicketsForUser,
  revokeAllSessions,
  recordAudit,
  hashPassword: (password) => Bun.password.hash(password, { algorithm: "argon2id" }),
});

export async function resolveActorFromSession(rawToken: string): Promise<Actor | null> {
  const userId = await resolveSessionUserId(rawToken);
  if (!userId) return null;
  return selectActorByUserId(userId);
}

export async function hasActiveUsersInDivision(
  divisionId: string,
  executor?: DbExecutor,
): Promise<boolean> {
  return drizzleUsersRepository.hasActiveUsersInDivision(divisionId, executor);
}

export interface UserDivisionRef {
  userId: string;
  divisionId: string;
}

// Public Users lookup for historical ticket metadata; includes archived/inactive users.
export async function findUserDivisionRef(
  userId: string,
  executor?: DbExecutor,
): Promise<UserDivisionRef | null> {
  const divisionId = await findUserDivisionIdById(userId, executor);
  return divisionId ? { userId, divisionId } : null;
}

export type UserSummaryRef = UserSummaryRecord;

// Public Users lookup for historical actor/author display; includes archived/inactive users.
export async function findUsersSummaryByIds(
  userIds: readonly string[],
  executor?: DbExecutor,
): Promise<ReadonlyMap<string, UserSummaryRef>> {
  return selectUsersSummaryByIds(userIds, executor);
}

// Public Users lookup returning active Head of Division user IDs for a division.
export async function findDivisionHeadUserIds(
  divisionId: string,
  executor?: DbExecutor,
): Promise<string[]> {
  return lookupDivisionHeadUserIds(divisionId, executor);
}
