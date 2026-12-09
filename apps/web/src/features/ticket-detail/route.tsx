import { A } from "@solidjs/router";
import { Show } from "solid-js";
import { Toast } from "../../components/feedback";
import { Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { useDetail } from "./state";
import { DetailContent } from "./views";
import "./ticket-detail.css";

function Detail() {
  const model = useDetail();
  return (
    <div class="ticket-detail">
      <A class="detail-back" href="/tickets">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="m15 4-8 8 8 8" />
        </svg>
        <span>Back to tickets</span>
      </A>
      <Toast text={model.notice()} onDismiss={() => model.setNotice("")} />
      <Show when={!model.detail.isPending} fallback={<p role="status">Memuat tiket...</p>}>
        <Show
          when={model.detail.data && !model.detail.isError}
          fallback={
            <>
              <Notice text={message(model.detail.error)} error />
              <button type="button" class="secondary" onClick={() => void model.detail.refetch()}>
                Coba lagi
              </button>
            </>
          }
        >
          <Show when={model.detail.data}>
            {(ticket) => (
              <DetailContent
                ticket={ticket()}
                onCopy={() => void model.copy()}
                onChanged={() => void model.detail.refetch()}
              />
            )}
          </Show>
        </Show>
      </Show>
    </div>
  );
}
export default { path: "/tickets/:id", component: Detail };
