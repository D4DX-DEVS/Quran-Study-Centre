// Dotted-path helpers. Arrays on the way are traversed like Mongo does (a.b over [{b:1},{b:2}] -> [1,2]).

export const getPath = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

export function setPath(obj, path, value) {
  const keys = path.split(".");
  let o = obj;
  for (const k of keys.slice(0, -1)) {
    if (o[k] == null || typeof o[k] !== "object") o[k] = {};
    o = o[k];
  }
  o[keys.at(-1)] = value;
}

export function unsetPath(obj, path) {
  const keys = path.split(".");
  const parent = keys.length > 1 ? getPath(obj, keys.slice(0, -1).join(".")) : obj;
  if (parent && typeof parent === "object") delete parent[keys.at(-1)];
}

// Every value a path can resolve to, flattening arrays. A trailing array also yields itself.
export function resolve(obj, path) {
  let level = [obj];
  for (const k of path.split(".")) {
    const next = [];
    for (const o of level) {
      if (Array.isArray(o) && !/^\d+$/.test(k)) o.forEach((e) => e != null && next.push(e[k]));
      else if (o != null) next.push(o[k]);
    }
    level = next;
  }
  return level.flatMap((v) => (Array.isArray(v) ? [v, ...v] : [v]));
}

// Replace the value at `path` (descending through arrays) with fn(value); a leaf array maps per element.
export function mapPath(obj, path, fn) {
  const walk = (o, keys) => {
    if (o == null || typeof o !== "object") return;
    if (Array.isArray(o)) return o.forEach((e) => walk(e, keys));
    const [k, ...rest] = keys;
    if (rest.length) return walk(o[k], rest);
    const v = o[k];
    if (v === undefined || v === null) return;
    o[k] = Array.isArray(v) ? v.map(fn) : fn(v);
  };
  walk(obj, path.split("."));
}
