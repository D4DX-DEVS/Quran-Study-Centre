import { Hono } from "hono";
import { cors } from "hono/cors";
import { runWithEnv } from "./context.js";
import { mounts, liveVersionWritePaths } from "./routes/index.js";
import { clearLiveVersionCache } from "./utils/liveVersion.js";
import { serveFile } from "./lib/files.js";
import { runScheduled } from "./scheduled.js";

const defaultAllowedOrigins = [
  "https://quranstudycentre.com",
  "https://qsc-reg.netlify.app",
  "https://qsc-cms-w9eob.ondigitalocean.app",
  "https://qsc-cms-new-wbgek.ondigitalocean.app",
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:5173",
];

const app = new Hono();

// Every request runs with D1/R2/secrets bound, so controllers can use M.* and env().
app.use("*", (c, next) => runWithEnv(c.env, next));

app.use("*", async (c, next) => {
  // Origins from ALLOWED_ORIGINS (comma-separated) extend the defaults.
  const allowed = new Set([...defaultAllowedOrigins, ...(c.env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean)]);
  return cors({ origin: (origin) => (!origin || allowed.has(origin) ? origin || "*" : ""), credentials: true })(c, next);
});

app.get("/", (c) => c.json({ status: "ok", service: "qsc-api" }));
app.get("/health", (c) => c.json({ status: "ok" }));
app.get("/files/*", serveFile);

for (const path of liveVersionWritePaths) {
  app.use(`${path}/*`, async (c, next) => {
    await next();
    if (c.req.method !== "GET") clearLiveVersionCache();
  });
}

for (const [path, router] of mounts) app.route(path, router.hono);

app.notFound((c) => c.json({ success: false, message: "Not found" }, 404));

export default {
  fetch: app.fetch,
  scheduled: (event, env, ctx) => ctx.waitUntil(runWithEnv(env, () => runScheduled(event))),
};
