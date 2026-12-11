import type { PendingRange } from "@fasticket/shared";

export interface PendingForm {
  estimate: string;
  range: PendingRange;
  reason: string;
}
export interface PendingInput {
  estimate: number;
  range: PendingRange;
  reason: string;
}
export type PendingErrors = Partial<Record<"estimate" | "reason", string>>;

export const EMPTY_FORM: PendingForm = { estimate: "", range: "Hours", reason: "" };

export function parsePending(form: PendingForm): { errors: PendingErrors; input?: PendingInput } {
  const errors: PendingErrors = {};
  const estimate = Number(form.estimate);
  const reason = form.reason.trim();
  if (!/^\d+$/.test(form.estimate) || estimate < 1)
    errors.estimate = "Estimasi harus bilangan bulat positif.";
  if (reason.length < 3 || reason.length > 1000)
    errors.reason = "Alasan harus 3 sampai 1000 karakter.";
  if (errors.estimate || errors.reason) return { errors };
  return { errors, input: { estimate, range: form.range, reason } };
}
