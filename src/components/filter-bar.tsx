import { RotateCcw, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { VIDEO_SORTS, type Count, type Facets } from "@shared/types";
import { useI18n } from "@/lib/i18n";
import {
  DEFAULT_SORT,
  isFiltered,
  libraryPage,
  splitCategory,
  type LibrarySearch,
} from "@/lib/search";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/field";
import { Select } from "./ui/select";

const SEARCH_DEBOUNCE_MS = 300;

type FilterBarProps = {
  search: LibrarySearch;
  facets: Facets | undefined;
  /** `isTyping` when the change is one step of a longer one, which should not fill the history. */
  onChange: (change: LibrarySearch, isTyping?: boolean) => void;
  onReset: () => void;
};

export function FilterBar({ search, facets, onChange, onReset }: FilterBarProps) {
  const { t } = useI18n();
  const [showsMore, setShowsMore] = useState(false);
  const { classLevels = [], events = [], dances = [], moves = [] } = facets ?? {};
  const inUse = [search.category, search.move, search.sort].filter(Boolean).length;
  // Fades in on open and closes at once; display: none keeps the closed fields out of the tab order.
  const more = showsMore ? "transition duration-entrance starting:opacity-0" : "max-lg:hidden";

  const movesByDance = Map.groupBy(moves, ({ dance }) => dance);
  const [categoryType, categoryName = ""] = splitCategory(search.category);
  const missing = (counts: Count[], name: string | undefined) =>
    // Before the counts arrive, and for a name in the address that no video has.
    name && !counts.some((count) => count.name === name) ? (
      <option value={name}>{name}</option>
    ) : null;

  return (
    <search className="block border-b border-hairline bg-surface py-4">
      <div className="relative wide">
        <div className="grid grid-cols-2 items-end gap-4 lg:grid-cols-6">
          <div className="col-span-2 sm:max-lg:col-span-1">
            <Label look="filter" htmlFor="filter-search">
              {t("filter.searchLabel")}
            </Label>
            <SearchField q={search.q ?? ""} onSearch={(q) => onChange({ q }, true)} />
          </div>

          <div className={showsMore ? "" : "max-sm:col-span-2"}>
            <Label look="filter" htmlFor="filter-dance">
              {t("filter.danceTypeLabel")}
            </Label>
            <Select
              id="filter-dance"
              look="filter"
              className="w-full"
              active={Boolean(search.dance)}
              value={search.dance ?? ""}
              onChange={(event) => onChange({ dance: event.target.value || undefined })}
            >
              {/* Every video has one dance, so this one adds up; categories and moves overlap. */}
              <option value="">
                {t("filter.all")}
                {facets && ` (${dances.reduce((sum, { count }) => sum + count, 0)})`}
              </option>
              {missing(dances, search.dance)}
              {dances.map(({ name, count }) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </Select>
          </div>

          <div className={more}>
            <Label look="filter" htmlFor="filter-category">
              {t("filter.categoryLabel")}
            </Label>
            <Select
              id="filter-category"
              look="filter"
              className="w-full"
              active={Boolean(search.category)}
              value={search.category ?? ""}
              onChange={(event) => onChange({ category: event.target.value || undefined })}
            >
              <option value="">{t("filter.allCategories")}</option>
              {search.category &&
                !(categoryType === "class" ? classLevels : events).some(
                  ({ name }) => name === categoryName,
                ) && <option value={search.category}>{categoryName}</option>}
              {events.length > 0 && (
                <optgroup label={t("filter.events")}>
                  {events.map(({ name, count }) => (
                    <option key={name} value={`event:${name}`}>
                      {name} ({count})
                    </option>
                  ))}
                </optgroup>
              )}
              {classLevels.length > 0 && (
                <optgroup label={t("filter.classes")}>
                  {classLevels.map(({ name, count }) => (
                    <option key={name} value={`class:${name}`}>
                      {name} ({count})
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
          </div>

          <div className={more}>
            <Label look="filter" htmlFor="filter-move">
              {t("filter.moveNameLabel")}
            </Label>
            <Select
              id="filter-move"
              look="filter"
              className="w-full"
              active={Boolean(search.move)}
              value={search.move ?? ""}
              onChange={(event) => onChange({ move: event.target.value || undefined })}
            >
              <option value="">{t("filter.allMoves")}</option>
              {missing(moves, search.move)}
              {Array.from(movesByDance, ([dance, taught]) => (
                <optgroup key={dance} label={dance}>
                  {taught.map(({ name, count }) => (
                    <option key={name} value={name}>
                      {name} ({count})
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </div>

          {/* It orders videos. Its place stays empty on the event cards, so no field moves. */}
          {libraryPage(search).shows !== "events" && (
            <div className={more}>
              <Label look="filter" htmlFor="filter-sort">
                {t("filter.sortByLabel")}
              </Label>
              <Select
                id="filter-sort"
                look="filter"
                className="w-full"
                active={Boolean(search.sort)}
                value={search.sort ?? DEFAULT_SORT}
                onChange={(event) =>
                  onChange({
                    sort: VIDEO_SORTS.find((sort) => sort === event.target.value),
                    // Without it, going back to the default order would leave the videos for the event cards.
                    view: search.view ?? "all",
                  })
                }
              >
                {VIDEO_SORTS.map((sort) => (
                  <option key={sort} value={sort}>
                    {t(`filter.sortOptions.${sort}`)}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
        {/* From lg, Clear filters sits on the line of the labels, so it takes no row and moves no field. */}
        <div className="mt-4 flex justify-between gap-4 lg:absolute lg:-top-1 lg:right-6 lg:mt-0">
          <Button
            variant="secondary"
            size="sm"
            className="lg:hidden"
            aria-expanded={showsMore}
            onClick={() => setShowsMore(!showsMore)}
          >
            {showsMore
              ? t("filter.fewerFilters")
              : t("filter.moreFilters") + (inUse > 0 ? ` (${inUse})` : "")}
          </Button>
          {(isFiltered(search) || search.sort) && (
            <Button
              variant="secondary"
              size="sm"
              className="lg:h-6 lg:gap-1 lg:border-0 lg:p-0 lg:text-micro lg:font-medium lg:text-ink-muted lg:hover:text-ink lg:hover:underline"
              icon={<RotateCcw className="size-5 lg:hidden xl:block xl:size-4" />}
              onClick={onReset}
            >
              {t("filter.reset")}
            </Button>
          )}
        </div>
      </div>
    </search>
  );
}

/** Asks the library once the typing pauses; emptying the field, or Enter, does not wait. */
function SearchField({ q, onSearch }: { q: string; onSearch: (q: string | undefined) => void }) {
  const { t } = useI18n();
  const [text, setText] = useState(q);
  const asked = useRef(q);
  const timer = useRef<number>(undefined);

  // Clear filters and the Back button change the search from outside; what comes back from the
  // field's own typing is behind the text by then and must not replace it.
  useEffect(() => {
    if (q === asked.current) return;
    asked.current = q;
    clearTimeout(timer.current);
    setText(q);
  }, [q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const ask = (next: string) => {
    clearTimeout(timer.current);
    asked.current = next.trim();
    onSearch(asked.current || undefined);
  };

  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-muted"
        aria-hidden="true"
      />
      <Input
        id="filter-search"
        look="filter"
        className="block w-full pl-12"
        active={Boolean(q)}
        placeholder={t("filter.searchPlaceholder")}
        autoComplete="off"
        enterKeyHint="search"
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          clearTimeout(timer.current);
          if (next.trim()) timer.current = window.setTimeout(() => ask(next), SEARCH_DEBOUNCE_MS);
          else ask("");
        }}
        onKeyDown={(event) => event.key === "Enter" && ask(text)}
      />
    </div>
  );
}
