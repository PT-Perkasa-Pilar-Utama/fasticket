import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { createMemo, createSignal, For, Show } from "solid-js";
import { Confirm, Toast } from "../../components/feedback";
import { Icon } from "../../components/icon";
import { Actions, Field, Notice, PageHeading, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import { endSession } from "../../lib/query-client";
import { getSession } from "../../lib/session";
import { deleteRole, listRoles, type Role } from "./api";
import { RoleForm } from "./form";

function Roles() {
  const cache = useQueryClient();
  const data = createQuery(() => ({ queryKey: ["roles"], queryFn: listRoles }));
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const [form, setForm] = createSignal<{ role?: Role; readonly?: boolean }>();
  const [deleting, setDeleting] = createSignal<Role>();
  const [notice, setNotice] = createSignal("");
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [q, setQ] = createSignal("");
  const [filter, setFilter] = createSignal("");
  const [page, setPage] = createSignal(1);
  const rows = createMemo(() =>
    (data.data ?? []).filter((r) => r.name.toLowerCase().includes(filter().toLowerCase())),
  );
  const can = (action: string) => actor.data?.permissions.includes(`role.${action}`);
  async function remove() {
    const role = deleting();
    if (!role) return;
    setBusy(true);
    try {
      await deleteRole(role.id);
      setDeleting(undefined);
      setNotice("Role was Deleted");
      await cache.invalidateQueries({ queryKey: ["roles"] });
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        title="All Roles"
        subtitle="Administer organizational roles to establish clear responsibilities."
        action="Create Role"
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
        <button class="primary" type="submit">
          <Icon name="filter" />
          Apply Filter
        </button>
      </form>
      <Show when={!data.isPending} fallback={<p role="status">Memuat role...</p>}>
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
          <div class="role-grid">
            <For each={rows().slice((page() - 1) * 6, page() * 6)}>
              {(role) => (
                <article class="role-card">
                  <h2>{role.name}</h2>
                  <p>{role.description}</p>
                  <small>
                    Date created: {new Date(role.createdAt).toLocaleDateString("en-GB")}
                  </small>
                  <footer>
                    <Actions
                      disableEdit={!can("update")}
                      disableDelete={role.isSystem || role.userCount > 0 || !can("delete")}
                      onEdit={() => {
                        setNotice("");
                        setForm({ role });
                      }}
                      onDelete={() => {
                        setError("");
                        setNotice("");
                        setDeleting(role);
                      }}
                    />
                    <button
                      type="button"
                      class="secondary"
                      onClick={() => setForm({ role, readonly: true })}
                    >
                      View Permissions
                    </button>
                  </footer>
                </article>
              )}
            </For>
          </div>
          <Show when={!rows().length}>
            <p class="empty">Tidak ada data untuk ditampilkan.</p>
          </Show>
          <Pagination page={page()} total={rows().length} size={6} onPage={setPage} />
        </Show>
      </Show>
      <Show when={form()}>
        {(state) => (
          <RoleForm
            role={state().role}
            readonly={state().readonly}
            onClose={() => setForm(undefined)}
            onSaved={(text, permissionsChanged) => {
              if (permissionsChanged && state().role?.id === actor.data?.role.id) {
                void endSession("Role was Updated");
                return;
              }
              setForm(undefined);
              setNotice(text);
              void cache.invalidateQueries({ queryKey: ["roles"] });
              void cache.invalidateQueries({ queryKey: ["role-options"] });
            }}
          />
        )}
      </Show>
      <Show when={deleting()}>
        <Confirm
          kind="Role"
          name={deleting()?.name}
          busy={busy()}
          error={error()}
          onClose={() => setDeleting(undefined)}
          onConfirm={() => void remove()}
        />
      </Show>
    </>
  );
}
export default { path: "/roles", component: Roles };
