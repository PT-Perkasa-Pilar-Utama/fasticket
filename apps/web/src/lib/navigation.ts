interface NavigationLink {
  title: string;
  path: string;
  icon: string;
  permission: string;
}

export const navigation: { title: string; links: NavigationLink[] }[] = [
  {
    title: "Tickets",
    links: [
      { title: "Dashboard", path: "/", icon: "dashboard", permission: "ticket.read" },
      { title: "All Tickets", path: "/tickets", icon: "ticket", permission: "ticket.read" },
    ],
  },
  {
    title: "Admin Tools",
    links: [
      { title: "Users", path: "/users", icon: "users", permission: "user.read" },
      { title: "Roles", path: "/roles", icon: "role", permission: "role.read" },
      {
        title: "Division Management",
        path: "/divisions",
        icon: "division",
        permission: "division.read",
      },
      {
        title: "Record Activity",
        path: "/audit",
        icon: "record",
        permission: "role.assign_permission",
      },
    ],
  },
  {
    title: "Projects",
    links: [
      { title: "Projects", path: "/projects", icon: "project", permission: "project.read" },
      {
        title: "Category Management",
        path: "/categories",
        icon: "category",
        permission: "category.read",
      },
    ],
  },
];

export function visibleNavigation(
  permissions: readonly string[],
  availablePaths: readonly string[],
) {
  return navigation
    .map((group) => ({
      title: group.title,
      links: group.links.filter(
        (link) =>
          permissions.includes(link.permission) &&
          (link.path === "/" || availablePaths.includes(link.path)),
      ),
    }))
    .filter((group) => group.links.length > 0);
}

export function routeAllowed(path: string, permissions: readonly string[]): boolean {
  const link = navigation
    .flatMap((group) => group.links)
    .find((item) => path === item.path || (item.path !== "/" && path.startsWith(`${item.path}/`)));
  return Boolean(link && permissions.includes(link.permission));
}
