import { Toast } from "../../components/feedback";
import { PageHeading } from "../../components/ui";
import { useProjects } from "./state";
import { ProjectDialogs, ProjectFilters, ProjectResults } from "./views";
import "./projects.css";

function Projects() {
  const m = useProjects();
  return (
    <>
      <PageHeading
        title="All Project"
        subtitle="Administer projects to support effective planning and coordination."
        action="Add Project"
        canCreate={m.can("create")}
        onAction={() => {
          m.setNotice("");
          m.setForm({});
        }}
      />
      <Toast text={m.notice()} onDismiss={() => m.setNotice("")} />
      <ProjectFilters model={m} />
      <ProjectResults model={m} />
      <ProjectDialogs model={m} />
    </>
  );
}
export default { path: "/projects", component: Projects };
