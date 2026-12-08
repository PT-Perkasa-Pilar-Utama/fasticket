import type { NotificationDto, NotificationType, PaginationMeta } from "@fasticket/shared";
import type { Actor } from "../../shared/auth";
import type { DbExecutor } from "../../shared/db/client";
import { notFoundError } from "../../shared/errors";
import { findTicketCodesByIds } from "../tickets/lookups";
import {
  insertNotifications,
  type NotificationInsertRow,
  type NotificationRecord,
  type NotificationsRepository,
  notificationsRepository,
} from "./repository";

export type { NotificationInsertRow };

export async function notifyUsers(
  rows: readonly NotificationInsertRow[],
  executor?: DbExecutor,
): Promise<void> {
  await insertNotifications(rows, executor);
}

export interface ListNotificationsInput {
  page?: number;
  pageSize?: number;
  unreadOnly?: boolean;
}

export interface ListNotificationsResult {
  data: NotificationDto[];
  meta: PaginationMeta;
}

export interface NotificationsServiceDeps {
  repo: NotificationsRepository;
  findTicketCodes: (ticketIds: readonly string[]) => Promise<ReadonlyMap<string, string>>;
  now?: () => Date;
}

export interface NotificationsService {
  list(actor: Actor, input: ListNotificationsInput): Promise<ListNotificationsResult>;
  unreadCount(actor: Actor): Promise<{ count: number }>;
  markAllRead(actor: Actor): Promise<{ updated: number }>;
  markRead(actor: Actor, id: string): Promise<NotificationDto>;
}

const DEFAULT_PAGE_SIZE = 20;

function toNotificationDto(
  row: NotificationRecord,
  ticketCodes: ReadonlyMap<string, string>,
): NotificationDto {
  return {
    id: row.id,
    type: row.type as NotificationType,
    title: row.title,
    body: row.body,
    ticketId: row.ticketId,
    ticketCode: row.ticketId ? (ticketCodes.get(row.ticketId) ?? null) : null,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createNotificationsService(deps: NotificationsServiceDeps): NotificationsService {
  const now = deps.now ?? (() => new Date());

  return {
    async list(actor, input): Promise<ListNotificationsResult> {
      const page = input.page ?? 1;
      const pageSize = input.pageSize ?? DEFAULT_PAGE_SIZE;
      const unreadOnly = input.unreadOnly ?? false;

      const { items, total } = await deps.repo.listByUser({
        userId: actor.userId,
        unreadOnly,
        page,
        pageSize,
      });

      const ticketIds = items
        .map((item) => item.ticketId)
        .filter((ticketId): ticketId is string => ticketId !== null);
      const ticketCodes = await deps.findTicketCodes(ticketIds);

      return {
        data: items.map((item) => toNotificationDto(item, ticketCodes)),
        meta: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    },

    async unreadCount(actor): Promise<{ count: number }> {
      const count = await deps.repo.countUnreadByUser(actor.userId);
      return { count };
    },

    async markAllRead(actor): Promise<{ updated: number }> {
      const updated = await deps.repo.markAllReadByUser(actor.userId, now());
      return { updated };
    },

    async markRead(actor, id): Promise<NotificationDto> {
      const existing = await deps.repo.findByIdForUser(id, actor.userId);
      if (!existing) {
        throw notFoundError("Notification not found");
      }

      const updated =
        existing.readAt === null
          ? ((await deps.repo.markOneReadIfUnread(id, actor.userId, now())) ?? existing)
          : existing;

      const ticketCodes = updated.ticketId
        ? await deps.findTicketCodes([updated.ticketId])
        : new Map<string, string>();
      return toNotificationDto(updated, ticketCodes);
    },
  };
}

export const notificationsService = createNotificationsService({
  repo: notificationsRepository,
  findTicketCodes: findTicketCodesByIds,
});
