import { useEffect } from "react";
import { useI18n } from "./i18n";

/** Names the browser tab. Without a title it is the library's own name. */
export function useTitle(title?: string) {
  const { t } = useI18n();
  const site = t("app.title");
  useEffect(() => {
    document.title = title ? `${title} - ${site}` : site;
  }, [title, site]);
}

/** Tells screen readers which page opened, and starts the keyboard from its top. */
export function focusHeading() {
  const heading = document.querySelector<HTMLElement>("h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}
