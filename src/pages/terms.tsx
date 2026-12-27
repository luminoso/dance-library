import { createFileRoute } from "@tanstack/react-router";
import { TextPage } from "@/components/text-page";
import { terms } from "@/lib/legal";

export const Route = createFileRoute("/terms")({ component: Terms });

function Terms() {
  return <TextPage text={terms} />;
}
