import { Value } from "@sinclair/typebox/value";
import { failure, json, type DemoHandler } from "../../lib/demo";
import { InputSchema, type User } from "./api";
let users: User[] = [
  { id:"USR-001",username:"admin",name:"Admin PPU",email:"admin@ppu.test",division:{id:"HR",name:"HR"},role:{id:"admin",name:"Admin"},isActive:true },
  { id:"USR-002",username:"xyz123",name:"User with Ticket",email:"xyz123@example.com",division:{id:"Infrastructure",name:"Infrastructure"},role:{id:"user",name:"User"},isActive:true },
];
const roles = [{id:"admin",name:"Admin"},{id:"user",name:"User"},{id:"agent",name:"Agent"},{id:"head",name:"Head of Division"}];
const handler: DemoHandler = async (url,init) => {
  if(url.pathname.endsWith("/roles") && (!init.method || init.method === "GET")) return json(roles);
  if(!url.pathname.includes("/users")) return;
  const method=init.method ?? "GET"; const id=url.pathname.split("/").pop();
  if(method === "GET") return json(users);
  if(method === "DELETE") { if(id === "USR-001") return failure("Anda tidak dapat menghapus akun sendiri."); if(id === "USR-002") return failure("Failed to Delete User"); users=users.filter(u=>u.id!==id); return new Response(null,{status:204}); }
  const raw: unknown=JSON.parse(String(init.body));
  if(!Value.Check(InputSchema,raw)) return failure("Periksa kembali field yang wajib diisi.");
  if(users.some(u=>u.username===raw.username && u.id!==id)) return failure("Username was already existed");
  if(users.some(u=>u.email===raw.email && u.id!==id)) return failure("Email was already existed");
  const user: User={id:method === "POST" ? `USR-${crypto.randomUUID().slice(0,8)}` : id ?? "",username:raw.username,name:raw.name,email:raw.email,division:{id:raw.divisionId,name:raw.divisionId},role:roles.find(r=>r.id===raw.roleId) ?? {id:"user",name:"User"},isActive:true};
  users=method === "POST" ? [...users,user] : users.map(u=>u.id===id ? user : u); return json(user,method === "POST" ? 201 : 200);
};
export default handler;
