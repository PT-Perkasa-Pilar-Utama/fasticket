import { Value } from "@sinclair/typebox/value";
import { createForm } from "@tanstack/solid-form";
import { createQuery } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";
import { Icon } from "../../components/icon";
import { Options } from "../../components/options";
import { Field, FormFooter, Notice } from "../../components/ui";
import { message } from "../../lib/client";
import { getOptions } from "../../lib/resources";
import { responseFields } from "../../lib/response-errors";
import { type CreatedTicket, createTicket, TicketInput } from "./api";
import { ticketErrors } from "./model";
import { TicketSuccess } from "./success";

function NewTicket() {
  const divisions = createQuery(() => ({
    queryKey: ["divisions"],
    queryFn: () => getOptions("divisions"),
  }));
  const categories = createQuery(() => ({
    queryKey: ["categories"],
    queryFn: () => getOptions("categories"),
  }));
  const projects = createQuery(() => ({
    queryKey: ["project-options"],
    queryFn: () => getOptions("projects"),
  }));
  const [files, setFiles] = createSignal<File[]>([]);
  const [errors, setErrors] = createSignal<Record<string, string>>({});
  const [error, setError] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [created, setCreated] = createSignal<CreatedTicket>();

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
    const fields = await ticketErrors(value, files());
    setErrors(fields);
    setError("");
    if (Object.keys(fields).length) return;
    const input = {
      ...value,
      title: value.title.trim(),
      projectId: value.projectId || undefined,
    };
    if (!Value.Check(TicketInput, input)) {
      setError("Title: 3-200 characters. Description: maximum 10,000 characters.");
      return;
    }
    setBusy(true);
    try {
      const ticket = await createTicket(input, files());
      setCreated(ticket);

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
  const optionsError = () => divisions.isError || categories.isError || projects.isError;
  return (
    <>
      <section class="ticket-form">
        <h2>New Ticket</h2>
        <p>Please fill information to add ticket</p>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void form.handleSubmit();
          }}
        >
          <div class="modal-body">
            <Notice text={error()} error />
            <Show when={optionsError()}>
              <Notice text="Daftar pilihan gagal dimuat." error />
              <button
                class="secondary"
                type="button"
                onClick={() => {
                  void divisions.refetch();
                  void categories.refetch();
                  void projects.refetch();
                }}
              >
                Coba lagi
              </button>
            </Show>
            <form.Field name="title">
              {(field) => (
                <Field label="Title" required error={errors().title}>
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
                  <textarea
                    placeholder="Input description"
                    value={field().state.value}
                    onInput={(e) => field().handleChange(e.currentTarget.value)}
                  />
                </Field>
              )}
            </form.Field>
            <div class="form-grid">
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
              <form.Field name="destinationDivisionId">
                {(field) => (
                  <Field
                    label="Destination Division"
                    required
                    error={errors().destinationDivisionId}
                  >
                    <select
                      value={field().state.value}
                      onChange={(e) => field().handleChange(e.currentTarget.value)}
                    >
                      <Options items={divisions.data} placeholder="Select Division" />
                    </select>
                  </Field>
                )}
              </form.Field>
            </div>
            <form.Field name="projectId">
              {(field) => (
                <Field label="Project">
                  <select
                    value={field().state.value}
                    onChange={(e) => field().handleChange(e.currentTarget.value)}
                  >
                    <Options items={projects.data} placeholder="Select project" />
                  </select>
                </Field>
              )}
            </form.Field>
            <Field label="Attachment File" error={errors().attachments}>
              <label class="attachment-picker">
                <Icon name="plus" />
                Add attachment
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
              <small>Attachment format "jpg, jpeg, png" dan max attachment size 10mb</small>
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
            busy={
              busy() ||
              optionsError() ||
              divisions.isPending ||
              categories.isPending ||
              projects.isPending
            }
            onCancel={() => {
              form.reset();
              setFiles([]);
              setErrors({});
              setError("");
            }}
            submit="Submit Ticket"
          />
        </form>
      </section>
      <Show when={created()}>
        {(ticket) => <TicketSuccess ticket={ticket()} onClose={() => setCreated(undefined)} />}
      </Show>
    </>
  );
}
export default { path: "/tickets/new", component: NewTicket };
