import type { RoleName } from "@fasticket/shared";
import { For } from "solid-js";
import { demoAccounts } from "../lib/demo-personas";

export default function DemoAccounts(props: {
  selected?: string;
  onSelect: (role: RoleName) => void;
}) {
  return (
    <section class="demo-accounts" aria-label="Akun demo">
      <p>Ganti akun demo</p>
      <For each={demoAccounts}>
        {(account) => (
          <button
            type="button"
            aria-pressed={props.selected === account.role.name}
            onClick={() => props.onSelect(account.role.name)}
          >
            {account.role.name}
          </button>
        )}
      </For>
    </section>
  );
}
