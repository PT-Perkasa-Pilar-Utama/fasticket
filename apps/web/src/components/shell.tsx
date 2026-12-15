import { A, type RouteSectionProps, useLocation } from "@solidjs/router";
import { createQuery } from "@tanstack/solid-query";
import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import Notifications from "../features/notifications/panel";
import { message } from "../lib/client";
import { features } from "../lib/feature-routes";
import { initials } from "../lib/initials";
import { navigation, routeAllowed } from "../lib/navigation";
import { queryClient, sessionEnded } from "../lib/query-client";
import { getSession, logout } from "../lib/session";
import { Icon } from "./icon";

export function Shell(props: RouteSectionProps) {
  const actor = createQuery(() => ({ queryKey: ["session"], queryFn: getSession, retry: false }));
  const [mobile, setMobile] = createSignal(false);
  const [account, setAccount] = createSignal(false);
  const [error, setError] = createSignal("");
  const [restoring, setRestoring] = createSignal(false);
  const location = useLocation();
  const allowed = () => routeAllowed(location.pathname, actor.data?.permissions ?? []);
  onMount(() => {
    const hide = () => setRestoring(true);
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setRestoring(true);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "session" });
      void queryClient
        .resetQueries({ queryKey: ["session"], exact: true })
        .finally(() => setRestoring(false));
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    onCleanup(() => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    });
  });
  return (
    <Show when={!sessionEnded() && !restoring()} fallback={<p role="status">Memuat sesi...</p>}>
      <header class="topbar">
        <button
          type="button"
          class="mobile-menu"
          aria-label="Toggle navigation"
          onClick={() => setMobile(!mobile())}
        >
          <Icon name="menu" />
        </button>
        <A href="/" class="brand">
          <Icon name="ticket" size={30} />
          Fasticket
        </A>
        <div class="account">
          <Notifications />
          <button
            type="button"
            class="profile"
            aria-label="Account menu"
            onClick={() => setAccount(!account())}
            aria-expanded={account()}
          >
            <span class="avatar">{initials(actor.data?.name)}</span>
            <span>
              {actor.data?.name}
              <small>{actor.data?.role.name}</small>
            </span>
            <Icon name="chevron" />
          </button>
          <Show when={account()}>
            <button
              type="button"
              class="logout"
              onClick={async () => {
                try {
                  await logout();
                } catch (e) {
                  setError(message(e));
                }
              }}
            >
              Logout
            </button>
          </Show>
        </div>
      </header>
      <aside classList={{ sidebar: true, open: mobile() }}>
        <For each={navigation}>
          {(group) => (
            <section>
              <h2>{group.title}</h2>
              <For each={group.links}>
                {(link) => (
                  <Show
                    when={
                      actor.data?.permissions.includes(link.permission) &&
                      (link.path === "/" || features.some((feature) => feature.path === link.path))
                    }
                  >
                    <A href={link.path} activeClass="selected" end onClick={() => setMobile(false)}>
                      <Icon name={link.icon} />
                      {link.title}
                    </A>
                  </Show>
                )}
              </For>
            </section>
          )}
        </For>
      </aside>
      <main class="workspace">
        <Show when={error()}>
          <p role="alert">{error()}</p>
        </Show>
        <Show when={!actor.isPending} fallback={<p role="status">Memuat sesi...</p>}>
          <Show
            when={!actor.isError}
            fallback={
              <p role="alert">
                {message(actor.error)} <A href="/login">Login</A>
              </p>
            }
          >
            <Show when={allowed()} fallback={<p role="alert">Anda tidak memiliki akses.</p>}>
              {props.children}
            </Show>
          </Show>
        </Show>
      </main>
    </Show>
  );
}
