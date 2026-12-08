import "./tickets.css";
import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { createSignal, Show } from "solid-js";
import { Notice, PageHeading, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import { getSession } from "../../lib/session";
import { canCreateTicket } from "./access";
import { type CreatedTicket, listTickets, type TicketFilters, type TicketRow } from "./api";
import { Filters } from "./filters";
import { TicketForm } from "./form";
import { TicketPreview } from "./preview";
import { TicketSuccess } from "./success";
import { TicketTable } from "./table";

function AllTickets() {
  const cache = useQueryClient();
  const [filters, setFilters] = createSignal<TicketFilters>({});
  const [preview, setPreview] = createSignal<TicketRow>();
  const [page, setPage] = createSignal(1);
  const [creating, setCreating] = createSignal(false);
  const [created, setCreated] = createSignal<CreatedTicket>();
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const tickets = createQuery(() => ({
    queryKey: ["tickets", page(), filters()],
    queryFn: () => listTickets(page(), filters()),
  }));
  function saved(ticket: CreatedTicket) {
    setCreating(false);
    setCreated(ticket);
    setPage(1);
    void cache.invalidateQueries({ queryKey: ["tickets"] });
  }
  return (
    <section class="ticket-page">
      <PageHeading
        title="All Ticket"
        subtitle="Oversee ticket activity to support timely and consistent service delivery."
        action="New Ticket"
        canCreate={canCreateTicket(actor.data)}
        onAction={() => setCreating(true)}
      />
      <Filters
        onApply={(value) => {
          setFilters(value);
          setPage(1);
        }}
      />
      <Show when={!tickets.isPending} fallback={<p role="status">Memuat tiket...</p>}>
        <Show
          when={!tickets.isError}
          fallback={
            <>
              <Notice text={message(tickets.error)} error />
              <button type="button" class="secondary" onClick={() => void tickets.refetch()}>
                Coba lagi
              </button>
            </>
          }
        >
          <TicketTable tickets={tickets.data?.data ?? []} onView={setPreview} />
          <Pagination
            page={page()}
            total={tickets.data?.meta?.total ?? tickets.data?.data.length ?? 0}
            size={6}
            onPage={setPage}
          />
        </Show>
      </Show>
      <Show when={preview()}>
        {(ticket) => <TicketPreview ticket={ticket()} onClose={() => setPreview(undefined)} />}
      </Show>
      <Show when={creating() && canCreateTicket(actor.data)}>
        <TicketForm onClose={() => setCreating(false)} onCreated={saved} />
      </Show>
      <Show when={created()}>
        {(ticket) => <TicketSuccess ticket={ticket()} onClose={() => setCreated(undefined)} />}
      </Show>
    </section>
  );
}
export default { path: "/tickets", component: AllTickets };
