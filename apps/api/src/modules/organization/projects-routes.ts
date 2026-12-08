import {
  CreateProjectInputSchema,
  IdParamSchema,
  MAX_PAGE_SIZE,
  ProjectSortFieldSchema,
  SortOrderSchema,
  UpdateProjectInputSchema,
} from "@fasticket/shared";
import { Elysia, t } from "elysia";
import { authorizeRequest, type SessionResolver } from "../../shared/auth";
import { createRequestId, extractRequestMeta } from "../../shared/http";
import { resolveActorFromSession } from "../users/service";
import { type ProjectsService, projectsService } from "./projects-service";

const ProjectsListRouteQuerySchema = t.Object(
  {
    q: t.Optional(t.String({ minLength: 1, maxLength: 160 })),
    page: t.Optional(t.Numeric({ minimum: 1 })),
    pageSize: t.Optional(t.Numeric({ minimum: 1, maximum: MAX_PAGE_SIZE })),
    sort: t.Optional(ProjectSortFieldSchema),
    order: t.Optional(SortOrderSchema),
  },
  { additionalProperties: false },
);

export function createProjectsRoutes(
  service: ProjectsService = projectsService,
  resolveSession: SessionResolver = resolveActorFromSession,
) {
  return new Elysia({ name: "projects-routes", prefix: "/api/v1/projects" })
    .get(
      "/",
      async ({ request, query }) => {
        await authorizeRequest(request, "project", "read", resolveSession);
        return service.listProjects(query);
      },
      { query: ProjectsListRouteQuerySchema },
    )
    .post(
      "/",
      async ({ request, body, set }) => {
        const actor = await authorizeRequest(request, "project", "create", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const created = await service.createProject(actor, body, meta);
        set.status = 201;
        return { data: created };
      },
      { body: CreateProjectInputSchema },
    )
    .patch(
      "/:id",
      async ({ request, params, body }) => {
        const actor = await authorizeRequest(request, "project", "update", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        const updated = await service.updateProject(actor, params.id, body, meta);
        return { data: updated };
      },
      { params: IdParamSchema, body: UpdateProjectInputSchema },
    )
    .delete(
      "/:id",
      async ({ request, params, set }) => {
        const actor = await authorizeRequest(request, "project", "delete", resolveSession);
        const meta = extractRequestMeta(request, createRequestId());
        await service.deleteProject(actor, params.id, meta);
        set.status = 204;
        return null;
      },
      { params: IdParamSchema },
    );
}

export const projectsRoutes = createProjectsRoutes();
