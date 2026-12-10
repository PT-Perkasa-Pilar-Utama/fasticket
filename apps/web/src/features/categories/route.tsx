import { Toast } from "../../components/feedback";
import { PageHeading } from "../../components/ui";
import { useCategories } from "./state";
import { CategoryDialogs, CategoryFilters, CategoryResults } from "./views";
import "./categories.css";

function Categories() {
  const m = useCategories();
  return (
    <>
      <PageHeading
        title="Category Management"
        subtitle="Organize and maintain categories to support consistent classification."
        action="New Category"
        canCreate={m.can("create")}
        onAction={() => {
          m.setNotice("");
          m.setForm({});
        }}
      />
      <Toast text={m.notice()} onDismiss={() => m.setNotice("")} />
      <CategoryFilters model={m} />
      <CategoryResults model={m} />
      <CategoryDialogs model={m} />
    </>
  );
}
export default { path: "/categories", component: Categories };
