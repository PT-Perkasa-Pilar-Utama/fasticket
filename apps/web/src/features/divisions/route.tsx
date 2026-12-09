import { Toast } from "../../components/feedback";
import { PageHeading } from "../../components/ui";
import { useDivisions } from "./state";
import { DivisionDialogs, DivisionFilters, DivisionResults } from "./views";
import "./divisions.css";

function Divisions() {
  const m = useDivisions();
  return (
    <>
      <PageHeading
        title="Division Management"
        subtitle="Manage divisions to maintain a structured and coordinated organization."
        action="New Division"
        canCreate={m.can("create")}
        onAction={() => {
          m.setNotice("");
          m.setForm({});
        }}
      />
      <Toast text={m.notice()} onDismiss={() => m.setNotice("")} />
      <DivisionFilters model={m} />
      <DivisionResults model={m} />
      <DivisionDialogs model={m} />
    </>
  );
}
export default { path: "/divisions", component: Divisions };
