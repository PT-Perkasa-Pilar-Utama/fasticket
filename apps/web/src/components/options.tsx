import { For } from "solid-js";
import type { Option } from "../lib/resources";
export function Options(props: { items?: Option[]; placeholder: string }) {
  return (
    <>
      <option value="">{props.placeholder}</option>
      <For each={props.items}>{(item) => <option value={item.id}>{item.name}</option>}</For>
    </>
  );
}
