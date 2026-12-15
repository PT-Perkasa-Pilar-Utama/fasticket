import { Value } from "@sinclair/typebox/value";
import { createForm } from "@tanstack/solid-form";
import { createSignal, For, Show } from "solid-js";
import { Icon } from "../../components/icon";
import { Options } from "../../components/options";
import { Field, FormFooter, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { responseFields } from "../../lib/response-errors";
import { type CreatedTicket, createTicket, type Input, TicketInput } from "./api";
import { TicketDialog } from "./dialog";
import { ticketErrors } from "./model";
import { createTicketOptions, TicketOptionsNotice } from "./options-state";

export function TicketForm(props: {
  onClose: () => void;
  onCreated: (ticket: CreatedTicket) => void;
}) {
  const divisions = createTicketOptions("divisions");
  const categories = createTicketOptions("categories");
  const projects = createTicketOptions("projects");
  const [files, setFiles] = createSignal<File[]>([]);
  const [errors, setErrors] = createSignal<Record<string, string>>({});
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);

  async function submit({
    value,
  }: {
    value: {
      title: string;
      description: string;
      categoryId: string;
      destinationDivisionId: string;
      projectId: string;
    };
  }) {
    if (optionsBlocked()) return;
    const fields = await ticketErrors(value, files());
    setErrors(fields);
    setError("");
    if (Object.keys(fields).length) return;
    const input = {
      ...value,
      title: value.title.trim(),
      projectId: projects.isError ? undefined : value.projectId || undefined,
    };
    if (!Value.Check(TicketInput, input)) {
      setError("Title: 3-200 characters. Description: maximum 10,000 characters.");
      return;
    }
    await persist(input);
  }
  async function persist(input: Input) {
    setBusy(true);
    try {
      const ticket = await createTicket(input, files());
      props.onCreated(ticket);

      form.reset();
      setFiles([]);
    } catch (e) {
      setErrors(responseFields(e));
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const form = createForm(() => ({
    defaultValues: {
      title: "",
      description: "",
      categoryId: "",
      destinationDivisionId: "",
      projectId: "",
    },
    onSubmit: submit,
  }));
  const optionsError = () => divisions.isError || categories.isError;
  const optionsBlocked = () => optionsError() || divisions.isPending || categories.isPending;
  return (
    <TicketDialog
      title="Add Ticket"
      subtitle="Please fill information to add ticket"
      onClose={props.onClose}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div class="modal-body">
          <Notice text={error()} error />
          <TicketOptionsNotice
            queries={[
              { kind: "divisions", query: divisions },
              { kind: "categories", query: categories },
            ]}
          />
          <form.Field name="title">
            {(field) => (
              <Field label="Ticket name" required error={errors().title}>
                <input
                  placeholder="Input ticket name"
                  value={field().state.value}
                  onInput={(e) => field().handleChange(e.currentTarget.value)}
                />
              </Field>
            )}
          </form.Field>
          <form.Field name="description">
            {(field) => (
              <Field label="Description" required error={errors().description}>
                <input
                  type="text"
                  placeholder="Input description"
                  value={field().state.value}
                  onInput={(e) => field().handleChange(e.currentTarget.value)}
                />
              </Field>
            )}
          </form.Field>
          <form.Field name="categoryId">
            {(field) => (
              <Field label="Category" required error={errors().categoryId}>
                <select
                  value={field().state.value}
                  onChange={(e) => field().handleChange(e.currentTarget.value)}
                >
                  <Options items={categories.data} placeholder="Select category..." />
                </select>
              </Field>
            )}
          </form.Field>
          <div class="form-grid">
            <form.Field name="destinationDivisionId">
              {(field) => (
                <Field label="Destination Division" required error={errors().destinationDivisionId}>
                  <select
                    value={field().state.value}
                    onChange={(e) => field().handleChange(e.currentTarget.value)}
                  >
                    <Options items={divisions.data} placeholder="Select Division" />
                  </select>
                </Field>
              )}
            </form.Field>
            <form.Field name="projectId">
              {(field) => (
                <Field label="Project">
                  <select
                    disabled={projects.isError || projects.isPending}
                    value={field().state.value}
                    onChange={(e) => field().handleChange(e.currentTarget.value)}
                  >
                    <Options items={projects.data} placeholder="Select project" />
                  </select>
                  <Show when={projects.isPending}>
                    <small>Memuat project...</small>
                  </Show>
                  <TicketOptionsNotice queries={[{ kind: "projects", query: projects }]} />
                  <Show when={projects.isError}>
                    <small>Tiket dapat dibuat tanpa project.</small>
                  </Show>
                </Field>
              )}
            </form.Field>
          </div>
          <Field label="Attachment File" error={errors().attachments}>
            <label class="ticket-upload">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v10M7 12h10" />
              </svg>
              <span>
                <strong>Add attachment</strong>
                <small>Attachment format "jpg, jpeg, png" dan max attachment size 10mb</small>
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                multiple
                onChange={(e) => {
                  setFiles([...files(), ...Array.from(e.currentTarget.files ?? [])]);
                  e.currentTarget.value = "";
                }}
              />
            </label>
          </Field>
          <div class="file-list">
            <For each={files()}>
              {(file, index) => (
                <div class="file-row">
                  <span>
                    {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                  </span>
                  <button
                    class="icon-button danger"
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => setFiles(files().filter((_, i) => i !== index()))}
                  >
                    <Icon name="close" />
                  </button>
                </div>
              )}
            </For>
          </div>
        </div>
        <FormFooter
          busy={busy()}
          disabled={optionsBlocked()}
          onCancel={props.onClose}
          submit="Create"
        />
      </form>
    </TicketDialog>
  );
}
