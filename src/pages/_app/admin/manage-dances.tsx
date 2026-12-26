import { createFileRoute } from "@tanstack/react-router";
import { NameManager } from "@/components/admin/name-manager";
import { Panel } from "@/components/ui/panel";
import { useI18n } from "@/lib/i18n";
import { useTitle } from "@/lib/page";

export const Route = createFileRoute("/_app/admin/manage-dances")({ component: ManageDances });

function ManageDances() {
  const { t } = useI18n();
  useTitle(t("manageTags.title_dance"));
  return (
    <Panel>
      <h1 className="mb-6 text-display">{t("manageTags.title_dance")}</h1>
      <NameManager kind="dance" />
    </Panel>
  );
}
