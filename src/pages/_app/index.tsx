import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Plus, RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import { EventTimeline } from "@/components/event-timeline";
import { FilterBar } from "@/components/filter-bar";
import { LoadError } from "@/components/load-error";
import { Pagination } from "@/components/pagination";
import { Button, buttonClass } from "@/components/ui/button";
import { BACK_LINK_CLASS, TAB_ROW_CLASS, tabClass } from "@/components/ui/looks";
import { Panel } from "@/components/ui/panel";
import { CardSkeleton, GRID_CLASS, VideoCard } from "@/components/video-card";
import { useI18n } from "@/lib/i18n";
import { rememberSearch } from "@/lib/last-search";
import { focusHeading, useTitle } from "@/lib/page";
import { taxonomyQuery, videosQuery } from "@/lib/queries";
import {
  clampPage,
  isFiltered,
  libraryPage,
  librarySearch,
  VIDEOS_PER_PAGE,
  type LibrarySearch,
  type LibraryTab,
} from "@/lib/search";
import { useUser } from "@/lib/session";

export const Route = createFileRoute("/_app/")({
  // The first page almost everyone opens, so it comes with the site.
  codeSplitGroupings: [],
  validateSearch: librarySearch,
  component: Library,
});

const HEADINGS = {
  events: "filter.events",
  classes: "filter.classes",
  results: "library.results",
  all: "library.all",
};

function Library() {
  const { t } = useI18n();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/" });
  const { shows, tab, name } = libraryPage(search);
  const { data: taxonomy } = useQuery(taxonomyQuery);
  const { data, error, refetch, isFetching, isPlaceholderData } = useQuery({
    ...videosQuery(search),
    enabled: shows !== "events",
  });
  const heading = shows === "event" || shows === "class" ? name! : t(HEADINGS[shows]);
  useTitle(shows === "event" ? heading : undefined);
  useEffect(() => rememberSearch(search), [search]);

  const page = search.page ?? 1;
  const total = data?.paginatedVideos.total ?? 0;
  const lastPage = clampPage(Infinity, total, VIDEOS_PER_PAGE);
  // An old link can ask for a page the library no longer has.
  const isPastEnd = Boolean(data) && !isPlaceholderData && page > lastPage;
  useEffect(() => {
    if (isPastEnd) void navigate({ search: atPage(search, lastPage), replace: true });
  }, [isPastEnd, lastPage, navigate, search]);

  // An event card and the way back leave the page when they are pressed, and the focus would go with them.
  const lastHeading = useRef(heading);
  useEffect(() => {
    if (lastHeading.current === heading) return;
    lastHeading.current = heading;
    if (document.activeElement === document.body) focusHeading();
  }, [heading]);

  // Builds on the address of that moment: the typed search comes late, and must not undo a filter set
  // since. A changed filter starts over on the first page.
  const change = (filters: LibrarySearch, isTyping = false) =>
    void navigate({
      search: (current) => librarySearch({ ...current, page: undefined, ...filters }),
      replace: isTyping,
      resetScroll: false,
    });
  // The button that clears goes away with the filters, and focus would fall back to the top of the page.
  const reset = async () => {
    await navigate({
      search: tab === "classes" ? { view: "classes" } : {},
      resetScroll: false,
    });
    focusHeading();
  };

  return (
    <>
      <FilterBar
        search={search}
        facets={(shows !== "events" && data?.filterOptions) || taxonomy}
        onChange={change}
        onReset={reset}
      />
      <div className="wide pt-4 pb-8 lg:pt-6">
        <LibraryTabs current={tab} />
        {shows === "events" ? (
          <EventTimeline heading={heading} />
        ) : (
          <div aria-busy={isFetching}>
            {shows === "event" && (
              <Link to="/" className={`lg:mb-2 ${BACK_LINK_CLASS}`}>
                <ArrowLeft className="size-6" aria-hidden="true" />
                {t("library.allEvents")}
              </Link>
            )}
            <h1 className="text-h1 wrap-break-word text-ink lg:text-display">{heading}</h1>
            <output className="mt-1 mb-4 block text-small text-ink-muted tabular-nums lg:mb-6">
              {!data || isPastEnd
                ? !error && t("common.loading")
                : total === 1
                  ? t("library.countOne")
                  : t("library.count", { count: total })}
            </output>
            {data && !isPastEnd ? (
              total > 0 ? (
                <>
                  <div className={`${GRID_CLASS} transition duration-entrance starting:opacity-0`}>
                    {data.paginatedVideos.data.map((video) => (
                      <VideoCard key={video.id} video={video} move={search.move} />
                    ))}
                  </div>
                  <Pagination
                    page={page}
                    pageCount={lastPage}
                    onChange={async (next) => {
                      await navigate({ search: atPage(search, next) });
                      focusHeading();
                    }}
                  />
                </>
              ) : (
                <NothingHere isFiltered={isFiltered(search)} onReset={reset} />
              )
            ) : error ? (
              <LoadError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />
            ) : (
              <div className={GRID_CLASS}>
                {Array.from({ length: 8 }, (_, index) => (
                  <CardSkeleton key={index} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/** Says the view, because the first page of all videos would otherwise have the address of the event cards. */
const atPage = (search: LibrarySearch, page: number) =>
  librarySearch({ ...search, view: search.view ?? "all", page });

function LibraryTabs({ current }: { current?: LibraryTab }) {
  const { t } = useI18n();
  const tabs = [
    { tab: "events", search: {} },
    { tab: "classes", search: { view: "classes" } },
  ] as const;
  return (
    <nav aria-label={t("library.tabs")} className={`mb-4 flex gap-2 lg:mb-6 ${TAB_ROW_CLASS}`}>
      {tabs.map(({ tab, search }) => (
        <Link
          key={tab}
          to="/"
          search={search}
          // Only its own address makes it the current page. On an event or a class level it is the current tab.
          activeOptions={{ exact: true }}
          aria-current={tab === current ? "true" : undefined}
          className={tabClass(
            tab === current,
            "inline-flex min-h-11 items-center px-4 py-2 focus-visible:-outline-offset-2 lg:min-h-0",
          )}
        >
          {t(`filter.${tab}`)}
        </Link>
      ))}
    </nav>
  );
}

function NothingHere({ isFiltered, onReset }: { isFiltered: boolean; onReset: () => void }) {
  const { t } = useI18n();
  const isAdmin = useUser().role === "admin";
  return (
    <Panel className="p-8">
      <h2 className="text-h2 text-ink">
        {t(isFiltered ? "library.noVideosFound" : "library.emptyTitle")}
      </h2>
      <p className="mt-2 text-body text-ink-muted">
        {isFiltered
          ? t("library.adjustFilters")
          : t(isAdmin ? "library.emptyAdmin" : "library.emptyPublic")}
      </p>
      {isFiltered ? (
        <Button
          variant="secondary"
          className="mt-6"
          icon={<RotateCcw className="size-5" />}
          onClick={onReset}
        >
          {t("filter.reset")}
        </Button>
      ) : (
        isAdmin && (
          <Link to="/admin/upload" className={buttonClass({ className: "mt-6" })}>
            <Plus className="size-5" />
            {t("app.uploadVideo")}
          </Link>
        )
      )}
    </Panel>
  );
}
