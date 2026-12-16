import { TICKET_SEARCH_MAX_LENGTH, TICKET_STATUSES } from "@fasticket/shared";
import { createQuery } from "@tanstack/solid-query";
import { createSignal, For } from "solid-js";
import { Icon } from "../../components/icon";
import { Options } from "../../components/options";
import { Field, Notice } from "../../components/ui";
import { getOptions } from "../../lib/resources";
import type { TicketFilters } from "./api";
export function Filters(props: { onApply: (filters: TicketFilters) => void }) {
  const [draft, setDraft] = createSignal<TicketFilters>({
    q: "",
    status: "",
    categoryId: "",
    sort: "",
    order: "desc",
  });
  const categories = createQuery(() => ({
    queryKey: ["categories"],
    queryFn: () => getOptions("categories"),
  }));
  return (
    <>
      <form
        class="ticket-filters"
        onSubmit={(event) => {
          event.preventDefault();
          props.onApply({ ...draft(), q: draft().q?.trim() });
        }}
      >
        <Field label="Search">
          <input
            placeholder="Search keywords"
            maxLength={TICKET_SEARCH_MAX_LENGTH}
            value={draft().q}
            onInput={(e) => setDraft({ ...draft(), q: e.currentTarget.value })}
          />
        </Field>
        <Field label="Status">
          <select
            value={draft().status}
            onChange={(e) => setDraft({ ...draft(), status: e.currentTarget.value })}
          >
            <option value="">All Status</option>
            <For each={TICKET_STATUSES}>{(status) => <option value={status}>{status}</option>}</For>
          </select>
        </Field>
        <Field label="Category">
          <select
            value={draft().categoryId}
            onChange={(e) => setDraft({ ...draft(), categoryId: e.currentTarget.value })}
          >
            <Options placeholder="All Category" items={categories.data} />
          </select>
        </Field>
        <Field label="Sort by">
          <select
            value={draft().sort}
            onChange={(e) => setDraft({ ...draft(), sort: e.currentTarget.value })}
          >
            <option value="">No sort</option>
            <option value="createdAt">Created Date</option>
            <option value="status">Status</option>
          </select>
        </Field>
        <Field label="Order">
          <select
            value={draft().order}
            onChange={(e) => setDraft({ ...draft(), order: e.currentTarget.value })}
          >
            <option value="desc">Newest First</option>
            <option value="asc">Oldest First</option>
          </select>
        </Field>
        <button type="submit" class="primary">
          <Icon name="filter" size={16} />
          Apply Filter
        </button>
      </form>
      <Notice text={categories.isError ? "Daftar kategori gagal dimuat." : ""} error />
    </>
  );
}
