import { createSignal, Show } from "solid-js";
import { render } from "solid-js/web";
import { Confirm, Toast } from "../../src/components/feedback";

export function mountFeedback(root: HTMLElement) {
  return render(() => {
    const [open, setOpen] = createSignal(false);
    const [notice, setNotice] = createSignal("");
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Review deletion
        </button>
        <Toast text={notice()} />
        <Show when={open()}>
          <Confirm
            kind="user"
            name="Review User"
            busy={false}
            error=""
            onClose={() => setOpen(false)}
            onConfirm={() => {
              setOpen(false);
              setNotice("User was Deleted");
            }}
          />
        </Show>
      </>
    );
  }, root);
}
