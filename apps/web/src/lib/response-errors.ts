import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

const Envelope = Type.Object({
  error: Type.Object({
    code: Type.String(),
    message: Type.String(),
    fields: Type.Optional(
      Type.Array(Type.Object({ field: Type.String(), message: Type.String() })),
    ),
  }),
});
export class RequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly fields: { field: string; message: string }[] = [],
  ) {
    super(message);
  }
}
export function responseFields(error: unknown): Record<string, string> {
  if (!(error instanceof RequestError)) return {};
  return Object.fromEntries(error.fields.map((field) => [field.field, field.message]));
}
export function readError(error: unknown): RequestError {
  if (typeof error !== "object" || error === null || !("value" in error))
    return new RequestError("Layanan belum tersedia. Silakan coba lagi.", "UNAVAILABLE");
  if (!Value.Check(Envelope, error.value))
    return new RequestError("Layanan belum tersedia. Silakan coba lagi.", "UNAVAILABLE");
  return new RequestError(
    error.value.error.message,
    error.value.error.code,
    error.value.error.fields,
  );
}
