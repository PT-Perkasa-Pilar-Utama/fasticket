import { DEFAULT_ROLE, ERROR_CODES, type RegisterInput, type UserDto } from "@fasticket/shared";
import type { DbExecutor } from "../../shared/db/client";
import { DomainError, getPgErrorInfo, notFoundError, validationError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { type RecordAuditInput, recordAudit } from "../audit/service";
import { type ActiveDivisionRef, findActiveDivisionById } from "../organization/service";
import { drizzleUsersRepository, type UsersRepository } from "./repository";

const PG_UNIQUE_VIOLATION = "23505";
const DUP_USERNAME_MSG = "Username already existed. Please Input Different Username";
const DUP_EMAIL_MSG = "Email already existed. Please Input Different Email";

export interface RegisterUserDeps {
  repository: UsersRepository;
  findActiveDivisionById: (id: string, tx?: DbExecutor) => Promise<ActiveDivisionRef | null>;
  recordAudit: (input: RecordAuditInput, tx?: DbExecutor) => Promise<void>;
  hashPassword: (password: string) => Promise<string>;
}

function mapRegisterUniqueViolation(error: unknown): never {
  const pgInfo = getPgErrorInfo(error);
  if (pgInfo?.code === PG_UNIQUE_VIOLATION) {
    if (pgInfo.constraint?.includes("username")) {
      throw new DomainError(ERROR_CODES.DUPLICATE_USERNAME, 409, DUP_USERNAME_MSG);
    }
    if (pgInfo.constraint?.includes("email")) {
      throw new DomainError(ERROR_CODES.DUPLICATE_EMAIL, 409, DUP_EMAIL_MSG);
    }
  }
  throw error;
}

async function resolveRegistrationReferences(
  deps: RegisterUserDeps,
  divisionId: string,
  tx: DbExecutor,
): Promise<{ divisionId: string; roleId: string }> {
  const division = await deps.findActiveDivisionById(divisionId, tx);
  if (!division) {
    throw validationError("Please select your division", [
      { field: "divisionId", message: "Please select your division" },
    ]);
  }

  const defaultRole = await deps.repository.findActiveRoleByName(DEFAULT_ROLE, tx);
  if (!defaultRole) {
    throw new DomainError(ERROR_CODES.INTERNAL_ERROR, 500, "Default role tidak tersedia.");
  }

  return { divisionId: division.id, roleId: defaultRole.id };
}

async function assertUniqueRegistrationIdentity(
  deps: RegisterUserDeps,
  input: RegisterInput,
): Promise<void> {
  if (await deps.repository.existsActiveUsername(input.username)) {
    throw new DomainError(ERROR_CODES.DUPLICATE_USERNAME, 409, DUP_USERNAME_MSG);
  }
  if (await deps.repository.existsActiveEmail(input.email)) {
    throw new DomainError(ERROR_CODES.DUPLICATE_EMAIL, 409, DUP_EMAIL_MSG);
  }
}

export function createUserRegistrar(deps: RegisterUserDeps) {
  return async function registerUser(input: RegisterInput, meta: RequestMeta): Promise<UserDto> {
    await assertUniqueRegistrationIdentity(deps, input);
    const passwordHash = await deps.hashPassword(input.password);

    try {
      const createdId = await deps.repository.runInTransaction(async (tx) => {
        // Lock active division and default role FOR SHARE inside the insert
        // transaction so concurrent division/role archival cannot commit first.
        const { divisionId, roleId } = await resolveRegistrationReferences(
          deps,
          input.divisionId,
          tx,
        );
        const userId = await deps.repository.insertUser(
          {
            username: input.username,
            name: input.name,
            email: input.email,
            passwordHash,
            divisionId,
            roleId,
          },
          tx,
        );
        await deps.recordAudit(
          {
            actorUserId: userId,
            action: "user.created",
            entityType: "user",
            entityId: userId,
            metadata: {
              source: "self_registration",
              username: input.username,
              email: input.email,
              divisionId,
              roleId,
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
      mapRegisterUniqueViolation(error);
    }
  };
}

export const registerUserWithDefaultRole = createUserRegistrar({
  repository: drizzleUsersRepository,
  findActiveDivisionById,
  recordAudit,
  hashPassword: (password) => Bun.password.hash(password, { algorithm: "argon2id" }),
});
