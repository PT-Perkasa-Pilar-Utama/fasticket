import { hashSessionToken } from "../../../api/src/modules/identity/service";
import { formatTicketCode, getJakartaDayParts } from "../../../api/src/modules/tickets/ticket-code";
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
  const { isoDay: day, compactDay } = getJakartaDayParts();
  const row = required(
    (
      await sql<
        { last_number: number }[]
      >`insert into ticket_code_counters(day,last_number) values(${day},1) on conflict(day) do update set last_number=ticket_code_counters.last_number+1 returning last_number`
    )[0],
  );
  return formatTicketCode(compactDay, row.last_number);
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
  const project = required((await sql<{ id: string }[]>`select id from projects limit 1`)[0]);
  return { division: division.id, other: other.id, category: category.id, project: project.id };
}
type Refs = Awaited<ReturnType<typeof references>>;
type Accounts = Record<string, { id: string; token: string }>;
async function accounts(ref: Refs) {
  const result: Accounts = {};
  const marker = crypto.randomUUID().slice(0, 8);
  const passwordHash = await Bun.password.hash(crypto.randomUUID(), { algorithm: "argon2id" });
  for (const [key, name, division] of [
    ["head", "Head of Division", ref.division],
    ["agent", "Agent", ref.division],
    ["user", "User", ref.other],
    ["outsider", "User", ref.other],
  ] as const) {
    const role = required(
      (await sql<{ id: string }[]>`select id from roles where name=${name}`)[0],
    );
    const username = key + marker;
    const user = required(
      (
        await sql<
          { id: string }[]
        >`insert into users(username,name,email,password_hash,role_id,division_id) values(${username},${"Live " + key},${username + "@example.test"},${passwordHash},${role.id},${division}) returning id`
      )[0],
    );
    result[key] = { id: user.id, token: await session(user.id) };
  }
  return result;
}
async function tickets(ref: Refs, users: Accounts) {
  const owner = required(users.user);
  const agent = required(users.agent);
  const ticket = required(
    (
      await sql<
        { id: string; code: string }[]
      >`insert into tickets(ticket_code,title,description,category_id,project_id,destination_division_id,created_by_id) values(${await code()},'Live deployment issue','Real API detail body',${ref.category},${ref.project},${ref.division},${owner.id}) returning id,ticket_code as code`
    )[0],
  );
  const assigned = required(
    (
      await sql<
        { id: string }[]
      >`insert into tickets(ticket_code,title,description,category_id,destination_division_id,created_by_id,assignee_id,status) values(${await code()},'Assigned deployment issue','Assigned API detail body',${ref.category},${ref.division},${owner.id},${agent.id},'In Progress') returning id`
    )[0],
  );

  return { ticket, assigned };
}
async function setup() {
  const ref = await references();
  // Reproduce existing read/create-only User accounts; current development seed adds update.
  await sql`delete from role_permissions where role_id in (select id from roles where name='User') and permission_id in (select id from permissions where key='ticket.update')`;
  const users = await accounts(ref);
  const rows = await tickets(ref, users);
  const head = required(users.head);
  const owner = required(users.user);
  await sql`insert into notifications(user_id,ticket_id,type,title,body) values(${head.id},${rows.ticket.id},'ticket_created','New ticket received','Live deployment issue'),(${head.id},${rows.assigned.id},'ticket_created','Second ticket received','Assigned deployment issue'),(${owner.id},${rows.ticket.id},'ticket_pending','Ticket pending','Live deployment issue')`;
  return { accounts: users, ...rows };
}
async function inspect(id: string) {
  const [ticket] =
    await sql`select status,priority,acknowledged_at,fixed_at,done_at from tickets where id=${id}`;
  const audits = await sql`select action from audit_logs where entity_id=${id}`;
  const comments =
    await sql`select body from ticket_comments where ticket_id=${id} order by created_at`;
  const notifications = await sql`select type from notifications where ticket_id=${id}`;
  return { ticket, audits, comments, notifications };
}
console.log(
  JSON.stringify(Bun.argv[2] === "setup" ? await setup() : await inspect(Bun.argv[3] ?? "")),
);
await sql.end();
