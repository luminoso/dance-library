import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { STATS_PERIODS, type StatsPeriod, type StatsResponse } from "@shared/types";
import { LoadError } from "@/components/load-error";
import { TAB_ROW_CLASS, tabClass } from "@/components/ui/looks";
import { Bar, Panel } from "@/components/ui/panel";
import { COMPACT_CELL_CLASS, ROW_CLASS, TH_CLASS } from "@/components/ui/table";
import { ViewsChart } from "@/components/views-chart";
import { formatDay } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { useTitle } from "@/lib/page";
import { statsQuery } from "@/lib/queries";
import { statsSearch } from "@/lib/search";

export const Route = createFileRoute("/_app/admin/stats")({
  validateSearch: statsSearch,
  component: Statistics,
});

const LINK_CLASS =
  "wrap-anywhere text-ink underline decoration-hairline underline-offset-4 transition hover:decoration-ink";

const longDay = (date: string, language: string) =>
  formatDay(date, language, { day: "numeric", month: "long", year: "numeric" });

function Statistics() {
  const { t, language } = useI18n();
  useTitle(t("stats.title"));
  const { period = "30d" } = Route.useSearch();
  const { data, error, refetch, isFetching, isPlaceholderData } = useQuery({
    ...statsQuery(period),
    refetchOnMount: "always",
  });

  return (
    <div className="space-y-8">
      <Panel aria-busy={isFetching}>
        <h1 className="mb-2 text-display">{t("stats.title")}</h1>
        <p className="mb-6 max-w-prose text-small text-ink-muted">
          {t("stats.about")}
          {data?.since &&
            ` ${t("stats.since", {
              date: longDay(data.since, language),
            })}`}
        </p>
        {data && !data.since ? (
          <>
            <h2 className="text-h2 text-ink">{t("stats.empty")}</h2>
            <p className="mt-2 text-body text-ink-muted">{t("stats.emptyBody")}</p>
          </>
        ) : (
          <>
            <Periods current={period} />
            {data ? (
              <div
                className={`transition duration-entrance starting:opacity-0 ${isPlaceholderData ? "opacity-50" : ""}`}
              >
                <InPeriod stats={data} />
              </div>
            ) : error ? (
              <LoadError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />
            ) : (
              <>
                <div className="grid grid-cols-3 gap-4">
                  {STATS_PERIODS.map((name) => (
                    <Bar key={name} className="h-12" />
                  ))}
                </div>
                <Bar className="mt-8 h-60 w-full" />
              </>
            )}
          </>
        )}
        <output className="sr-only">{!data && !error && t("common.loading")}</output>
      </Panel>
      {data?.since && <People people={data.people} since={data.since} />}
    </div>
  );
}

function Periods({ current }: { current: StatsPeriod }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t("stats.period")} className={`mb-6 flex gap-2 ${TAB_ROW_CLASS}`}>
      {STATS_PERIODS.map((period) => (
        <Link
          key={period}
          to="/admin/stats"
          search={statsSearch({ period })}
          activeOptions={{ exact: true }}
          resetScroll={false}
          className={tabClass(
            period === current,
            "inline-flex min-h-11 items-center px-4 py-2 focus-visible:-outline-offset-2 lg:min-h-0",
          )}
        >
          {t(`stats.periods.${period}`)}
        </Link>
      ))}
    </nav>
  );
}

function InPeriod({ stats: { totals, buckets, videos, events } }: { stats: StatsResponse }) {
  const { t, language } = useI18n();
  return (
    <>
      <dl className="mb-8 grid grid-cols-3 gap-4">
        {(["views", "visits", "activePeople"] as const).map((total) => (
          <div key={total} className="flex flex-col-reverse justify-end">
            <dt className="text-small text-ink-muted">{t(`stats.${total}`)}</dt>
            <dd className="text-h1 text-ink">{totals[total].toLocaleString(language)}</dd>
          </div>
        ))}
      </dl>
      <ViewsChart buckets={buckets} />
      <div className="mt-8 grid gap-8 xl:grid-cols-2">
        <Ranking title={t("stats.topVideos")} column={t("stats.video")}>
          {videos.map(({ id, name, count }) => (
            <Row key={id} count={count}>
              <Link to="/video/$id" params={{ id }} className={LINK_CLASS}>
                {name}
              </Link>
            </Row>
          ))}
        </Ranking>
        <Ranking title={t("stats.topEvents")} column={t("stats.event")}>
          {events.map(({ name, count }) => (
            <Row key={name} count={count}>
              <Link to="/" search={{ category: `event:${name}` }} className={LINK_CLASS}>
                {name}
              </Link>
            </Row>
          ))}
        </Ranking>
      </div>
    </>
  );
}

