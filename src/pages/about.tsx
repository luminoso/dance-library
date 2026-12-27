import { createFileRoute } from "@tanstack/react-router";
import { TextPage } from "@/components/text-page";
import { about } from "@/lib/about";

export const Route = createFileRoute("/about")({ component: About });

function About() {
  return <TextPage text={about} />;
}
