import type { DbExecutor } from "../../shared/db/client";
import { drizzleTicketsRepository } from "./repository";

export async function hasTicketsForUser(userId: string, executor?: DbExecutor): Promise<boolean> {
  return drizzleTicketsRepository.hasTicketsForUser(userId, executor);
}

export async function hasActiveTicketsForProject(
  projectId: string,
  executor?: DbExecutor,
): Promise<boolean> {
  return drizzleTicketsRepository.hasActiveTicketsForProject(projectId, executor);
}

export async function hasActiveTicketsForCategory(
  categoryId: string,
  executor?: DbExecutor,
): Promise<boolean> {
  return drizzleTicketsRepository.hasActiveTicketsForCategory(categoryId, executor);
}
