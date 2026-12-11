import { hashSessionToken } from "../../../api/src/modules/identity/service";
import { queryClient as sql } from "../../../api/src/shared/db/client";

if (
  Bun.env.APP_ENV !== "test" ||
  Bun.env.DATABASE_URL !== "postgres://fasticket:local-fe01-test@127.0.0.1:55432/fasticket_fe01_e2e"
)
  throw new Error("Isolated live database required");

async function setup() {
  const marker = crypto.randomUUID().slice(0, 8);
  const username = `reset${marker}`;
  const email = `${username}@example.test`;
  const password = "OldPassword123!";
  const hash = await Bun.password.hash(password, { algorithm: "argon2id" });
  const [user] = await sql<{ id: string }[]>`
    insert into users(username,name,email,password_hash,role_id,division_id)
    select ${username},'Live Reset',${email},${hash},r.id,d.id
    from roles r, divisions d where r.name='User' and d.name='HR' returning id`;
  if (!user) throw new Error("Fixture seed is incomplete");
  return { id: user.id, username, email, password };
}

async function token(userId: string, kind: string) {
  const raw = crypto.randomUUID() + crypto.randomUUID();
  const minutes = kind === "expired" ? -1 : 30;
  await sql`insert into password_reset_tokens(user_id,token_hash,expires_at)
    values(${userId},${hashSessionToken(raw)},now()+make_interval(mins => ${minutes}))`;
  return { token: raw };
}

async function inspect(userId: string) {
  const tokens = await sql`select id from password_reset_tokens where user_id=${userId}`;
  const audits = await sql<{ action: string }[]>`
    select action from audit_logs where entity_id=${userId}`;
  return { tokens: tokens.length, actions: audits.map((row) => row.action) };
}

const [command, id = "", kind = ""] = Bun.argv.slice(2);
const result =
  command === "setup"
    ? await setup()
    : command === "token"
      ? await token(id, kind)
      : await inspect(id);
console.log(JSON.stringify(result));
await sql.end();
