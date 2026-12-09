import type { DbExecutor } from "../../shared/db/client";
import { type ActiveCategoryRef, selectActiveCategoryById } from "./categories-repository";
import {
  type ActiveDivisionRef,
  selectActiveDivisionById,
  selectActiveDivisionOptions,
} from "./divisions-repository";

export type { ActiveCategoryRef, ActiveDivisionRef };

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
