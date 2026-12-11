import { describe, expect, it } from "bun:test";
import { createServer } from "node:net";
import { resolveSmtpTransportMode, sendSmtpMessage } from "./mailer";

describe("SMTP transport TLS policy (BE-S1-24, SEC-12)", () => {
  it("selects implicit TLS on port 465, STARTTLS for non-local/production/authenticated relays, and local-plain only for dev Mailpit", () => {
    expect(
      resolveSmtpTransportMode({
        host: "smtp.example.com",
        port: 465,
        user: "u",
        pass: "p",
        from: "no-reply@example.com",
        isProduction: true,
      }),
    ).toBe("implicit-tls");

    expect(
      resolveSmtpTransportMode({
        host: "smtp.example.com",
        port: 587,
        user: "",
        pass: "",
        from: "no-reply@example.com",
        isProduction: false,
      }),
    ).toBe("starttls-required");

    expect(
      resolveSmtpTransportMode({
        host: "localhost",
        port: 1025,
        user: "",
        pass: "",
        from: "no-reply@fasticket.local",
        isProduction: true,
      }),
    ).toBe("starttls-required");

    expect(
      resolveSmtpTransportMode({
        host: "localhost",
        port: 1025,
        user: "smtp-user",
        pass: "smtp-pass",
        from: "no-reply@fasticket.local",
        isProduction: false,
      }),
    ).toBe("starttls-required");

    expect(
      resolveSmtpTransportMode({
        host: "localhost",
        port: 1025,
        user: "",
        pass: "",
        from: "no-reply@fasticket.local",
        isProduction: false,
      }),
    ).toBe("local-plain");
  });

  it("aborts before sending credentials or reset token when STARTTLS is required but not advertised", async () => {
    const receivedCommands: string[] = [];
    const server = createServer((socket) => {
      socket.write("220 fake-smtp.local ESMTP\r\n");
      socket.on("data", (chunk) => {
        const line = chunk.toString("utf8").trim();
        receivedCommands.push(line);
        if (line.startsWith("EHLO")) {
          socket.write("250 fake-smtp.local\r\n");
        }
      });
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;

    try {
      await expect(
        sendSmtpMessage(
          {
            to: "budi@fasticket.local",
            name: "Budi",
            resetUrl: "https://app.example.com/reset-password?token=secret-raw-token",
            expiresMinutes: 30,
          },
          {
            host: "127.0.0.1",
            port,
            user: "smtp-user",
            pass: "smtp-secret-pass",
            from: "no-reply@fasticket.local",
            isProduction: false,
          },
        ),
      ).rejects.toThrow("STARTTLS");

      expect(receivedCommands.join("\n")).not.toContain("AUTH PLAIN");
      expect(receivedCommands.join("\n")).not.toContain("secret-raw-token");
    } finally {
      server.close();
    }
  });
});
