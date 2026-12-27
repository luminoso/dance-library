import type { Firestore } from "firebase-admin/firestore";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { secureHeaders } from "hono/secure-headers";
import type { ErrorResponse } from "../shared/types.ts";
import { auditLog, auditRoutes } from "./audit.ts";
import { admin, guards, sessionRoutes, type VerifyToken } from "./auth.ts";
import type { Settings } from "./env.ts";
import { answerError } from "./http.ts";
import { manageRoutes } from "./manage.ts";
import { pageRoutes } from "./pages.ts";
import { statistics } from "./stats.ts";
import { userRoutes } from "./users.ts";
import { eventRoutes, videoRoutes, videoStore, type ReadTitle } from "./videos.ts";

type Deps = {
  settings: Settings;
  db: Firestore;
  verifyToken: VerifyToken;
  readTitle: ReadTitle;
  /** The folder of the built website. */
  dist: string;
  /** The clock of the statistics. */
  now?: () => number;
};

export function createApp({ settings, db, verifyToken, readTitle, dist, now }: Deps) {
  const app = new Hono();
  const { firebase, authEmulator } = settings.app;

  app.use(async (c, next) => {
    await next();
    const { status } = c.res;
    const { path, method } = c.req;
    // Hosting's CDN keeps an answer without this for as long as it likes, a miss for 10 minutes.
    if (status >= 400 || path === "/health" || /^\/api(\/|$)/.test(path)) {
      c.header("Cache-Control", "no-store");
    }
    if (status < 400) return;
    console.error(
      JSON.stringify({
        severity: status < 500 ? "WARNING" : "ERROR",
        message: `${method} ${path} ${status}`,
        error: status < 500 ? c.error?.message : c.error?.stack,
      }),
    );
  });
  app.use(compress());
  app.use(
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://apis.google.com", "https://www.youtube.com"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "https://i.ytimg.com", "https://img.youtube.com"],
        connectSrc: [
          "'self'",
          "https://identitytoolkit.googleapis.com",
          "https://securetoken.googleapis.com",
          // Google's sign-in script now and then reports its use to the first, which redirects to the second.
          "https://apis.google.com",
          "https://www.google.com/images/cleardot.gif",
          ...(authEmulator ? [authEmulator] : []),
        ],
        frameSrc: [
          `https://${firebase.authDomain}`,
          "https://www.youtube.com",
          ...(authEmulator ? [authEmulator] : []),
        ],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
      // YouTube refuses to play for a page that hides where it is.
      referrerPolicy: "strict-origin-when-cross-origin",
      // The sign-in window has to reach the page that opened it.
      crossOriginOpenerPolicy: "same-origin-allow-popups",
      xFrameOptions: "DENY",
      // Chats show the preview picture on their own pages.
      crossOriginResourcePolicy: false,
      // The library may also run over plain HTTP at home. Whoever ends TLS owns this one.
      strictTransportSecurity: false,
    }),
  );
  app.onError(answerError);
  app.notFound((c) =>
    c.json({ message: "Not found", code: "not_found" } satisfies ErrorResponse, 404),
  );

  app.get("/health", (c) => c.json({ status: "ok" }));
  app.get("/api/config", (c) => c.json(settings.app));

  const log = auditLog(db);
  const store = videoStore(db);
  const guard = guards(db, verifyToken);
  const { recordVisit, viewRoutes, statsRoutes } = statistics(db, store, now);
  app.route("/api/auth", sessionRoutes(db, guard, log, settings.adminEmail));

  // Only the routes above are open to people who are not approved.
  for (const path of [
    "/api/videos/*",
    "/api/events/*",
    "/api/users/*",
    "/api/manage/*",
    "/api/audit/*",
    "/api/stats/*",
  ]) {
    app.use(path, guard.verified, guard.known, guard.approved);
  }
  for (const path of ["/api/users/*", "/api/manage/*", "/api/audit/*", "/api/stats/*"]) {
    app.use(path, admin);
  }
  for (const path of ["/api/videos/*", "/api/events/*"]) app.use(path, recordVisit);
  app.route("/api/videos/view", viewRoutes);
  app.route("/api/videos", videoRoutes(db, store, readTitle, log));
  app.route("/api/events", eventRoutes(store));
  app.route("/api/users", userRoutes(db, log));
  app.route("/api/manage", manageRoutes(db, store, log));
  app.route("/api/audit", auditRoutes(db));
  app.route("/api/stats", statsRoutes);
  app.all("/api/*", (c) => c.notFound());

  app.route("/", pageRoutes(dist, settings, store));
  return app;
}
