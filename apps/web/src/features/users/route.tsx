import type { ListUsersQuery } from "@fasticket/shared";
import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { batch, createEffect, createSignal, For, Show } from "solid-js";
import { Confirm, Toast } from "../../components/feedback";
import { Icon } from "../../components/icon";
import { Actions, Field, Notice, PageHeading, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import { getOptions } from "../../lib/resources";
import { getSession } from "../../lib/session";
import { deleteUser, listUsers, type User } from "./api";
import { UserForm } from "./form";

function Users() {
  const cache = useQueryClient();
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const [form, setForm] = createSignal<{ user?: User }>();
  const [deleting, setDeleting] = createSignal<User>();
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");
  const [q, setQ] = createSignal("");
  const [division, setDivision] = createSignal("");
  const [sort, setSort] = createSignal<"" | "username" | "name">("");
  const [order, setOrder] = createSignal<"asc" | "desc">("desc");
  const [filters, setFilters] = createSignal<ListUsersQuery>({ sort: "createdAt", order: "desc" });
  const [page, setPage] = createSignal(1);
  const data = createQuery(() => {
    const query = { ...filters(), page: page(), pageSize: 7 };
    return { queryKey: ["users", query], queryFn: () => listUsers(query) };
  });
  const divisions = createQuery(() => ({
    queryKey: ["divisions"],
    queryFn: () => getOptions("divisions"),
  }));
  createEffect(() => {
    if (!data.isSuccess) return;
    const lastPage = Math.max(1, data.data.meta.totalPages);
    if (page() > lastPage) setPage(lastPage);
  });
  const can = (action: string) => actor.data?.permissions.includes(`user.${action}`);
  async function removed() {
    const user = deleting();
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      await deleteUser(user.id);
      setDeleting(undefined);
      setNotice("User was Deleted");
      await cache.invalidateQueries({ queryKey: ["users"] });
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        title="All User"
        subtitle="Manage user accounts and maintain accurate organizational records."
        action="Add User"
        canCreate={can("create")}
        onAction={() => {
          setNotice("");
          setForm({});
        }}
      />
      <Toast text={notice()} onDismiss={() => setNotice("")} />
      <form
        class="filters"
        onSubmit={(e) => {
          e.preventDefault();
          batch(() => {
            setFilters({
              q: q().trim() || undefined,
              divisionId: division() || undefined,
              sort: sort() || "createdAt",
              order: order(),
            });
            setPage(1);
          });
        }}
      >
        <Field label="Search">
          <input
            placeholder="Search keywords"
            maxLength={120}
            value={q()}
            onInput={(e) => setQ(e.currentTarget.value)}
          />
        </Field>
        <Field label="Division">
          <select value={division()} onChange={(e) => setDivision(e.currentTarget.value)}>
            <option value="">All Division</option>
            <For each={divisions.data}>{(d) => <option value={d.id}>{d.name}</option>}</For>
          </select>
        </Field>
        <Field label="Sort by">
          <select
            value={sort()}
            onChange={(e) => setSort(e.currentTarget.value as "" | "username" | "name")}
          >
            <option value="">No sort</option>
            <option value="username">Username</option>
            <option value="name">Name</option>
          </select>
        </Field>
        <Field label="Order">
          <select
            value={order()}
            onChange={(e) => setOrder(e.currentTarget.value as "asc" | "desc")}
          >
            <option value="desc">Newest First</option>
            <option value="asc">Ascending</option>
          </select>
        </Field>
        <button class="primary" type="submit">
          <Icon name="filter" />
          Apply Filter
        </button>
      </form>
      <Show when={!data.isPending} fallback={<p role="status">Memuat pengguna...</p>}>
        <Show
          when={!data.isError}
          fallback={
            <>
              <Notice text={message(data.error)} error />
              <button type="button" onClick={() => void data.refetch()}>
                Coba lagi
              </button>
            </>
          }
        >
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <For each={["ID", "Username", "Email", "Name", "Division", "Role", "Actions"]}>
                    {(h) => <th>{h}</th>}
                  </For>
                </tr>
              </thead>
              <tbody>
                <For each={data.data?.data}>
                  {(user) => (
                    <tr>
                      <td class="record-id">{user.id}</td>
                      <td>{user.username}</td>
                      <td>{user.email}</td>
                      <td>{user.name}</td>
                      <td>{user.division.name}</td>
                      <td>{user.role.name}</td>
                      <td>
                        <Actions
                          disableEdit={!can("update")}
                          disableDelete={user.id === actor.data?.id || !can("delete")}
                          onEdit={() => {
                            setNotice("");
                            setForm({ user });
                          }}
                          onDelete={() => {
                            setError("");
                            setNotice("");
                            setDeleting(user);
                          }}
                        />
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
            <Show when={!data.data?.data.length}>
              <p class="empty">Tidak ada data untuk ditampilkan.</p>
            </Show>
          </div>
          <Pagination
            page={data.data?.meta.page ?? page()}
            total={data.data?.meta.total ?? 0}
            size={data.data?.meta.pageSize ?? 7}
            onPage={setPage}
          />
        </Show>
      </Show>
      <Show when={form()}>
        {(state) => (
          <UserForm
            user={state().user}
            actorId={actor.data?.id}
            onClose={() => setForm(undefined)}
            onSaved={(text) => {
              setForm(undefined);
              setNotice(text);
              void cache.invalidateQueries({ queryKey: ["users"] });
            }}
          />
        )}
      </Show>
      <Show when={deleting()}>
        <Confirm
          kind="user"
          name={deleting()?.name}
          busy={busy()}
          error={error()}
          onClose={() => setDeleting(undefined)}
          onConfirm={() => void removed()}
        />
      </Show>
    </>
  );
}
export default { path: "/users", component: Users };
