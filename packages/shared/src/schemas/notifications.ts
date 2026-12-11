import { type Static, Type } from "@sinclair/typebox";
import { UuidStringSchema } from "./common";

export const NOTIFICATION_TYPES = [
  "ticket_created",
  "ticket_assigned",
  "ticket_pending",
  "ticket_fixed",
  "ticket_done",
  "ticket_reopened",
] as const;

export const NotificationTypeSchema = Type.Union([
  Type.Literal("ticket_created"),
  Type.Literal("ticket_assigned"),
  Type.Literal("ticket_pending"),
  Type.Literal("ticket_fixed"),
  Type.Literal("ticket_done"),
  Type.Literal("ticket_reopened"),
]);

export type NotificationType = Static<typeof NotificationTypeSchema>;

export const NotificationDtoSchema = Type.Object({
  id: UuidStringSchema,
  type: NotificationTypeSchema,
  title: Type.String(),
  body: Type.Union([Type.String(), Type.Null()]),
  ticketId: Type.Union([UuidStringSchema, Type.Null()]),
  ticketCode: Type.Union([Type.String(), Type.Null()]),
  readAt: Type.Union([Type.String(), Type.Null()]),
  createdAt: Type.String(),
});

export type NotificationDto = Static<typeof NotificationDtoSchema>;

export const ListNotificationsQuerySchema = Type.Object(
  {
    page: Type.Optional(Type.Integer({ minimum: 1 })),
    pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: 100 })),
    unreadOnly: Type.Optional(Type.Boolean()),
  },
  { additionalProperties: false },
);

export type ListNotificationsQuery = Static<typeof ListNotificationsQuerySchema>;
