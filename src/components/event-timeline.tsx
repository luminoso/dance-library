import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Plus } from "lucide-react";
import type { EventSummary } from "@shared/types";
import { formatDay } from "@/lib/dates";
import { eventsByYear, type EventYear } from "@/lib/event-years";
import { useI18n } from "@/lib/i18n";
import { scrollToTopOf } from "@/lib/page";
import { eventsQuery } from "@/lib/queries";
import { useUser } from "@/lib/session";
import { LoadError } from "./load-error";
import { Button, buttonClass } from "./ui/button";
import { Badge, Bar, Panel } from "./ui/panel";
import {
  CARD_CLASS,
  CARD_LINK_CLASS,
  CardSkeleton,
  GRID_CLASS,
  MAX_CHIPS,
  Thumbnail,
  useThumbnailMorph,
} from "./video-card";

// From lg the year stands beside its cards. The hairline between them belongs to the cards, so it runs on from year to year.
const YEAR_CLASS = "scroll-mt-4 lg:grid lg:grid-cols-[9rem_minmax(0,1fr)]";
// The rule on its edge lies on the hairline and moves down it with the year, as the rail's marker does.
const YEAR_HEADER_CLASS =
  "mb-3 flex items-baseline justify-between gap-4 lg:sticky lg:top-4 lg:-mr-px lg:mb-8 lg:block lg:self-start lg:border-r-2 lg:border-ink-muted lg:pr-4";
const YEAR_CARDS_CLASS = "pb-8 lg:border-l lg:border-hairline lg:pl-8";

const sectionId = ({ year }: EventYear) => `year-${year ?? "none"}`;

/** Every Event as a card, year by year. shortcut: all on one page, give it pages when there are more than about 200. */
export function EventTimeline({ heading }: { heading: string }) {
  const { t } = useI18n();
  const { data, error, refetch, isFetching } = useQuery(eventsQuery);
  const years = eventsByYear(data?.events ?? []);
  const total = data?.events.length ?? 0;

  const jumpTo = (year: EventYear) => {
    const section = document.getElementById(sectionId(year));
    section?.querySelector("h2")?.focus({ preventScroll: true });
    // Not the heading: from lg it is sticky, so it can be in sight while its first cards are not.
    scrollToTopOf(section);
  };

  return (
    <div aria-busy={isFetching}>
      <div className="mb-4 flex items-center gap-4 lg:mb-6">
        <h1 className="text-h1 text-ink lg:text-display">{heading}</h1>
        {years.filter(({ year }) => year).length > 1 && (
          <nav aria-label={t("library.years")} className="flex min-w-0 gap-2 overflow-x-auto">
            {years.map((year) => (
              <Button
                key={sectionId(year)}
                variant="secondary"
                size="sm"
                className="shrink-0 tabular-nums focus-visible:-outline-offset-2"
                onClick={() => jumpTo(year)}
              >
                {year.year ?? t("library.undated")}
              </Button>
            ))}
          </nav>
        )}
      </div>
      <output className="sr-only">
        {data
          ? t(total === 1 ? "library.eventCountOne" : "library.eventCount", { count: total })
          : !error && t("common.loading")}
      </output>
      {data ? (
        total > 0 ? (
          <div className="transition duration-entrance starting:opacity-0">
            {years.map((year) => (
              <Year key={sectionId(year)} year={year} />
            ))}
          </div>
        ) : (
          <NoEvents />
        )
      ) : error ? (
        <LoadError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />
      ) : (
        <div className={YEAR_CLASS}>
          <div className={YEAR_HEADER_CLASS}>
            <Bar className="h-7 w-16" />
          </div>
          <div className={`${GRID_CLASS} ${YEAR_CARDS_CLASS}`}>
            {Array.from({ length: 4 }, (_, index) => (
              <CardSkeleton key={index} bars={["h-6 w-2/3", "h-5 w-1/2", "h-6 w-3/4"]} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Year({ year }: { year: EventYear }) {
  const { t } = useI18n();
  const { events, videoCount } = year;
  return (
    <section id={sectionId(year)} className={YEAR_CLASS}>
      <div className={YEAR_HEADER_CLASS}>
        <h2 tabIndex={-1} className="text-h2 text-ink tabular-nums lg:text-h1">
          {year.year ?? t("library.undated")}
        </h2>
        <p className="text-small text-ink-muted tabular-nums lg:mt-1">
          <span className="lg:block">
            {t(events.length === 1 ? "library.eventCountOne" : "library.eventCount", {
              count: events.length,
            })}
          </span>
          <span className="lg:hidden"> · </span>
          <span className="lg:block">
            {t(videoCount === 1 ? "library.countOne" : "library.count", { count: videoCount })}
          </span>
        </p>
      </div>
      <div className={`${GRID_CLASS} ${YEAR_CARDS_CLASS}`}>
        {events.map((event) => (
          <EventCard key={event.name} event={event} />
        ))}
      </div>
    </section>
  );
}

function EventCard({ event }: { event: EventSummary }) {
  const { language, t } = useI18n();
  const { thumbnail, nameThumbnail } = useThumbnailMorph();
  const { name, count, date, youtubeVideoId, videoId, dances } = event;
  const hiddenDances = dances.length - MAX_CHIPS;
  const meta = [
    date && formatDay(date, language, { year: "numeric", month: "long" }),
    t(count === 1 ? "library.countOne" : "library.count", { count }),
  ].filter(Boolean);
  return (
    <article className={CARD_CLASS}>
      <div ref={thumbnail} className="aspect-video w-full overflow-hidden bg-base">
        {youtubeVideoId ? (
          <Thumbnail youtubeVideoId={youtubeVideoId} />
        ) : (
          <div className="flex size-full items-center justify-center bg-raised text-ink-muted">
            <CalendarDays className="size-12" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2 p-4">
        <h3 className="line-clamp-2 text-h2 wrap-break-word text-ink">
          <Link
            to="/video/$id"
            params={{ id: videoId }}
            viewTransition
            onClick={nameThumbnail}
            className={CARD_LINK_CLASS}
          >
            {name}
          </Link>
        </h3>
        <p className="text-small text-ink-muted tabular-nums">{meta.join(" · ")}</p>
        <div className="flex flex-wrap gap-2">
          {dances.slice(0, MAX_CHIPS).map((dance) => (
            <Badge key={dance} tone="strong">
              {dance}
            </Badge>
          ))}
          {hiddenDances > 0 && (
            <Badge className="tabular-nums">{t("library.more", { count: hiddenDances })}</Badge>
          )}
        </div>
      </div>
    </article>
  );
}

function NoEvents() {
  const { t } = useI18n();
  const isAdmin = useUser().role === "admin";
  return (
    <Panel className="p-8">
      <h2 className="text-h2 text-ink">{t("library.noEvents")}</h2>
      <p className="mt-2 text-body text-ink-muted">{t("library.noEventsBody")}</p>
      <div className="mt-6 flex flex-wrap gap-4">
        {isAdmin && (
          <Link to="/admin/upload" className={buttonClass()}>
            <Plus className="size-5" />
            {t("app.uploadVideo")}
          </Link>
        )}
        <Link to="/" search={{ view: "classes" }} className={buttonClass({ variant: "secondary" })}>
          {t("library.goToClasses")}
        </Link>
      </div>
    </Panel>
  );
}
