import { TICKET_CODE_REGEX } from "@fasticket/shared";
import { createMutation } from "@tanstack/solid-query";
import { createSignal } from "solid-js";
import { message } from "../../lib/client";
import { monitorTicket } from "./api";
export function useMonitor() {
  const [code, setCode] = createSignal("");
  const [invalid, setInvalid] = createSignal("");
  const lookup = createMutation(() => ({ mutationFn: monitorTicket }));
  const error = () => invalid() || (lookup.isError ? message(lookup.error) : "");
  function change(value: string) {
    setCode(value);
    setInvalid("");
    lookup.reset();
  }
  function submit(event: SubmitEvent) {
    event.preventDefault();
    const value = code().trim().toUpperCase();
    setCode(value);
    if (!TICKET_CODE_REGEX.test(value)) {
      setInvalid("Format kode tiket tidak valid.");
      return;
    }
    setInvalid("");
    lookup.mutate(value);
  }
  return { code, change, error, lookup, submit };
}
export type MonitorModel = ReturnType<typeof useMonitor>;
