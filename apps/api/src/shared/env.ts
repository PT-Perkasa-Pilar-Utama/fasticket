type AppEnv = "dev" | "test" | "staging" | "production";

function readAppEnv(): AppEnv {
  const value = Bun.env.APP_ENV ?? "dev";
  if (value === "dev" || value === "test" || value === "staging" || value === "production") {
    return value;
  }
  throw new Error("APP_ENV must be one of dev, test, staging, production");
}

function readRequired(name: string, fallback?: string): string {
  const value = Bun.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function readNumber(name: string, fallback: number): number {
  const raw = Bun.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`${name} must be a number`);
  }
  return value;
}

const appEnv = readAppEnv();
const isProduction = appEnv === "production";

export const env = {
  APP_ENV: appEnv,
  IS_PRODUCTION: isProduction,
  IS_TEST: appEnv === "test",
  PORT: readNumber("PORT", 3000),
  DATABASE_URL: readRequired(
    "DATABASE_URL",
    isProduction ? undefined : "postgres://fasticket:fasticket@localhost:5433/fasticket",
  ),
  SESSION_TTL_DAYS: readNumber("SESSION_TTL_DAYS", 7),
  PASSWORD_RESET_TTL_MINUTES: readNumber("PASSWORD_RESET_TTL_MINUTES", 30),
  SESSION_COOKIE_SECURE: Bun.env.SESSION_COOKIE_SECURE === "true" || isProduction,
  CORS_ORIGINS: (Bun.env.CORS_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  APP_URL: Bun.env.APP_URL ?? "http://localhost:5173",
  TRUST_PROXY: Bun.env.TRUST_PROXY === "true",
  UPLOAD_DIR: Bun.env.UPLOAD_DIR ?? "./.uploads",
  RESET_STATE_TOKEN: Bun.env.RESET_STATE_TOKEN ?? "",
  SMTP_HOST: Bun.env.SMTP_HOST ?? "localhost",
  SMTP_PORT: readNumber("SMTP_PORT", 1025),
  SMTP_USER: Bun.env.SMTP_USER ?? "",
  SMTP_PASS: Bun.env.SMTP_PASS ?? "",
  SMTP_FROM: Bun.env.SMTP_FROM ?? "no-reply@fasticket.local",
  RESET_STATE_ENABLED: appEnv !== "production",
} as const;
