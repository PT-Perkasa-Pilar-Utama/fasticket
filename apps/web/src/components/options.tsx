import { For, Show } from "solid-js";
import type { Option } from "../lib/resources";
export function Options(props: {
  items?: Option[];
  placeholder?: string;
  value?: string;
  current?: Option;
}) {
  const items = () =>
    props.current && !props.items?.some((item) => item.id === props.current?.id)
      ? [props.current, ...(props.items ?? [])]
      : props.items;
  return (
    <>
      <Show when={props.placeholder !== undefined}>
        <option value="" selected={props.value === undefined ? undefined : props.value === ""}>
          {props.placeholder}
        </option>
      </Show>
      <For each={items()}>
        {(item) => (
          <option
            value={item.id}
            selected={props.value === undefined ? undefined : props.value === item.id}
          >
            {item.name}
          </option>
        )}
      </For>
    </>
  );
}
