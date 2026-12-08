import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { createMemo, createSignal, For, Show } from "solid-js";
import { Confirm, Toast } from "../../components/feedback";
import { Icon } from "../../components/icon";
import { Actions, Field, Notice, PageHeading, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import { getSession } from "../../lib/session";
import { deleteUser, listUsers, type User } from "./api";
import { UserForm } from "./form";

function compareUsers(a: User, b: User, key: string, order: string): number {
  if (!key) return 0;
  const left = key === "name" ? a.name : a.username;
  const right = key === "name" ? b.name : b.username;
  return left.localeCompare(right) * (order === "asc" ? 1 : -1);
}
function Users() {
  const cache = useQueryClient();
  const data = createQuery(() => ({ queryKey: ["users"], queryFn: listUsers }));
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const [form, setForm] = createSignal<{ user?: User }>();
  const [deleting, setDeleting] = createSignal<User>();
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");
  const [q, setQ] = createSignal("");
  const [filter, setFilter] = createSignal("");
  const [division, setDivision] = createSignal("");
  const [selectedDivision, setSelectedDivision] = createSignal("");
  const [sort, setSort] = createSignal("");
  const [order, setOrder] = createSignal("desc");
  const [page, setPage] = createSignal(1);
  const rows = createMemo(() =>
    (data.data ?? [])
      .filter(
        (user) =>
          `${user.username} ${user.name} ${user.email}`
            .toLowerCase()
            .includes(filter().toLowerCase()) &&
          (!selectedDivision() || user.division.id === selectedDivision()),
      )
      .sort((a, b) => compareUsers(a, b, sort(), order())),
  );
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
          setFilter(q());
          setSelectedDivision(division());
          setPage(1);
        }}
      >
        <Field label="Search">
          <input
            placeholder="Search keywords"
            value={q()}
            onInput={(e) => setQ(e.currentTarget.value)}
          />
        </Field>
        <Field label="Division">
          <select value={division()} onChange={(e) => setDivision(e.currentTarget.value)}>
            <option value="">All Division</option>
            <For
              each={[
                ...new Map((data.data ?? []).map((u) => [u.division.id, u.division])).values(),
              ]}
            >
              {(d) => <option value={d.id}>{d.name}</option>}
            </For>
          </select>
        </Field>
        <Field label="Sort by">
          <select value={sort()} onChange={(e) => setSort(e.currentTarget.value)}>
            <option value="">No sort</option>
            <option value="username">Username</option>
            <option value="name">Name</option>
          </select>
        </Field>
        <Field label="Order">
          <select value={order()} onChange={(e) => setOrder(e.currentTarget.value)}>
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
                <For each={rows().slice((page() - 1) * 7, page() * 7)}>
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
            <Show when={!rows().length}>
              <p class="empty">Tidak ada data untuk ditampilkan.</p>
            </Show>
          </div>
          <Pagination page={page()} total={rows().length} size={7} onPage={setPage} />
        </Show>
      </Show>
      <Show when={form()}>
        {(state) => (
          <UserForm
            user={state().user}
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
