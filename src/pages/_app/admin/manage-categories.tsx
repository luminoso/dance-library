import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { CategoryType } from "@shared/types";
import { NameManager } from "@/components/admin/name-manager";
import { Panel } from "@/components/ui/panel";
import { Tabs } from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n";
import { useTitle } from "@/lib/page";

export const Route = createFileRoute("/_app/admin/manage-categories")({
  component: ManageCategories,
});

function ManageCategories() {
  const { t } = useI18n();
  const [type, setType] = useState<CategoryType>("class");
  useTitle(t("manageCategories.title"));
  return (
    <Panel>
      <h1 className="mb-6 text-display">{t("manageCategories.title")}</h1>
      <Tabs<CategoryType>
        label={t("manageCategories.title")}
        value={type}
        onChange={setType}
        tabs={[
          { value: "class", label: t("manageCategories.classLevelsTab") },
          { value: "event", label: t("manageCategories.eventsTab") },
        ]}
      >
        <NameManager key={type} kind={type} />
      </Tabs>
    </Panel>
  );
}
