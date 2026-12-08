import { createQuery, useQueryClient } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";
import { Notice, PageHeading, Pagination } from "../../components/ui";
import { message } from "../../lib/client";
import { getSession } from "../../lib/session";
import { type CreatedTicket, listTickets } from "./api";
import { TicketForm } from "./form";
import { TicketSuccess } from "./success";

function AllTickets() {
  const cache = useQueryClient();
  const [page, setPage] = createSignal(1);
  const [creating, setCreating] = createSignal(false);
  const [created, setCreated] = createSignal<CreatedTicket>();
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const tickets = createQuery(() => ({
    queryKey: ["tickets", page()],
    queryFn: () => listTickets(page()),
  }));
  function saved(ticket: CreatedTicket) {
    setCreating(false);
    setCreated(ticket);
    setPage(1);
    void cache.invalidateQueries({ queryKey: ["tickets"] });
  }
  return (
    <>
      <PageHeading
        title="All Ticket"
        subtitle="Oversee ticket activity to support timely and consistent service delivery."
        action="New Ticket"
        canCreate={actor.data?.permissions.includes("ticket.create")}
        onAction={() => setCreating(true)}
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
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <For each={["Ticket Code", "Title", "Category", "Tanggal Dibuat", "Status"]}>
                    {(title) => <th>{title}</th>}
                  </For>
                </tr>
              </thead>
              <tbody>
                <For each={tickets.data?.data}>
                  {(ticket) => (
                    <tr>
                      <td class="record-id">{ticket.code}</td>
                      <td>{ticket.title}</td>
                      <td>{ticket.category.name}</td>
                      <td>{new Date(ticket.createdAt).toLocaleDateString("en-GB")}</td>
                      <td>{ticket.status}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
            <Show when={!tickets.data?.data.length}>
              <p class="empty">Tidak ada tiket untuk ditampilkan</p>
            </Show>
          </div>
          <Pagination
            page={page()}
            total={tickets.data?.meta?.total ?? tickets.data?.data.length ?? 0}
            size={6}
            onPage={setPage}
          />
        </Show>
      </Show>
      <Show when={creating()}>
        <TicketForm onClose={() => setCreating(false)} onCreated={saved} />
      </Show>
      <Show when={created()}>
        {(ticket) => <TicketSuccess ticket={ticket()} onClose={() => setCreated(undefined)} />}
      </Show>
    </>
  );
}
export default { path: "/tickets", component: AllTickets };
