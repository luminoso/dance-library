import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { LoadError } from "./components/load-error";
import { Toaster } from "./lib/toast";
import { ApiError, shouldRetry } from "./lib/errors";
import { connect } from "./lib/firebase";
import { I18nProvider } from "./lib/i18n";
import { scrollKey } from "./lib/last-search";
import { parseSearch, stringifySearch } from "./lib/search";
import { SessionProvider } from "./lib/session";
import { routeTree } from "./routeTree.gen";
import "./styles.css";

const router = createRouter({
  routeTree,
  parseSearch,
  stringifySearch,
  defaultPreload: "intent",
  scrollRestoration: true,
  getScrollRestorationKey: scrollKey,
});
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: shouldRetry,
      // Every read costs the library, and going back to the tab says nothing about new videos.
      refetchOnWindowFocus: false,
      // Offline is an error to show, not a reason to wait without a word.
      networkMode: "always",
    },
    mutations: { networkMode: "always" },
  },
});

const root = createRoot(document.getElementById("root")!);
const start = () =>
  connect().then(
    () =>
      root.render(
        <StrictMode>
          <I18nProvider>
            <QueryClientProvider client={queryClient}>
              <SessionProvider>
                <RouterProvider router={router} />
              </SessionProvider>
            </QueryClientProvider>
            <Suspense>
              <Toaster />
            </Suspense>
          </I18nProvider>
        </StrictMode>,
      ),
    (error: unknown) =>
      root.render(
        <I18nProvider>
          <main className="wide py-8">
            <LoadError
              error={error instanceof ApiError ? error : new ApiError(0)}
              onRetry={() => void start()}
            />
          </main>
        </I18nProvider>,
      ),
  );
void start();
