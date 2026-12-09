import type { RegisterInput, UserDto } from "@fasticket/shared";
import { rateLimitedError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { defaultRateLimiter, type RateLimiter } from "../../shared/rate-limit";
import { type ActiveDivisionRef, listActiveDivisionOptions } from "../organization/service";
import { registerUserWithDefaultRole } from "../users/registration";

const REGISTER_MAX_PER_HOUR = 5;
const ONE_HOUR_MS = 60 * 60 * 1000;
const REGISTER_DIVISIONS_MAX_PER_MINUTE = 60;
const ONE_MINUTE_MS = 60 * 1000;

export interface RegistrationServiceDeps {
  registerUser: (input: RegisterInput, meta: RequestMeta) => Promise<UserDto>;
  listActiveDivisionOptions: () => Promise<ActiveDivisionRef[]>;
  rateLimiter: RateLimiter;
}

export interface RegistrationService {
  register(input: RegisterInput, meta: RequestMeta): Promise<UserDto>;
  listDivisions(meta: RequestMeta): Promise<ActiveDivisionRef[]>;
}

export function createRegistrationService(deps: RegistrationServiceDeps): RegistrationService {
  return {
    async register(input, meta) {
      const ipKey = `register:${meta.ipAddress ?? "local"}`;
      const limit = deps.rateLimiter.consume(ipKey, REGISTER_MAX_PER_HOUR, ONE_HOUR_MS);
      if (!limit.allowed) {
        throw rateLimitedError(limit.retryAfterSeconds);
      }
      return deps.registerUser(input, meta);
    },

    async listDivisions(meta) {
      const ipKey = `register-divisions:${meta.ipAddress ?? "local"}`;
      const limit = deps.rateLimiter.consume(
        ipKey,
        REGISTER_DIVISIONS_MAX_PER_MINUTE,
        ONE_MINUTE_MS,
      );
      if (!limit.allowed) {
        throw rateLimitedError(limit.retryAfterSeconds);
      }
      const items = await deps.listActiveDivisionOptions();
      return items.map((item) => ({ id: item.id, name: item.name }));
    },
  };
}

export const registrationService: RegistrationService = createRegistrationService({
  registerUser: registerUserWithDefaultRole,
  listActiveDivisionOptions,
  rateLimiter: defaultRateLimiter,
});
