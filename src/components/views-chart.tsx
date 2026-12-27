import { useState } from "react";
import type { StatsBucket } from "@shared/types";
import { formatDay } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { COMPACT_CELL_CLASS, ROW_CLASS, TH_CLASS } from "./ui/table";

/** A bar for each day or month, and the same numbers in a table for whoever cannot see or point at the bars. */
export function ViewsChart({ buckets }: { buckets: StatsBucket[] }) {
  const { t, language } = useI18n();
  const [pointed, setPointed] = useState<number>();
  const [isOpen, setIsOpen] = useState(false);

  const highest = Math.max(...buckets.map(({ views }) => views));
  const isDaily = buckets[0]!.start.length > 7;
  const nameOf = ({ start }: StatsBucket) =>
    formatDay(
      start,
      language,
      isDaily ? { day: "numeric", month: "long" } : { month: "long", year: "numeric" },
    );
  const shown = (pointed !== undefined && buckets[pointed]) || undefined;
  const read = shown ?? buckets.find(({ views }) => views === highest)!;

  return (
    <section>
      <h2 className="text-h3 text-ink">{t("stats.viewsOverTime")}</h2>
      <div aria-hidden="true">
        <p className="mt-1 min-h-10 text-small text-ink-muted tabular-nums sm:min-h-0">
          {!shown && `${t("stats.highest")}: `}
          {t("stats.reading", {
            date: nameOf(read),
            views: read.views.toLocaleString(language),
            visits: read.visits.toLocaleString(language),
          })}
        </p>
        <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-micro text-ink-muted tabular-nums">
          <div className="flex flex-col justify-between text-right">
            <span className="-mt-2">{highest.toLocaleString(language)}</span>
            {highest > 0 && <span className="-mb-2">0</span>}
          </div>
          {/* A finger that lifts leaves the last bar it touched on show. */}
          <div
            className="flex h-40 border-y border-hairline lg:h-56"
            onPointerLeave={(event) => event.pointerType === "mouse" && setPointed(undefined)}
          >
            {buckets.map(({ start, views }, index) => (
              // The whole column answers, because most bars are narrower than a finger and some have no height.
              <div
                key={start}
                className="flex min-w-0 flex-1 items-end justify-center"
                onPointerEnter={() => setPointed(index)}
              >
                <div
                  className={`w-3/4 max-w-6 transition ${pointed === index ? "bg-ink" : "bg-ink-muted"} ${views > 0 ? "min-h-0.5" : ""}`}
                  style={{ height: `${(views / (highest || 1)) * 100}%` }}
                />
              </div>
            ))}
          </div>
          <div className="col-start-2 mt-2 flex justify-between gap-4">
            <span>{nameOf(buckets[0]!)}</span>
            {buckets.length > 1 && <span className="text-right">{nameOf(buckets.at(-1)!)}</span>}
          </div>
        </div>
      </div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="mt-2 min-h-11 text-small text-ink-muted transition hover:text-ink hover:underline lg:min-h-0"
      >
        {t(isOpen ? "stats.hideNumbers" : "stats.showNumbers")}
      </button>
      {isOpen && (
        <table className="mt-2 w-full">
          <caption className="sr-only">{t("stats.viewsOverTime")}</caption>
          <thead>
            <tr>
              <th scope="col" className={`${TH_CLASS} ${COMPACT_CELL_CLASS}`}>
                {t(isDaily ? "stats.day" : "stats.month")}
              </th>
              {(["views", "visits"] as const).map((column) => (
                <th
                  key={column}
                  scope="col"
                  className={`${TH_CLASS} ${COMPACT_CELL_CLASS} text-right`}
                >
                  {t(`stats.${column}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {buckets.map((bucket) => (
              <tr key={bucket.start} className={`${ROW_CLASS} text-small text-ink tabular-nums`}>
                <td className={COMPACT_CELL_CLASS}>{nameOf(bucket)}</td>
                <td className={`${COMPACT_CELL_CLASS} text-right`}>
                  {bucket.views.toLocaleString(language)}
                </td>
                <td className={`${COMPACT_CELL_CLASS} text-right`}>
                  {bucket.visits.toLocaleString(language)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
