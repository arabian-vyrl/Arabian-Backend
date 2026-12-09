function createRateLimit({ windowMs, max, message }) {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [key, times] of hits) {
      if (!times.some((time) => now - time < windowMs)) hits.delete(key);
    }
  }, Math.max(windowMs, 60 * 1000)).unref();

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const key = req.ip || "unknown";
    const recent = (hits.get(key) || []).filter((time) => now - time < windowMs);

    if (recent.length >= max) {
      hits.set(key, recent);
      const retryAfter = Math.ceil((recent[0] + windowMs - now) / 1000);
      console.warn(`Rate limit hit: ${req.method} ${req.originalUrl} from ${key}`);
      return res
        .set("Retry-After", String(retryAfter))
        .status(429)
        .json({
          success: false,
          message: message || "Too many requests. Please try again later.",
        });
    }

    recent.push(now);
    hits.set(key, recent);
    return next();
  };
}

// Applied to the whole API: generous, only stops floods.
const apiLimit = createRateLimit({ windowMs: 60 * 1000, max: 300 });

// Public forms that save a lead and/or send an email.
const formLimit = createRateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: "Too many submissions. Please try again later.",
});

// Login and password-reset: stops password guessing.
const authLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many attempts. Please try again in a few minutes.",
});

module.exports = { createRateLimit, apiLimit, formLimit, authLimit };
