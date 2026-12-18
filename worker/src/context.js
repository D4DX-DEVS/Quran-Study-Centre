// Per-request bindings (D1, R2, secrets) exposed as module-level helpers, so controllers can
// `import { M } from "../context.js"` and write M.User.find(...) like they did with Mongoose.
import { AsyncLocalStorage } from "node:async_hooks";
import { createModels } from "./db/model.js";

const als = new AsyncLocalStorage();
const modelsByDb = new WeakMap();

export function runWithEnv(env, fn) {
  if (!modelsByDb.has(env.DB)) modelsByDb.set(env.DB, createModels(env.DB));
  return als.run({ env, models: modelsByDb.get(env.DB) }, fn);
}

export const env = () => als.getStore().env;
export const M = new Proxy({}, { get: (_, name) => als.getStore().models[name] });
