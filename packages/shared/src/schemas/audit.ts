import { type Static, Type } from "@sinclair/typebox";
import { IsoDateStringSchema, SortOrderSchema, UuidStringSchema } from "./common";

export const AUDIT_DEFAULT_PAGE_SIZE = 50;
export const AUDIT_MAX_PAGE_SIZE = 200;

export const AuditActorRefSchema = Type.Object({
  id: UuidStringSchema,
  name: Type.String(),
  username: Type.String(),
});

export const AuditLogDtoSchema = Type.Object({
  id: UuidStringSchema,
  actor: Type.Union([AuditActorRefSchema, Type.Null()]),
  action: Type.String(),
  entityType: Type.String(),
  entityId: Type.Union([UuidStringSchema, Type.Null()]),
  metadata: Type.Union([Type.Record(Type.String(), Type.Unknown()), Type.Null()]),
  ipAddress: Type.Union([Type.String(), Type.Null()]),
  userAgent: Type.Union([Type.String(), Type.Null()]),
  createdAt: Type.String(),
});
export type AuditLogDto = Static<typeof AuditLogDtoSchema>;

export const ListAuditQuerySchema = Type.Object(
  {
    from: Type.Optional(IsoDateStringSchema),
    to: Type.Optional(IsoDateStringSchema),
    actorId: Type.Optional(UuidStringSchema),
    action: Type.Optional(Type.String({ minLength: 1, maxLength: 80 })),
    entityType: Type.Optional(Type.String({ minLength: 1, maxLength: 40 })),
    entityId: Type.Optional(UuidStringSchema),
    page: Type.Optional(Type.Integer({ minimum: 1 })),
    pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: AUDIT_MAX_PAGE_SIZE })),
    order: Type.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);
export type ListAuditQuery = Static<typeof ListAuditQuerySchema>;
