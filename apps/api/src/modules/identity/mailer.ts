import { env } from "../../shared/env";

const SMTP_TIMEOUT_MS = 5_000;

export interface PasswordResetMailPayload {
  to: string;
  name: string;
  resetUrl: string;
  expiresMinutes: number;
}

export interface PasswordResetMailer {
  sendPasswordResetEmail(payload: PasswordResetMailPayload): Promise<void>;
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function buildSmtpCommands(payload: PasswordResetMailPayload): string[] {
  const from = sanitizeHeaderValue(env.SMTP_FROM);
  const to = sanitizeHeaderValue(payload.to);
  const safeName = sanitizeHeaderValue(payload.name);
  const body = [
    `From: FasTicket <${from}>`,
    `To: ${to}`,
    "Subject: Reset Password FasTicket",
    "Content-Type: text/plain; charset=utf-8",
    "",
    `Halo ${safeName},`,
    "",
    "Kami menerima permintaan reset password untuk akun FasTicket Anda.",
    `Gunakan tautan berikut dalam ${payload.expiresMinutes} menit:`,
    payload.resetUrl,
    "",
    "Jika Anda tidak meminta reset password, abaikan email ini.",
    ".",
  ].join("\r\n");

  const commands = ["EHLO fasticket.local"];
  if (env.SMTP_USER && env.SMTP_PASS) {
    const authToken = Buffer.from(`\0${env.SMTP_USER}\0${env.SMTP_PASS}`).toString("base64");
    commands.push(`AUTH PLAIN ${authToken}`);
  }
  commands.push(`MAIL FROM:<${from}>`, `RCPT TO:<${to}>`, "DATA", body, "QUIT");
  return commands;
}

async function sendSmtpMessage(payload: PasswordResetMailPayload): Promise<void> {
  const commands = buildSmtpCommands(payload);
  let stepIndex = 0;

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve();
    };

    const timer = setTimeout(() => finish(new Error("SMTP delivery timed out")), SMTP_TIMEOUT_MS);

    Bun.connect({
      hostname: env.SMTP_HOST,
      port: env.SMTP_PORT,
      socket: {
        data(socket, chunk) {
          const response = Buffer.from(chunk).toString("utf8");
          const code = Number(response.slice(0, 3));
          if (!Number.isFinite(code) || code >= 400) {
            socket.end();
            finish(new Error(`SMTP rejected command with code ${code || "unknown"}`));
            return;
          }
          if (stepIndex < commands.length) {
            socket.write(`${commands[stepIndex]}\r\n`);
            stepIndex += 1;
          } else {
            socket.end();
            finish();
          }
        },
        close() {
          finish();
        },
        error(_socket, error) {
          finish(error);
        },
      },
    }).catch((error: unknown) => {
      finish(error instanceof Error ? error : new Error(String(error)));
    });
  });
}

export const smtpPasswordResetMailer: PasswordResetMailer = {
  async sendPasswordResetEmail(payload) {
    if (env.IS_TEST) return;
    await sendSmtpMessage(payload);
  },
};
