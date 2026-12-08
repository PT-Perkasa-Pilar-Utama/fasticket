import { For } from "solid-js";

const moduleNames: Record<string, string> = {
  ticket: "Ticket",
  workflow: "Workflow",
  division: "Divisions",
  project: "Project",
  category: "Category",
  user: "User",
  role: "Role",
};
const basicActions = new Set(["create", "read", "update", "delete"]);

export function PermissionMatrix(props: {
  groups: { module: string; actions: string[] }[];
  selected: string[];
  readonly?: boolean;
  onChange: (keys: string[]) => void;
}) {
  return (
    <div class="permission-matrix">
      <For each={props.groups}>
        {(group) => (
          <fieldset class="permission-group" aria-label={moduleNames[group.module] ?? group.module}>
            <span>{moduleNames[group.module] ?? group.module}</span>
            <div class="permission-options">
              <For each={group.actions}>
                {(action) => {
                  const key = `${group.module}.${action}`;
                  return (
                    <label classList={{ "extra-permission": !basicActions.has(action) }}>
                      <input
                        type="checkbox"
                        disabled={props.readonly}
                        checked={props.selected.includes(key)}
                        onChange={(e) =>
                          props.onChange(
                            e.currentTarget.checked
                              ? [...props.selected, key]
                              : props.selected.filter((value) => value !== key),
                          )
                        }
                      />
                      {basicActions.has(action)
                        ? action[0]?.toUpperCase() + action.slice(1)
                        : action}
                    </label>
                  );
                }}
              </For>
            </div>
          </fieldset>
        )}
      </For>
    </div>
  );
}
