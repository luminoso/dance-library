import { useI18n } from "@/lib/i18n";
import { Button } from "./ui/button";
import { tabClass } from "./ui/looks";

/** The first and last page, the current one and its neighbours. A gap of one page shows that page. */
function visiblePages(current: number, last: number): (number | "gap")[] {
  const shown = Array.from({ length: last }, (_, index) => index + 1).filter(
    (page) => page === 1 || page === last || Math.abs(page - current) <= 1,
  );
  return shown.flatMap((page, index) => {
    const skipped = page - (shown[index - 1] ?? 0) - 1;
    if (skipped === 0) return [page];
    return skipped === 1 ? [page - 1, page] : ["gap", page];
  });
}

const PAGE_CLASS = "min-w-11 tabular-nums lg:min-w-0";

export function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}) {
  const { t } = useI18n();
  if (pageCount <= 1) return null;

  return (
    <nav
      aria-label={t("pagination.label")}
      className="mt-8 flex flex-wrap items-center justify-center gap-2"
    >
      <Button
        size="sm"
        variant="secondary"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        {t("pagination.previous")}
      </Button>
      {visiblePages(page, pageCount).map((shown, index) =>
        shown === "gap" ? (
          <span key={`gap-${index}`} className="px-2 text-ink-muted">
            ...
          </span>
        ) : shown === page ? (
          // A selection, so it takes the tab's look rather than the amber fill.
          <span
            key={shown}
            aria-current="page"
            className={tabClass(
              true,
              `inline-flex min-h-11 items-center justify-center px-3 py-2 lg:min-h-0 ${PAGE_CLASS}`,
            )}
          >
            {shown}
          </span>
        ) : (
          <Button
            key={shown}
            size="sm"
            variant="secondary"
            className={PAGE_CLASS}
            aria-label={t("pagination.page", { page: shown })}
            onClick={() => onChange(shown)}
          >
            {shown}
          </Button>
        ),
      )}
      <Button
        size="sm"
        variant="secondary"
        disabled={page === pageCount}
        onClick={() => onChange(page + 1)}
      >
        {t("pagination.next")}
      </Button>
    </nav>
  );
}
