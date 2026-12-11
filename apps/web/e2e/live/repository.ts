import { mkdir } from "node:fs/promises";
import { hashSessionToken } from "../../../api/src/modules/identity/service";
import { queryClient as sql } from "../../../api/src/shared/db/client";

const expected = "postgres://fasticket:local-fe01-test@127.0.0.1:55432/fasticket_fe01_e2e";
if (Bun.env.APP_ENV !== "test" || Bun.env.DATABASE_URL !== expected) {
  throw new Error("Live FE fixtures require the isolated fasticket_fe01_e2e database");
}
function required<T>(value: T | undefined): T {
  if (!value) throw new Error("Run migrations and the development seed first");
  return value;
}
async function issueSession(userId: string): Promise<string> {
  const token = crypto.randomUUID();
  await sql`insert into sessions (user_id, token_hash, expires_at) values (${userId}, ${hashSessionToken(token)}, now() + interval '1 hour')`;
  return token;
}
async function setup() {
  const admin = required(
    (
      await sql<
        { id: string; division_id: string; email: string }[]
      >`select id, division_id, email from users where username='admin'`
    )[0],
  );
  const role = required(
    (await sql<{ id: string }[]>`select id from roles where name='User' and deleted_at is null`)[0],
  );
  const passwordHash = await Bun.password.hash("Password123!", { algorithm: "argon2id" });
  const ids: string[] = [];
  for (let i = 1; i <= 104; i++) {
    const suffix = String(i).padStart(3, "0");
    const row = required(
      (
        await sql<
          { id: string }[]
        >`insert into users (username,name,email,password_hash,division_id,role_id,created_at) values (${`fixture${suffix}`}, ${`Fixture ${suffix}`}, ${`fixture${suffix}@example.test`}, ${passwordHash}, ${admin.division_id}, ${role.id}, ${new Date(Date.UTC(2026, 10, 1, 0, 0, i)).toISOString()}) returning id`
      )[0],
    );
    ids.push(row.id);
  }
  const creator = required(ids[0]);
  const assignee = required(ids[1]);
  const category = required((await sql<{ id: string }[]>`select id from categories limit 1`)[0]);
  await sql`insert into tickets (ticket_code,title,description,category_id,destination_division_id,created_by_id,assignee_id) values ('TKT-20261208-9900','Live deletion guard','Seeded relation for AC-01.14',${category.id},${admin.division_id},${creator},${assignee})`;
  const state = {
    adminId: admin.id,
    adminEmail: admin.email,
    adminToken: await issueSession(admin.id),
    userId: creator,
    userToken: await issueSession(creator),
  };
  await mkdir("apps/web/test-results", { recursive: true });
  await Bun.write("apps/web/test-results/live-state.json", JSON.stringify(state));
  console.log("Prepared 105 users and PostgreSQL-backed test sessions");
}
async function inspect(id: string) {
  const row = required(
    (
      await sql<
        {
          id: string;
          username: string;
          name: string;
          email: string;
          role: string;
          division: string;
          is_active: boolean;
          deleted_at: Date | null;
          password_hash: string;
        }[]
      >`select u.id,u.username,u.name,u.email,r.name as role,d.name as division,u.is_active,u.deleted_at,u.password_hash from users u join roles r on r.id=u.role_id join divisions d on d.id=u.division_id where u.id=${id}`
    )[0],
  );
  const audits = await sql<
    { action: string }[]
  >`select action from audit_logs where entity_id=${id} order by created_at`;
  const sessionCount = required(
    (
      await sql<
        { count: number }[]
      >`select count(*)::int as count from sessions where user_id=${id}`
    )[0],
  ).count;
  const { password_hash, ...record } = row;
  console.log(
    JSON.stringify({
      ...record,
      passwordValid: await Bun.password.verify("Password123!", password_hash),
      audits: audits.map((a) => a.action),
      sessionCount,
    }),
  );
}
try {
  const [command, id] = Bun.argv.slice(2);
  if (command === "setup") await setup();
  else if (command === "link-project" && id)
    await sql`update tickets set project_id=${id} where ticket_code='TKT-20261208-9900'`;
  else if (command === "link-category" && id)
    await sql`update tickets set category_id=${id} where ticket_code='TKT-20261208-9900'`;
  else if (command === "inspect" && id) await inspect(id);
  else if (command === "session" && id) console.log(await issueSession(id));
  else throw new Error("Unknown fixture repository command");
} finally {
  await sql.end();
}
