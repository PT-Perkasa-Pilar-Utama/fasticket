export function FileIcon(props: { name: "image" | "download" | "view" }) {
  const paths = {
    image: "M3 3h18v18H3z M3 16l5-5 4 4 3-3 6 6 M9 7h.01",
    download: "M12 3v12 M7 10l5 5 5-5 M3 16v5h18v-5",
    view: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  };
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.3"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={paths[props.name]} />
    </svg>
  );
}
