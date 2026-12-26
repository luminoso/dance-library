import { createFileRoute } from "@tanstack/react-router";
import { NameManager } from "@/components/admin/name-manager";
import { Panel } from "@/components/ui/panel";
import { useI18n } from "@/lib/i18n";
import { useTitle } from "@/lib/page";

export const Route = createFileRoute("/_app/admin/manage-moves")({ component: ManageMoves });

function ManageMoves() {
  const { t } = useI18n();
  useTitle(t("manageTags.title_move"));
  return (
    <Panel>
      <h1 className="mb-6 text-display">{t("manageTags.title_move")}</h1>
      <NameManager kind="move" />
    </Panel>
  );
}
