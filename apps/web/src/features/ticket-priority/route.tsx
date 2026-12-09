import { A, useParams } from "@solidjs/router";
import { createQuery } from "@tanstack/solid-query";
import { Show } from "solid-js";
import { Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { loadPriorityTicket } from "./api";
import PriorityPanel from "./ticket-panel";

function Priority() {
  const params = useParams();
  const ticket = createQuery(() => ({
    queryKey: ["ticket-priority", params.id],
    queryFn: () => loadPriorityTicket(params.id ?? ""),
    retry: false,
  }));
  return (
    <>
      <A href={"/tickets/" + params.id}>Back to ticket</A>
      <Show when={!ticket.isPending} fallback={<p role="status">Memuat tiket...</p>}>
        <Show
          when={!ticket.isError}
          fallback={
            <>
              <Notice text={message(ticket.error)} error />
              <button type="button" onClick={() => void ticket.refetch()}>
                Coba lagi
              </button>
            </>
          }
        >
          <Show when={ticket.data}>
            {(data) => <PriorityPanel ticket={data()} onChanged={() => void ticket.refetch()} />}
          </Show>
        </Show>
      </Show>
    </>
  );
}
export default { path: "/tickets/:id/priority", component: Priority };
