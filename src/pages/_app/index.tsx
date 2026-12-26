import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { FilterBar } from "@/components/filter-bar";
import { LoadError } from "@/components/load-error";
import { Pagination } from "@/components/pagination";
import { Button, buttonClass } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { CardSkeleton, GRID_CLASS, VideoCard } from "@/components/video-card";
import { useI18n } from "@/lib/i18n";
import { rememberSearch } from "@/lib/last-search";
import { focusHeading, useTitle } from "@/lib/page";
import { videosQuery } from "@/lib/queries";
import {
  clampPage,
  isFiltered,
  librarySearch,
  VIDEOS_PER_PAGE,
  type LibrarySearch,
} from "@/lib/search";
import { useUser } from "@/lib/session";

export const Route = createFileRoute("/_app/")({
  // The first page almost everyone opens, so it comes with the site.
  codeSplitGroupings: [],
  validateSearch: librarySearch,
  component: Library,
});

function Library() {
  const { t } = useI18n();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/" });
  const { data, error, refetch, isFetching, isPlaceholderData } = useQuery(videosQuery(search));
  useTitle();
  useEffect(() => rememberSearch(search), [search]);

  const page = search.page ?? 1;
  const total = data?.paginatedVideos.total ?? 0;
  const lastPage = clampPage(Infinity, total, VIDEOS_PER_PAGE);
  // An old link can ask for a page the library no longer has.
  const isPastEnd = Boolean(data) && !isPlaceholderData && page > lastPage;
  useEffect(() => {
    if (isPastEnd) {
      void navigate({ search: librarySearch({ ...search, page: lastPage }), replace: true });
    }
  }, [isPastEnd, lastPage, navigate, search]);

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
    await navigate({ search: {}, resetScroll: false });
    focusHeading();
  };

  return (
    <>
      <h1 className="sr-only">{t("library.heading")}</h1>
      <FilterBar search={search} facets={data?.filterOptions} onChange={change} onReset={reset} />
      <div className="wide py-8" aria-busy={isFetching}>
        <output className="sr-only">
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
                  await navigate({ search: librarySearch({ ...search, page: next }) });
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
    </>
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
            {t("library.addFirstVideo")}
          </Link>
        )
      )}
    </Panel>
  );
}
