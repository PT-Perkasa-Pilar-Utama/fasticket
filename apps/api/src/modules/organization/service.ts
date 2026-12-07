import type { DbExecutor } from "../../shared/db/client";
import { type ActiveDivisionRef, selectActiveDivisionById } from "./divisions-repository";

export type { ActiveDivisionRef };

export async function findActiveDivisionById(
  id: string,
  executor?: DbExecutor,
): Promise<ActiveDivisionRef | null> {
  return selectActiveDivisionById(id, executor);
}
