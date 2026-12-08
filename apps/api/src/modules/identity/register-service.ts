import type { RegisterInput, UserDto } from "@fasticket/shared";
import { rateLimitedError } from "../../shared/errors";
import type { RequestMeta } from "../../shared/http";
import { defaultRateLimiter, type RateLimiter } from "../../shared/rate-limit";
import { registerUserWithDefaultRole } from "../users/registration";

const REGISTER_MAX_PER_HOUR = 5;
const ONE_HOUR_MS = 60 * 60 * 1000;

export interface RegistrationServiceDeps {
  registerUser: (input: RegisterInput, meta: RequestMeta) => Promise<UserDto>;
  rateLimiter: RateLimiter;
}

export interface RegistrationService {
  register(input: RegisterInput, meta: RequestMeta): Promise<UserDto>;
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
  };
}

export const registrationService: RegistrationService = createRegistrationService({
  registerUser: registerUserWithDefaultRole,
  rateLimiter: defaultRateLimiter,
});
