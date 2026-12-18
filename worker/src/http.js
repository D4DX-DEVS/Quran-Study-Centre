import { Hono } from "hono";

// Express-style (req, res, next) handlers on top of Hono, so controller logic ports with minimal change.
export class ErrorResponse extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

// qs-compatible parsing for `a[b]=1`, `a[]=1&a[]=2` and repeated keys.
export function parseQuery(search) {
  const out = {};
  for (const [rawKey, value] of new URLSearchParams(search)) {
    const keys = rawKey.replace(/\]/g, "").split("[");
    let o = out;
    keys.forEach((k, i) => {
      const last = i === keys.length - 1, nextIsArray = keys[i + 1] === "";
      if (k === "") { if (last) o.push(value); return; }
      if (last) {
        if (k in o) o[k] = [].concat(o[k], value);
        else o[k] = value;
      } else {
        o[k] ??= nextIsArray ? [] : {};
        o = o[k];
      }
    });
  }
  return out;
}

async function readBody(c) {
  const type = c.req.header("content-type") || "";
  const out = { body: {}, files: undefined };
  if (["GET", "HEAD", "DELETE"].includes(c.req.method) && !type) return out;
  try {
    if (type.includes("application/json")) out.body = await c.req.json();
    else if (type.includes("application/x-www-form-urlencoded")) out.body = parseQuery(await c.req.text());
    else if (type.includes("multipart/form-data")) {
      const form = await c.req.formData();
      out.files = {};
      for (const [key, value] of form) {
        if (typeof value === "string") out.body[key] = value;
        else (out.files[key] ||= []).push({ fieldname: key, originalname: value.name, mimetype: value.type, size: value.size, file: value });
      }
    }
  } catch {
    out.body = {};
  }
  return out;
}

class Res {
  constructor() { this.code = 200; this.headers = new Headers(); this.response = null; }
  status(code) { this.code = code; return this; }
  set(k, v) { if (typeof k === "object") for (const [a, b] of Object.entries(k)) this.headers.set(a, b); else this.headers.set(k, v); return this; }
  header(k, v) { return this.set(k, v); }
  setHeader(k, v) { return this.set(k, v); }
  type(t) { return this.set("Content-Type", t); }
  _end(body, type) {
    if (type && !this.headers.has("Content-Type")) this.headers.set("Content-Type", type);
    this.response = new Response([204, 304].includes(this.code) ? null : body, { status: this.code, headers: this.headers });
    return this;
  }
  json(obj) { return this._end(JSON.stringify(obj), "application/json; charset=UTF-8"); }
  send(body) {
    if (body !== null && typeof body === "object" && !(body instanceof ArrayBuffer) && !ArrayBuffer.isView(body) && !(body instanceof ReadableStream)) return this.json(body);
    return this._end(body ?? "", typeof body === "string" ? "text/html; charset=UTF-8" : "application/octet-stream");
  }
  end(body) { return this._end(body ?? null); }
  sendStatus(code) { this.code = code; return this._end(String(code), "text/plain"); }
  redirect(url, code = 302) { this.code = code; this.headers.set("Location", url); return this._end(null); }
  download(body, filename) { this.set("Content-Disposition", `attachment; filename="${filename}"`); return this.send(body); }
}

// Compose express-style fns into one Hono handler. next() continues, next(err) fails the request.
export function handle(...fns) {
  return async (c) => {
    const url = new URL(c.req.url);
    const { body, files } = await readBody(c);
    const headers = Object.fromEntries(c.req.raw.headers);
    const req = {
      body, files, headers, params: c.req.param(), query: parseQuery(url.search), method: c.req.method,
      originalUrl: url.pathname + url.search, path: url.pathname,
      ip: headers["cf-connecting-ip"] || "unknown", get: (h) => headers[h.toLowerCase()],
      protocol: url.protocol.replace(":", ""), c,
    };
    const res = new Res();
    try {
      const step = async (i) => {
        if (res.response || i >= fns.length) return;
        let proceed = false, failure;
        await fns[i](req, res, (err) => { if (err) failure = err; else proceed = true; });
        if (failure) throw failure;
        if (proceed) await step(i + 1);
      };
      await step(0);
    } catch (e) {
      console.error(e);
      return c.json({ success: false, message: e.message || "Server error" }, e.status || e.statusCode || 500);
    }
    return res.response || c.json({ success: false, message: "No response produced" }, 500);
  };
}

// Wrap an async express middleware so a rejected promise reaches the error path.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// express.Router() lookalike: routes files keep their original shape.
export function Router() {
  const app = new Hono();
  const router = { hono: app };
  for (const method of ["get", "post", "put", "patch", "delete"]) {
    router[method] = (path, ...fns) => (app[method](path, handle(...fns)), router);
  }
  router.route = (path) => {
    const chain = {};
    for (const method of ["get", "post", "put", "patch", "delete"]) chain[method] = (...fns) => (app[method](path, handle(...fns)), chain);
    return chain;
  };
  return router;
}
