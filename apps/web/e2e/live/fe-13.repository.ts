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

async function code() {
  const day = new Date().toISOString().slice(0, 10);
  const row = required(
    (
      await sql<
        { last_number: number }[]
      >`insert into ticket_code_counters(day,last_number) values(${day},1) on conflict(day) do update set last_number=ticket_code_counters.last_number+1 returning last_number`
    )[0],
  );
  return `TKT-${day.replace(/-/g, "")}-${String(row.last_number).padStart(4, "0")}`;
}

async function references() {
  const division = required(
    (await sql<{ id: string }[]>`select id from divisions where name='Infrastructure'`)[0],
  );
  const other = required(
    (await sql<{ id: string }[]>`select id from divisions where name='HR'`)[0],
  );
  const category = required(
    (await sql<{ id: string }[]>`select id from categories where name='Project Issue'`)[0],
  );
  return { division: division.id, other: other.id, category: category.id };
}

type Refs = Awaited<ReturnType<typeof references>>;
type Accounts = Record<string, { id: string; token: string }>;

async function stripHeadUserRead(headRoleId: string) {
  const [col] = await sql<{ column_name: string }[]>`
    select column_name from information_schema.columns
    where table_schema = 'public' and table_name = 'permissions'
      and column_name in ('key', 'code', 'name')
    limit 1
  `;
  if (!col) return;
  await sql`
    delete from role_permissions
    where role_id = ${headRoleId}
      and permission_id in (
        select id from permissions where ${sql(col.column_name)} = 'user.read'
      )
  `;
}

async function accounts(ref: Refs) {
  const result: Accounts = {};
  const marker = crypto.randomUUID().slice(0, 8);
  const passwordHash = await Bun.password.hash(crypto.randomUUID(), { algorithm: "argon2id" });
  for (const [key, name, division, displayName] of [
    ["admin", "Admin", ref.other, "Live Admin"],
    ["head", "Head of Division", ref.division, "Live Head"],
    ["agent", "Agent", ref.division, "Live Agent A"],
    ["agent2", "Agent", ref.division, "Live Agent B"],
    ["foreign", "Agent", ref.other, "Live Foreign Agent"],
    ["user", "User", ref.other, "Live User"],
    ["outsider", "Head of Division", ref.other, "Live Outsider Head"],
  ] as const) {
    const role = required(
      (await sql<{ id: string }[]>`select id from roles where name=${name}`)[0],
    );
    if (name === "Head of Division") {
      await stripHeadUserRead(role.id);
    }
    const username = key + marker;
    const user = required(
      (
        await sql<
          { id: string }[]
        >`insert into users(username,name,email,password_hash,role_id,division_id) values(${username},${displayName},${`${username}@example.test`},${passwordHash},${role.id},${division}) returning id`
      )[0],
    );
    result[key] = { id: user.id, token: await session(user.id) };
  }
  return result;
}

async function setup() {
  const ref = await references();
  const users = await accounts(ref);
  const owner = required(users.user);
  const ticket = required(
    (
      await sql<
        { id: string; code: string }[]
      >`insert into tickets(ticket_code,title,description,category_id,destination_division_id,created_by_id,status,acknowledged_at) values(${await code()},'Live assignment issue','Real API assignment body',${ref.category},${ref.division},${owner.id},'Acknowledged',now()) returning id,ticket_code as code`
    )[0],
  );
  return { accounts: users, ticket };
}

async function inspect(id: string) {
  const [ticket] = await sql`select status,assignee_id from tickets where id=${id}`;
  const audits = await sql`select action from audit_logs where entity_id=${id}`;
  const notices = await sql`select user_id,type from notifications where ticket_id=${id}`;
  return { ticket, audits, notices };
}

async function main() {
  console.log(
    JSON.stringify(Bun.argv[2] === "setup" ? await setup() : await inspect(Bun.argv[3] ?? "")),
  );
  await sql.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
