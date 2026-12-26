import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AuditEvent } from "@shared/types";
import { LoadError } from "@/components/load-error";
import { Pagination } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { Badge, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { CELL_CLASS, ROW_CLASS, SortHeader, TableSkeleton, TH_CLASS } from "@/components/ui/table";
import {
  AUDIT_GROUPS,
  auditGroup,
  auditMatcher,
  EMPTY_AUDIT_FILTERS,
  renderAuditChanges,
  renderAuditEvent,
} from "@/lib/audit-event";
import { formatMoment } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { useTitle } from "@/lib/page";
import { auditQuery } from "@/lib/queries";
import { clampPage } from "@/lib/search";

export const Route = createFileRoute("/_app/admin/audit-log")({ component: AuditLog });

const PER_PAGE = 50;
const NO_EVENTS: AuditEvent[] = [];
const HEAD_CLASS = "sticky top-0 bg-surface";

function AuditLog() {
  const { t, language } = useI18n();
  useTitle(t("auditLog.title"));
  const { data, error, refetch, isFetching } = useQuery({
    ...auditQuery,
    refetchOnMount: "always",
  });
  const events = data?.data ?? NO_EVENTS;
  const [filters, setFilters] = useState(EMPTY_AUDIT_FILTERS);
  const [oldestFirst, setOldestFirst] = useState(false);
  const [page, setPage] = useState(1);
  const scrollBox = useRef<HTMLDivElement>(null);

  const toStart = () => {
    setPage(1);
    scrollBox.current?.scrollTo({ top: 0 });
  };
  const setFilter = (patch: Partial<typeof EMPTY_AUDIT_FILTERS>) => {
    setFilters({ ...filters, ...patch });
    toStart();
  };

  const rows = useMemo(
    () =>
      events.map((event) => ({
        event,
        text: renderAuditEvent(event, t),
        changes: renderAuditChanges(event, t),
        group: auditGroup(event),
        time: new Date(event.timestamp).getTime(),
      })),
    [events, t],
  );
  const people = useMemo(
    () => [...new Set(events.map((event) => event.userName))].sort((a, b) => a.localeCompare(b)),
    [events],
  );
  const groups = [...Object.keys(AUDIT_GROUPS), "other"].filter((group) =>
    rows.some((row) => row.group === group),
  );
  const matches = auditMatcher(filters);
  const shown = rows
    .filter((row) => matches(row.event, row.text))
    .sort((a, b) => (oldestFirst ? a.time - b.time : b.time - a.time));

  return (
    <Panel>
      <h1 className="mb-6 text-display">{t("auditLog.title")}</h1>

      <div className="mb-4 grid gap-4 sm:flex sm:flex-wrap sm:items-end">
        <Input
          type="search"
          aria-label={t("auditLog.filters.search")}
          placeholder={t("auditLog.filters.search")}
          value={filters.search}
          onChange={(event) => setFilter({ search: event.target.value })}
          className="min-w-48 flex-1"
        />
        <Select
          aria-label={t("auditLog.columns.who")}
          value={filters.who}
          onChange={(event) => setFilter({ who: event.target.value })}
          className="max-w-full"
        >
          <option value="">{t("auditLog.filters.everyone")}</option>
          {people.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
        <Select
          aria-label={t("auditLog.columns.type")}
          value={filters.type}
          onChange={(event) => setFilter({ type: event.target.value })}
          className="max-w-full"
        >
          <option value="">{t("auditLog.filters.allTypes")}</option>
          {groups.map((group) => (
            <option key={group} value={group}>
              {t(`auditLog.groups.${group}`)}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label look="filter" htmlFor="audit-from">
              {t("auditLog.filters.from")}
            </Label>
            <Input
              id="audit-from"
              type="date"
              value={filters.from}
              max={filters.to}
              onChange={(event) => setFilter({ from: event.target.value })}
              className="w-full tabular-nums"
            />
          </div>
          <div>
            <Label look="filter" htmlFor="audit-to">
              {t("auditLog.filters.to")}
            </Label>
            <Input
              id="audit-to"
              type="date"
              value={filters.to}
              min={filters.from}
              onChange={(event) => setFilter({ to: event.target.value })}
              className="w-full tabular-nums"
            />
          </div>
        </div>
        {Object.values(filters).some(Boolean) && (
          <Button variant="secondary" onClick={() => setFilter(EMPTY_AUDIT_FILTERS)}>
            {t("filter.reset")}
          </Button>
        )}
      </div>

      {!data && error ? (
        <LoadError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />
      ) : (
        <>
          <output
            className={
              !data
                ? "sr-only"
                : shown.length > 0
                  ? "mb-2 block text-small text-ink-muted tabular-nums"
                  : "block py-4 text-body text-ink-muted"
            }
          >
            {!data
              ? t("common.loading")
              : shown.length === 1
                ? t("auditLog.countOne")
                : shown.length > 1
                  ? t("auditLog.count", { count: shown.length })
                  : t(events.length > 0 ? "auditLog.noMatches" : "auditLog.noEntries")}
          </output>

          {(!data || shown.length > 0) && (
            // The focus goes here when the page changes. On a phone the name sits under the time, so the
            // sentence is in sight.
            <div
              ref={scrollBox}
              tabIndex={-1}
              className="max-h-[70vh] overflow-auto outline-hidden"
            >
              <table className="w-full">
                <thead>
                  <tr>
                    <SortHeader
                      direction={oldestFirst ? "ascending" : "descending"}
                      onSort={() => {
                        setOldestFirst(!oldestFirst);
                        toStart();
                      }}
                      className={HEAD_CLASS}
                    >
                      {t("auditLog.columns.when")}
                    </SortHeader>
                    {["who", "type", "what"].map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className={`${TH_CLASS} ${HEAD_CLASS} ${CELL_CLASS} ${column === "what" ? "" : "max-md:hidden"}`}
                      >
                        {t(`auditLog.columns.${column}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                {data ? (
                  <tbody key="rows" className="transition duration-entrance starting:opacity-0">
                    {shown
                      .slice((page - 1) * PER_PAGE, page * PER_PAGE)
                      .map(({ event, text, changes, group }) => (
                        <tr key={event.id} className={`${ROW_CLASS} align-top text-small`}>
                          <td
                            className={`${CELL_CLASS} text-ink-muted tabular-nums md:whitespace-nowrap`}
                          >
                            {formatMoment(event.timestamp, language)}
                            <span className="block text-ink md:hidden">{event.userName}</span>
                          </td>
                          <td className={`${CELL_CLASS} whitespace-nowrap text-ink max-md:hidden`}>
                            {event.userName}
                          </td>
                          <td className={`${CELL_CLASS} max-md:hidden`}>
                            <Badge className="whitespace-nowrap">
                              {t(`auditLog.groups.${group}`)}
                            </Badge>
                          </td>
                          <td className={`${CELL_CLASS} text-ink`}>
                            <EventText event={event} text={text} changes={changes} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                ) : (
                  <TableSkeleton rows={5} widths={["w-32", "w-20", "w-16", "w-64"]} />
                )}
              </table>
            </div>
          )}

          {data && data.total > events.length && (
            <p className="mt-2 text-micro text-ink-muted tabular-nums">
              {t("auditLog.truncated", { shown: events.length, total: data.total })}
            </p>
          )}
          <Pagination
            page={page}
            pageCount={clampPage(Infinity, shown.length, PER_PAGE)}
            onChange={(next) => {
              setPage(next);
              scrollBox.current?.scrollTo({ top: 0 });
              scrollBox.current?.focus({ preventScroll: true });
            }}
          />
        </>
      )}
    </Panel>
  );
}

/** One sentence; an edited video folds what changed behind a button. */
function EventText({
  event,
  text,
  changes,
}: {
  event: AuditEvent;
  text: string;
  changes: string[];
}) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  // Two lines often hold every change, and then there is nothing more to show.
  const line = useRef<HTMLParagraphElement>(null);
  const [isCut, setIsCut] = useState(false);
  useLayoutEffect(() => {
    const element = line.current;
    if (!element) return;
    const measure = () => setIsCut(element.scrollHeight > element.clientHeight);
    measure();
    void document.fonts.ready.then(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, isOpen]);

  if (changes.length === 0) return <p className="wrap-anywhere">{text}</p>;
  return (
    <>
      {isOpen ? (
        <>
          <p>
            {renderAuditEvent({ ...event, operands: { ...event.operands, changes: undefined } }, t)}
          </p>
          <ul className="mt-1 wrap-anywhere">
            {changes.map((change, index) => (
              <li key={index}>{change}</li>
            ))}
          </ul>
        </>
      ) : (
        <p ref={line} className="line-clamp-2">
          {text}
        </p>
      )}
      {(isCut || isOpen) && (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="min-h-11 text-micro text-ink-muted transition hover:text-ink hover:underline lg:mt-1 lg:min-h-0"
        >
          {t(isOpen ? "auditLog.hideChanges" : "auditLog.showChanges")}
        </button>
      )}
    </>
  );
}
