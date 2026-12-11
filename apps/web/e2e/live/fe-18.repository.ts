import { hashSessionToken } from "../../../api/src/modules/identity/service";
import { queryClient as sql } from "../../../api/src/shared/db/client";

if (
  Bun.env.APP_ENV !== "test" ||
  Bun.env.DATABASE_URL !== "postgres://fasticket:local-fe01-test@127.0.0.1:55432/fasticket_fe01_e2e"
)
  throw new Error("Isolated live database required");

function required<T>(value: T | undefined): T {
  if (!value) throw new Error("Fixture seed is incomplete");
  return value;
}

async function session(userId: string) {
  const token = crypto.randomUUID();
  await sql`insert into sessions(user_id,token_hash,expires_at) values (${userId},${hashSessionToken(token)},now()+interval '1 hour')`;
  return token;
}

async function accounts() {
  const division = required(
    (await sql<{ id: string }[]>`select id from divisions where name='HR'`)[0],
  );
  const result: Record<string, { id: string; username: string; token: string }> = {};
  const marker = crypto.randomUUID().slice(0, 8);
  const passwordHash = await Bun.password.hash(crypto.randomUUID(), { algorithm: "argon2id" });
  for (const [key, name] of [
    ["admin", "Admin"],
    ["admin2", "Admin"],
    ["head", "Head of Division"],
    ["user", "User"],
  ] as const) {
    const role = required(
      (await sql<{ id: string }[]>`select id from roles where name=${name}`)[0],
    );
    const username = key + marker;
    const user = required(
      (
        await sql<
          { id: string }[]
        >`insert into users(username,name,email,password_hash,role_id,division_id) values(${username},${`Live ${key}`},${`${username}@example.test`},${passwordHash},${role.id},${division.id}) returning id`
      )[0],
    );
    result[key] = { id: user.id, username, token: await session(user.id) };
  }
  return result;
}

async function inspect(id: string) {
  const audits = await sql`select action from audit_logs where entity_id=${id}`;
  return { audits };
}

async function main() {
  console.log(
    JSON.stringify(
      Bun.argv[2] === "setup" ? { accounts: await accounts() } : await inspect(Bun.argv[3] ?? ""),
    ),
  );
  await sql.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
