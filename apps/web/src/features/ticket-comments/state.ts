import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { createEffect, createMemo, createSignal, on } from "solid-js";
import { getSession } from "../../lib/session";
import type { TicketDetail } from "../ticket-detail/api";
import { canComment } from "./access";
import { addComment, listComments } from "./api";
import { createCommentForm } from "./form";
export function useComments(props: { ticket: TicketDetail }) {
  const id = createMemo(() => props.ticket.id);
  const cache = useQueryClient();
  const [page, setPage] = createSignal(1);
  const [validation, setValidation] = createSignal("");
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession }));
  const canWrite = () => canComment(actor.data, props.ticket);
  const list = createQuery(() => ({
    queryKey: ["ticket-comments", id(), page()],
    queryFn: () => listComments(id(), page()),
    retry: false,
  }));
  const mutation = createMutation(() => ({
    mutationFn: (input: { id: string; body: string }) => addComment(input.id, input.body),
    onSuccess: async (_, input) => {
      if (id() === input.id) {
        form.reset();
        setPage(Math.ceil(((list.data?.meta?.total ?? 0) + 1) / 20));
      }
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["ticket-comments", input.id] }),
        cache.invalidateQueries({ queryKey: ["ticket-detail", input.id] }),
      ]);
    },
  }));
  const form = createCommentForm(
    canWrite,
    () => mutation.isPending,
    setValidation,
    (body) => mutation.mutate({ id: id(), body }),
  );
  createEffect(
    on(
      id,
      () => {
        form.reset();
        setPage(1);
        setValidation("");
        mutation.reset();
      },
      { defer: true },
    ),
  );
  return { actor, canWrite, list, mutation, form, validation, setValidation, page, setPage };
}

export type CommentsModel = ReturnType<typeof useComments>;