function Ranking({
  title,
  column,
  children,
}: {
  title: string;
  column: string;
  children: ReactNode[];
}) {
  const { t } = useI18n();
  return (
    <section className="min-w-0">
      <h2 className="mb-2 text-h3 text-ink">{title}</h2>
      {children.length === 0 ? (
        <p className="text-body text-ink-muted">{t("stats.nothingViewed")}</p>
      ) : (
        <table className="w-full">
          <thead>
            <tr>
              <th scope="col" className={`${TH_CLASS} ${COMPACT_CELL_CLASS}`}>
                {column}
              </th>
              <th scope="col" className={`${TH_CLASS} ${COMPACT_CELL_CLASS} text-right`}>
                {t("stats.views")}
              </th>
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      )}
    </section>
  );
}

function Row({ count, children }: { count: number; children: ReactNode }) {
  const { language } = useI18n();
  return (
    <tr className={`${ROW_CLASS} text-small`}>
      <td className={COMPACT_CELL_CLASS}>{children}</td>
      <td className={`${COMPACT_CELL_CLASS} text-right text-ink tabular-nums`}>
        {count.toLocaleString(language)}
      </td>
    </tr>
  );
}

/** In a panel of its own, because the period does not change it. */
function People({ people, since }: { people: StatsResponse["people"]; since: string }) {
  const { t, language } = useI18n();
  const day = (date: string) => formatDay(date, language);
  return (
    <Panel>
      <h2 className="text-h2 text-ink">{t("stats.topPeople")}</h2>
      <p className="mt-2 mb-4 max-w-prose text-small text-ink-muted">
        {t("stats.peopleNote", {
          date: longDay(since, language),
        })}
      </p>
      {people.length === 0 ? (
        <p className="text-body text-ink-muted">{t("stats.nobody")}</p>
      ) : (
        <table className="w-full">
          <thead>
            <tr>
              <th scope="col" className={`${TH_CLASS} ${COMPACT_CELL_CLASS}`}>
                {t("stats.person")}
              </th>
              {["views", "visits"].map((column) => (
                <th
                  key={column}
                  scope="col"
                  className={`${TH_CLASS} ${COMPACT_CELL_CLASS} text-right`}
                >
                  {t(`stats.${column}`)}
                </th>
              ))}
              <th
                scope="col"
                className={`${TH_CLASS} ${COMPACT_CELL_CLASS} text-right max-md:hidden`}
              >
                {t("stats.lastVisit")}
              </th>
            </tr>
          </thead>
          <tbody>
            {people.map(({ id, name, views, visits, lastVisit }) => (
              <tr key={id} className={`${ROW_CLASS} text-small text-ink tabular-nums`}>
                <td className={`${COMPACT_CELL_CLASS} wrap-anywhere`}>
                  {name}
                  <span className="block text-ink-muted md:hidden">
                    {t("stats.lastVisit")}:{" "}
                    <span className="whitespace-nowrap">{day(lastVisit)}</span>
                  </span>
                </td>
                <td className={`${COMPACT_CELL_CLASS} text-right`}>
                  {views.toLocaleString(language)}
                </td>
                <td className={`${COMPACT_CELL_CLASS} text-right`}>
                  {visits.toLocaleString(language)}
                </td>
                <td className={`${COMPACT_CELL_CLASS} text-right text-ink-muted max-md:hidden`}>
                  {day(lastVisit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
