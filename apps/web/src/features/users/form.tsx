import { createForm } from "@tanstack/solid-form";
import { Value } from "@sinclair/typebox/value";
import { createQuery } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";
import { Options } from "../../components/options";
import { Field, FormFooter, Modal, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { getOptions } from "../../lib/resources";
import { InputSchema, saveUser, type User } from "./api";
export function UserForm(props: { user?: User; onClose: () => void; onSaved: (text: string) => void }) {
  const divisions = createQuery(() => ({ queryKey: ["divisions"], queryFn: () => getOptions("divisions") }));
  const roles = createQuery(() => ({ queryKey: ["role-options"], queryFn: () => getOptions("roles") }));
  const [error, setError] = createSignal(""); const [errors, setErrors] = createSignal<Record<string, string>>({}); const [busy, setBusy] = createSignal(false);
  const form = createForm(() => ({ defaultValues: { username: props.user?.username ?? "", email: props.user?.email ?? "", name: props.user?.name ?? "", password: "", confirm: "", divisionId: props.user?.division.id ?? "", roleId: props.user?.role.id ?? "" }, onSubmit: async ({ value }) => {
    const fields: Record<string, string> = {};
    for (const key of ["username", "email", "name", "divisionId"] as const) if (!value[key].trim()) fields[key] = `${key === "divisionId" ? "Division" : key[0]?.toUpperCase() + key.slice(1)} is Required`;
    if (!props.user && !value.password) fields.password = "Password is Required";
    if (!props.user && value.password !== value.confirm) fields.confirm = "Password Confirmation does not Match";
    setErrors(fields); setError(""); if (Object.keys(fields).length) return;
    const input = { username: value.username.trim(), email: value.email.trim(), name: value.name.trim(), divisionId: value.divisionId, roleId: value.roleId || undefined, ...(!props.user ? { password: value.password } : {}) };
    if (!Value.Check(InputSchema, input)) { setError("Periksa format email dan panjang password (8-128 karakter)."); return; }
    setBusy(true); try { await saveUser(input, props.user?.id); props.onSaved(props.user ? "User was Updated" : "New User Added"); } catch (e) { const text = message(e); setError(text); if (text === "Username was already existed") form.setFieldValue("username", ""); if (text === "Email was already existed") form.setFieldValue("email", ""); } finally { setBusy(false); }
  } }));
  return <Modal title={props.user ? "Edit User" : "Add User"} subtitle={props.user ? "Edit this information with following user" : "Please fill information to add user"} onClose={props.onClose}><form noValidate onSubmit={e => { e.preventDefault(); void form.handleSubmit(); }}><div class="modal-body"><Notice text={error()} error/><Show when={divisions.isError || roles.isError}><Notice text="Daftar pilihan gagal dimuat." error/><button type="button" class="secondary" onClick={() => { void divisions.refetch(); void roles.refetch(); }}>Coba lagi</button></Show><For each={["username", "email", "name"] as const}>{name => <form.Field name={name}>{field => <Field label={name[0]?.toUpperCase() + name.slice(1)} required error={errors()[name]}><input autocomplete={name === "email" ? "email" : "off"} type={name === "email" ? "email" : "text"} value={field().state.value} onInput={e => field().handleChange(e.currentTarget.value)} placeholder={name === "email" ? "someone@company.com" : `Input ${name}`}/></Field>}</form.Field>}</For>
  <Show when={!props.user}><div class="form-grid"><For each={["password", "confirm"] as const}>{name => <form.Field name={name}>{field => <Field label={name === "password" ? "Password" : "Confirm Password"} required error={errors()[name]}><input type="password" autocomplete="new-password" value={field().state.value} onInput={e => field().handleChange(e.currentTarget.value)}/></Field>}</form.Field>}</For></div></Show>
  <div class="form-grid"><form.Field name="divisionId">{field => <Field label="Division" required error={errors().divisionId}><select value={field().state.value} onChange={e => field().handleChange(e.currentTarget.value)}><Options items={divisions.data} placeholder="Select Division"/></select></Field>}</form.Field><form.Field name="roleId">{field => <Field label="Role"><select value={field().state.value} onChange={e => field().handleChange(e.currentTarget.value)}><Options items={roles.data} placeholder="User"/></select></Field>}</form.Field></div></div><FormFooter busy={busy()} onCancel={props.onClose} submit={props.user ? "Update" : "Create"}/></form></Modal>;
}
