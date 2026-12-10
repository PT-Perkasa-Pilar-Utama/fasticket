import { Value } from "@sinclair/typebox/value";
import { createForm } from "@tanstack/solid-form";
import { CommentInput } from "./api";
export function createCommentForm(
  canWrite: () => boolean,
  busy: () => boolean,
  setValidation: (text: string) => void,
  send: (body: string) => void,
) {
  const form = createForm(() => ({
    defaultValues: { body: "" },
    onSubmit: async ({ value }) => {
      if (!canWrite() || busy()) return;
      const body = value.body.trim();
      if (!Value.Check(CommentInput, { body })) {
        setValidation("Komentar harus diisi dan maksimal 5000 karakter.");
        return;
      }
      setValidation("");
      send(body);
    },
  }));
  return form;
}
