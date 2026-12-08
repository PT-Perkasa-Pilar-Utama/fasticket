import { describe, expect, it } from "vitest";
import { attachmentError, validateAttachments } from "./attachments";

describe("ticket attachments", () => {
  it("accepts optional attachments (AC-08.02)", async () => {
    expect(await validateAttachments([])).toBeUndefined();
  });
  it("accepts incremental JPG and PNG files (AC-08.05)", async () => {
    expect(
      await validateAttachments([
        new File([new Uint8Array([255, 216, 255, 0])], "issue.jpg", { type: "image/jpeg" }),
        new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], "issue.png", {
          type: "image/png",
        }),
      ]),
    ).toBeUndefined();
  });
  it("rejects renamed files with invalid contents (AC-08.08)", async () => {
    expect(
      await validateAttachments([new File(["document"], "issue.png", { type: "image/png" })]),
    ).toBe(attachmentError);
  });
  it("rejects unsupported extensions (AC-08.08)", async () => {
    expect(
      await validateAttachments([
        new File(["document"], "issue.docx", { type: "application/octet-stream" }),
      ]),
    ).toBe(attachmentError);
  });
  it("rejects aggregate size over 10 MB (AC-08.09)", async () => {
    expect(
      await validateAttachments([
        new File([new Uint8Array(6 * 1024 * 1024)], "one.png", { type: "image/png" }),
        new File([new Uint8Array(5 * 1024 * 1024)], "two.png", { type: "image/png" }),
      ]),
    ).toBe(attachmentError);
  });
});
