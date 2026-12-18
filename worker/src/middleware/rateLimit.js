// Small in-memory fixed-window limiter keyed by client IP, used on the public result / certificate
// endpoints so a registration or mobile number cannot be guessed at speed. Counters live in one
// Worker isolate only, so the effective limit is per isolate: enough to make enumeration impractical.

export const createLimiter = ({ windowMs, max }) => {
  const hits = new Map();

  const current = (key) => {
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= Date.now()) return null;
    return entry;
  };
  const sweep = () => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  };

  return {
    // Count one event against `req`'s client.
    hit(req) {
      if (hits.size > 5000) sweep();
      const entry = current(req.ip);
      if (entry) entry.count += 1;
      else hits.set(req.ip, { count: 1, resetAt: Date.now() + windowMs });
    },
    // True once the client has used up its budget in the current window.
    isBlocked(req) {
      const entry = current(req.ip);
      return !!entry && entry.count >= max;
    },
    retryAfterSeconds(req) {
      const entry = current(req.ip);
      return entry ? Math.max(1, Math.ceil((entry.resetAt - Date.now()) / 1000)) : 1;
    },
  };
};

// Express middleware form: every request counts, over-budget requests get 429.
export const rateLimit = ({ windowMs, max, message }) => {
  const limiter = createLimiter({ windowMs, max });
  return (req, res, next) => {
    if (limiter.isBlocked(req)) {
      res.set("Retry-After", String(limiter.retryAfterSeconds(req)));
      const text = message || "Too many requests. Please try again in a few minutes.";
      return res.status(429).json({ success: false, code: "TOO_MANY_REQUESTS", message: text, customMessage: text });
    }
    limiter.hit(req);
    next();
  };
};
