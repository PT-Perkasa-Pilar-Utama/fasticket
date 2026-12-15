import type { DbExecutor } from "../../shared/db/client";
import {
  type ActiveCategoryRef,
  selectActiveCategoryById,
  selectActiveCategoryOptionsPage,
  selectCategoriesByIds,
} from "./categories-repository";
import {
  type ActiveDivisionRef,
  selectActiveDivisionById,
  selectActiveDivisionOptions,
  selectActiveDivisionOptionsPage,
  selectDivisionsByIds,
} from "./divisions-repository";
import {
  selectActiveProjectById,
  selectActiveProjectOptionsPage,
  selectProjectsByIds,
} from "./projects-repository";

export type { ActiveCategoryRef, ActiveDivisionRef };

export interface ActiveEntityRef {
  id: string;
  name: string;
}

export interface PaginatedActiveOptions {
  items: ActiveEntityRef[];
  total: number;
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

export async function listActiveDivisionOptionsPage(
  page: number,
  pageSize: number,
  executor?: DbExecutor,
): Promise<PaginatedActiveOptions> {
  return selectActiveDivisionOptionsPage(page, pageSize, executor);
}

export async function findDivisionsByIds(
  ids: readonly string[],
  executor?: DbExecutor,
): Promise<Map<string, ActiveEntityRef>> {
  const rows = await selectDivisionsByIds(ids, executor);
  return new Map(rows.map((row) => [row.id, row]));
}

export async function findActiveCategoryById(
  id: string,
  executor?: DbExecutor,
): Promise<ActiveCategoryRef | null> {
  return selectActiveCategoryById(id, executor);
}

export async function listActiveCategoryOptionsPage(
  page: number,
  pageSize: number,
  executor?: DbExecutor,
): Promise<PaginatedActiveOptions> {
  return selectActiveCategoryOptionsPage(page, pageSize, executor);
}

export async function findCategoriesByIds(
  ids: readonly string[],
  executor?: DbExecutor,
): Promise<Map<string, ActiveEntityRef>> {
  const rows = await selectCategoriesByIds(ids, executor);
  return new Map(rows.map((row) => [row.id, row]));
}

export async function findActiveProjectById(
  id: string,
  executor?: DbExecutor,
): Promise<ActiveEntityRef | null> {
  return selectActiveProjectById(id, executor);
}

export async function listActiveProjectOptionsPage(
  page: number,
  pageSize: number,
  executor?: DbExecutor,
): Promise<PaginatedActiveOptions> {
  return selectActiveProjectOptionsPage(page, pageSize, executor);
}

export async function findProjectsByIds(
  ids: readonly string[],
  executor?: DbExecutor,
): Promise<Map<string, ActiveEntityRef>> {
  const rows = await selectProjectsByIds(ids, executor);
  return new Map(rows.map((row) => [row.id, row]));
}
