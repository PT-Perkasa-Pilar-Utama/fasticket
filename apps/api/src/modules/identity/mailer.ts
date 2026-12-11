import { connect as netConnect, type Socket } from "node:net";
import { connect as tlsConnect } from "node:tls";
import { env } from "../../shared/env";

const SMTP_TIMEOUT_MS = 5_000;
const IMPLICIT_TLS_PORT = 465;
const LOCAL_RELAY_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "mailpit"]);

export type SmtpTransportMode = "implicit-tls" | "starttls-required" | "local-plain";

export interface SmtpTransportConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  appEnv: "dev" | "test" | "staging" | "production";
}

export interface PasswordResetMailPayload {
  to: string;
  name: string;
  resetUrl: string;
  expiresMinutes: number;
}

export interface PasswordResetMailer {
  sendPasswordResetEmail(payload: PasswordResetMailPayload): Promise<void>;
}

export function isLocalRelayHost(host: string): boolean {
  return LOCAL_RELAY_HOSTS.has(host.trim().toLowerCase());
}

export function resolveSmtpTransportMode(config: SmtpTransportConfig): SmtpTransportMode {
  if (config.port === IMPLICIT_TLS_PORT) return "implicit-tls";
  const isTrustedLocalDev = config.appEnv === "dev" || config.appEnv === "test";
  if (!isTrustedLocalDev || !isLocalRelayHost(config.host)) return "starttls-required";
  if (config.user || config.pass) return "starttls-required";
  return "local-plain";
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function buildDeliveryCommands(
  payload: PasswordResetMailPayload,
  config: SmtpTransportConfig,
): string[] {
  const from = sanitizeHeaderValue(config.from);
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

  const commands: string[] = [];
  if (config.user && config.pass) {
    const authToken = Buffer.from(`\0${config.user}\0${config.pass}`).toString("base64");
    commands.push(`AUTH PLAIN ${authToken}`);
  }
  commands.push(`MAIL FROM:<${from}>`, `RCPT TO:<${to}>`, "DATA", body, "QUIT");
  return commands;
}

function readSmtpResponse(socket: Socket, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const cleanup = () => {
      clearTimeout(timer);
      socket.off("data", onData);
      socket.off("error", onError);
      socket.off("close", onClose);
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    const onClose = () => {
      cleanup();
      reject(new Error("SMTP connection closed unexpectedly"));
    };
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split("\r\n").filter(Boolean);
      const lastLine = lines.at(-1) ?? "";
      if (/^\d{3} /.test(lastLine)) {
        cleanup();
        resolve(buffer);
      }
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("SMTP delivery timed out"));
    }, timeoutMs);
    socket.on("data", onData);
    socket.once("error", onError);
    socket.once("close", onClose);
  });
}

async function sendCommand(socket: Socket, command: string): Promise<string> {
  socket.write(`${command}\r\n`);
  const response = await readSmtpResponse(socket, SMTP_TIMEOUT_MS);
  const code = Number(response.slice(0, 3));
  if (!Number.isFinite(code) || code >= 400) {
    throw new Error(`SMTP rejected command with code ${code || "unknown"}`);
  }
  return response;
}

async function openSocket(config: SmtpTransportConfig, mode: SmtpTransportMode): Promise<Socket> {
  if (mode === "implicit-tls") {
    return new Promise((resolve, reject) => {
      const sock = tlsConnect(
        { host: config.host, port: config.port, servername: config.host, rejectUnauthorized: true },
        () => resolve(sock),
      );
      sock.once("error", reject);
    });
  }
  return new Promise((resolve, reject) => {
    const sock = netConnect({ host: config.host, port: config.port }, () => resolve(sock));
    sock.once("error", reject);
  });
}

async function upgradeToStartTls(socket: Socket, host: string): Promise<Socket> {
  const ehlo = await sendCommand(socket, "EHLO fasticket.local");
  if (!/STARTTLS/i.test(ehlo)) {
    throw new Error("SMTP server does not advertise STARTTLS; refusing plaintext delivery");
  }
  await sendCommand(socket, "STARTTLS");
  return new Promise((resolve, reject) => {
    const tlsSock = tlsConnect({ socket, servername: host, rejectUnauthorized: true }, () =>
      resolve(tlsSock),
    );
    tlsSock.once("error", reject);
  });
}

export async function sendSmtpMessage(
  payload: PasswordResetMailPayload,
  config: SmtpTransportConfig = {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.SMTP_FROM,
    appEnv: env.APP_ENV,
  },
): Promise<void> {
  const mode = resolveSmtpTransportMode(config);
  let socket = await openSocket(config, mode);
  try {
    const greeting = await readSmtpResponse(socket, SMTP_TIMEOUT_MS);
    if (!greeting.startsWith("220")) {
      throw new Error("SMTP server did not send 220 greeting");
    }
    if (mode === "starttls-required") {
      socket = await upgradeToStartTls(socket, config.host);
    }
    await sendCommand(socket, "EHLO fasticket.local");
    for (const command of buildDeliveryCommands(payload, config)) {
      await sendCommand(socket, command);
    }
  } finally {
    socket.end();
  }
}

export const smtpPasswordResetMailer: PasswordResetMailer = {
  async sendPasswordResetEmail(payload) {
    if (env.IS_TEST) return;
    await sendSmtpMessage(payload);
  },
};
