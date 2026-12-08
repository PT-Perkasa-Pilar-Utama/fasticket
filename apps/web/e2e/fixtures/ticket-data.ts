import type { TicketRow } from "../../src/features/ticket-create/api";
export function initialTicketFixtures(): TicketRow[] {
  const samples: Omit<TicketRow, "id" | "code">[] = [
    {
      title: "Reset kata sandi",
      category: { id: "Account Access", name: "Account Access" },
      status: "Open",
      createdAt: "2026-11-30T08:00:00+07:00",
    },
    {
      title: "Ganti keyboard",
      category: { id: "Hardware", name: "Hardware" },
      status: "Acknowledged",
      createdAt: "2026-11-30T07:00:00+07:00",
    },
    {
      title: "Instal aplikasi",
      category: { id: "Software", name: "Software" },
      status: "Done",
      createdAt: "2026-11-29T08:00:00+07:00",
    },
    {
      title: "Koneksi Wi-Fi",
      category: { id: "Network", name: "Network" },
      status: "Acknowledged",
      createdAt: "2026-11-28T08:00:00+07:00",
    },
    {
      title: "Sinkronisasi email",
      category: { id: "Email", name: "Email" },
      status: "In Progress",
      createdAt: "2026-11-27T08:00:00+07:00",
    },
    {
      title: "Ekspor laporan",
      category: { id: "Data Request", name: "Data Request" },
      status: "Fixed",
      createdAt: "2026-11-26T08:00:00+07:00",
    },
    {
      title: "Akses printer",
      category: { id: "General Support", name: "General Support" },
      status: "Pending",
      createdAt: "2026-11-25T08:00:00+07:00",
    },
  ];
  return samples.map((ticket, index) => ({
    ...ticket,
    id: `fixture-ticket-${index + 1}`,
    code: `TKT-${ticket.createdAt.slice(0, 10).replaceAll("-", "")}-${String(142 - index).padStart(4, "0")}`,
  }));
}
