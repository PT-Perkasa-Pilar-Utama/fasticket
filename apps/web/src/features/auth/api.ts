import type { LoginInput, RegisterInput } from "@fasticket/shared";
import { contractClient, type Endpoint } from "../../lib/client";
import { readError } from "../../lib/response-errors";

export { getOptions } from "../../lib/resources";

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: { id: string; name: string };
  division: { id: string; name: string };
}

export interface LoginResult {
  user: AuthUser;
  permissions: string[];
}

type AuthRoutes = {
  api: {
    v1: {
      auth: {
        login: { post: Endpoint<LoginInput, { data: LoginResult }> };
        register: { post: Endpoint<RegisterInput, { data: AuthUser }> };
      };
    };
  };
};

const auth = () => contractClient<AuthRoutes>().api.v1.auth;

function payload<T>(result: { data: T | null | undefined; error: unknown }): T {
  if (result.error) throw readError(result.error);
  if (result.data === null || result.data === undefined) {
    throw new Error("Respons layanan tidak valid.");
  }
  return result.data;
}

export async function login(input: LoginInput): Promise<LoginResult> {
  return payload(await auth().login.post(input)).data;
}

export async function register(input: RegisterInput): Promise<AuthUser> {
  return payload(await auth().register.post(input)).data;
}
