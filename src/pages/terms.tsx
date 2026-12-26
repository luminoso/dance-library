import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";
import { terms } from "@/lib/legal";

export const Route = createFileRoute("/terms")({ component: Terms });

function Terms() {
  return <LegalPage text={terms} />;
}
