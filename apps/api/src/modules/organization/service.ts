import type { DbExecutor } from "../../shared/db/client";
import { type ActiveCategoryRef, selectActiveCategoryById } from "./categories-repository";
import {
  type ActiveDivisionRef,
  selectActiveDivisionById,
  selectActiveDivisionOptions,
} from "./divisions-repository";
import { drizzleProjectsRepository } from "./projects-repository";

export type { ActiveCategoryRef, ActiveDivisionRef };

export interface ActiveEntityRef {
  id: string;
  name: string;
}

export async function findActiveDivisionById(
  id: string,
  executor?: DbExecutor,
): Promise<ActiveDivisionRef | null> {
  return selectActiveDivisionById(id, executor);
}

export async function listActiveDivisionOptions(
  executor?: DbExecutor,
): Promise<ActiveDivisionRef[]> {
  return selectActiveDivisionOptions(executor);
}

export async function findActiveCategoryById(
  id: string,
  executor?: DbExecutor,
): Promise<ActiveCategoryRef | null> {
  return selectActiveCategoryById(id, executor);
}

export async function findActiveProjectById(
  id: string,
  executor?: DbExecutor,
): Promise<ActiveEntityRef | null> {
  const project = await drizzleProjectsRepository.findProjectById(id, executor);
  return project ? { id: project.id, name: project.name } : null;
}
