import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";
import { privacy } from "@/lib/legal";

export const Route = createFileRoute("/privacy")({ component: Privacy });

function Privacy() {
  return <LegalPage text={privacy} />;
}
