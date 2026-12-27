import { createFileRoute } from "@tanstack/react-router";
import { TextPage } from "@/components/text-page";
import { privacy } from "@/lib/legal";

export const Route = createFileRoute("/privacy")({ component: Privacy });

function Privacy() {
  return <TextPage text={privacy} />;
}
