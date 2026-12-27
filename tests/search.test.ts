import assert from "node:assert/strict";
import test from "node:test";
import {
  clampPage,
  isFiltered,
  libraryPage,
  librarySearch,
  parseSearch,
  statsSearch,
  stringifySearch,
  toVideoQuery,
  videoSearch,
} from "../src/lib/search.ts";

test("defaults and values that mean nothing are left out", () => {
  assert.deepEqual(
    librarySearch({ q: "  ", dance: "", sort: "date_desc", page: "1", other: "x" }),
    {},
  );
  assert.deepEqual(
    librarySearch({ sort: "newest", page: "-2", category: "level:A", move: ["Copa"] }),
    {},
  );
  assert.deepEqual(librarySearch({ page: "two", category: "class:" }), {});
});

test("every filter, the order and the page are read", () => {
  const search = {
    q: "copa",
    dance: "Salsa",
    move: "Copa",
    category: "class:Iniciação",
    sort: "videoLength_asc",
    page: 3,
  };
  assert.deepEqual(librarySearch({ ...search, q: " copa ", page: "3" }), search);
});

test("only the typed search is trimmed: a name keeps the spaces it is stored with", () => {
  const names = { dance: "Salsa ", move: " Copa", category: "class: Iniciação " };
  assert.deepEqual(librarySearch({ q: " copa ", ...names }), { q: "copa", ...names });
  assert.deepEqual(librarySearch(parseSearch(stringifySearch(names))), names);
});

test("a search survives the trip through the address", () => {
  const search = { q: "123", dance: "Rock & roll", category: "event:Verão + Outono", page: 2 };
  const query = stringifySearch(search);
  assert.equal(query, "?q=123&dance=Rock+%26+roll&category=event%3AVer%C3%A3o+%2B+Outono&page=2");
  assert.deepEqual(librarySearch(parseSearch(query)), search);
  assert.equal(stringifySearch({ q: undefined, page: undefined }), "");
});

test("the order and the page do not count as a filter", () => {
  assert.equal(isFiltered({ sort: "date_asc", page: 2 }), false);
  assert.equal(isFiltered({ move: "Copa" }), true);
});

test("30 days is the period that the address leaves out", () => {
  assert.deepEqual(statsSearch({ period: "12m" }), { period: "12m" });
  for (const period of ["30d", "7d", undefined]) assert.deepEqual(statsSearch({ period }), {});
});

test("a video opens at a whole second", () => {
  assert.deepEqual(videoSearch({ t: "83" }), { t: 83 });
  for (const t of ["0", "-5", "1.5", "1:23", "", undefined, "99999999999"]) {
    assert.deepEqual(videoSearch({ t }), {});
  }
});

test("a page past the end becomes the last page", () => {
  assert.equal(clampPage(9, 30, 24), 2);
  assert.equal(clampPage(2, 30, 24), 2);
  assert.equal(clampPage(2, 24, 24), 1);
  assert.equal(clampPage(5, 0, 24), 1);
});

test("the server gets its own names, and always a page", () => {
  assert.deepEqual(toVideoQuery({ q: "a", category: "event:Festa" }), {
    generalSearch: "a",
    danceType: undefined,
    move: undefined,
    context: "event:Festa",
    scope: undefined,
    sortBy: undefined,
    page: 1,
    perPage: 24,
  });
  assert.equal(toVideoQuery({ view: "classes" }).scope, "classes");
  assert.equal(toVideoQuery({ view: "all" }).scope, undefined);
});

test("the view stays with an order and a page, and goes with a filter", () => {
  const kept = { view: "classes", sort: "date_asc", page: 2 };
  assert.deepEqual(librarySearch(parseSearch(stringifySearch(kept))), kept);
  for (const filter of [
    { q: "a" },
    { dance: "Salsa" },
    { move: "Copa" },
    { category: "class:A" },
  ]) {
    assert.deepEqual(librarySearch({ view: "classes", ...filter }), filter);
  }
  assert.deepEqual(librarySearch({ view: "classes", q: " " }), { view: "classes" });
  assert.deepEqual(librarySearch({ view: "events" }), {});
});

test("every address of the library has its page and its tab", () => {
  const pages: [string, ReturnType<typeof libraryPage>][] = [
    ["", { shows: "events", tab: "events" }],
    ["?view=classes", { shows: "classes", tab: "classes" }],
    ["?view=classes&sort=date_asc&page=2", { shows: "classes", tab: "classes" }],
    ["?category=event:A: B", { shows: "event", tab: "events", name: "A: B" }],
    [
      "?category=event:Festa&q=copa&sort=date_asc",
      { shows: "event", tab: "events", name: "Festa" },
    ],
    ["?category=class:Festa&dance=Salsa", { shows: "class", tab: "classes", name: "Festa" }],
    ["?q=copa&view=classes", { shows: "results" }],
    ["?dance=Salsa&page=2", { shows: "results" }],
    ["?move=Copa", { shows: "results" }],
    ["?sort=date_asc", { shows: "all" }],
    ["?page=2", { shows: "all" }],
    ["?view=all", { shows: "all" }],
  ];
  for (const [address, page] of pages) {
    assert.deepEqual(libraryPage(librarySearch(parseSearch(address))), page, address);
  }
});
