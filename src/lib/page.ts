import { useEffect } from "react";
import { useI18n } from "./i18n";

export type PageText = {
  title: string;
  sections: { heading: string; body: string; links?: { label: string; href: string }[] }[];
};

/** Names the browser tab. Without a title it is the library's own name. */
export function useTitle(title?: string) {
  const { t } = useI18n();
  const site = t("app.title");
  useEffect(() => {
    document.title = title ? `${title} - ${site}` : site;
  }, [title, site]);
}

/** Brings the top of something into view, at once for whoever wants less motion. */
export const scrollToTopOf = (element: Element | null | undefined) =>
  element?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });

/** Tells screen readers which page opened, and starts the keyboard from its top. */
export function focusHeading() {
  const heading = document.querySelector<HTMLElement>("h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}
