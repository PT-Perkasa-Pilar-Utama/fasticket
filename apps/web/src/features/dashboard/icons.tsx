export function StatusIcon(props: { status: string }) {
  const paths: Record<string, string> = {
    "All Tickets": "M3 3h18v18H3z M3 12h18 M12 3v18",
    Open: "M5 4 3 18h18L19 4 M3 14h5l2 3h4l2-3h5",
    Acknowledged: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
    "In Progress": "M20 7V2l-3 3a9 9 0 1 0 3 11 M20 7h-5",
    Pending: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2",
    Fixed: "m5 12 4 4 10-10",
    Done: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 12l3 3 5-6",
  };
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      stroke-width="1.4"
      aria-hidden="true"
    >
      <path d={paths[props.status]} />
    </svg>
  );
}
