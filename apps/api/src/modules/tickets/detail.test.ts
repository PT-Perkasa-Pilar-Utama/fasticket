import { describe, expect, it } from "bun:test";
import { ERROR_CODES, type TicketAttachmentSummary, type TicketDto } from "@fasticket/shared";
import {
  AGENT_INFRA_ID,
  ATTACHMENT_ID,
  createDetailRoutesHarness,
  DIV_INFRA_ID,
  EMAIL_TICKET_ID,
  PROJECT_TICKET_ID,
} from "./detail-test-harness";

function expectSafeAttachmentSummary(attachment: TicketAttachmentSummary | undefined): void {
  expect(attachment).toBeDefined();
  if (!attachment) {
    throw new Error("Expected attachment metadata");
  }
  expect(Object.keys(attachment).sort()).toEqual(["id", "mimeType", "originalName", "sizeBytes"]);
  expect("storageKey" in attachment).toBe(false);
  expect("sha256" in attachment).toBe(false);
}

describe("US-11 Ticket Detail & Attachment Download API", () => {
  it("returns email-creation ticket detail without project for creator User (AC-11.01)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${EMAIL_TICKET_ID}`, {
        headers: { cookie: "ft_session=user-hr" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.code).toBe("TKT-20260205-0001");
    expect(body.data.project).toBeNull();
    expect(body.data.category.name).toBe("New Email Creation");
    expect(body.data.attachments).toEqual([]);
  });

  it("returns project-issue ticket detail with project and safe attachment metadata for creator User (AC-11.02)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${PROJECT_TICKET_ID}`, {
        headers: { cookie: "ft_session=user-hr" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.code).toBe("TKT-20260205-0002");
    expect(body.data.project?.name).toBe("New JFAST");
    expect(body.data.attachmentCount).toBe(1);
    expect(body.data.attachments).toEqual([
      {
        id: ATTACHMENT_ID,
        originalName: "Error Aplikasi X.png",
        mimeType: "image/png",
        sizeBytes: 4,
      },
    ]);
    expectSafeAttachmentSummary(body.data.attachments?.[0]);
    expect(body.data.commentCount).toBe(2);
  });

  it("allows destination Head of Division to view unassigned ticket addressed to their division (AC-11.03)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const res = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${EMAIL_TICKET_ID}`, {
        headers: { cookie: "ft_session=head-infra" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: TicketDto };
    expect(body.data.destinationDivision.id).toBe(DIV_INFRA_ID);
    expect(body.data.assignee).toBeNull();
    expect(body.data.attachments).toEqual([]);
  });

  it("allows assigned Agent to view assigned ticket detail with attachment metadata and download attachment (AC-11.10)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const detailRes = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${PROJECT_TICKET_ID}`, {
        headers: { cookie: "ft_session=agent-infra" },
      }),
    );
    expect(detailRes.status).toBe(200);
    const detail = (await detailRes.json()) as { data: TicketDto };
    expect(detail.data.assignee?.id).toBe(AGENT_INFRA_ID);
    expect(detail.data.attachments).toEqual([
      {
        id: ATTACHMENT_ID,
        originalName: "Error Aplikasi X.png",
        mimeType: "image/png",
        sizeBytes: 4,
      },
    ]);
    expectSafeAttachmentSummary(detail.data.attachments?.[0]);

    const downloadRes = await testApp.handle(
      new Request(`http://localhost/api/v1/attachments/${ATTACHMENT_ID}`, {
        headers: { cookie: "ft_session=agent-infra" },
      }),
    );
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers.get("content-disposition")).toContain("attachment");
    expect(downloadRes.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("returns 404 NOT_FOUND for out-of-scope user on detail and attachment download (AC-11.01)", async () => {
    const { testApp } = createDetailRoutesHarness();
    const detailRes = await testApp.handle(
      new Request(`http://localhost/api/v1/tickets/${PROJECT_TICKET_ID}`, {
        headers: { cookie: "ft_session=other-user" },
      }),
    );
    expect(detailRes.status).toBe(404);
    const detailErr = (await detailRes.json()) as { error: { code: string } };
    expect(detailErr.error.code).toBe(ERROR_CODES.NOT_FOUND);

    const attRes = await testApp.handle(
      new Request(`http://localhost/api/v1/attachments/${ATTACHMENT_ID}`, {
        headers: { cookie: "ft_session=other-user" },
      }),
    );
    expect(attRes.status).toBe(404);
  });
});
