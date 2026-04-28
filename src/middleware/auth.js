const jwt = require("jsonwebtoken");
const User = require("../models/User");

const RATE_LIMIT_STORE = new Map();
const MAX_RATE_LIMIT_KEYS = 10000;

const pruneRateLimitStore = (now) => {
  if (RATE_LIMIT_STORE.size < MAX_RATE_LIMIT_KEYS) {
    return;
  }

  for (const [key, bucket] of RATE_LIMIT_STORE.entries()) {
    if (!bucket || bucket.resetAt <= now) {
      RATE_LIMIT_STORE.delete(key);
    }
  }
};

const createRateLimiter = ({
  windowMs = 60 * 1000,
  max = 60,
  keyPrefix = "global",
  keyGenerator
} = {}) => {
  const safeWindowMs = Number(windowMs) > 0 ? Number(windowMs) : 60 * 1000;
  const safeMax = Number(max) > 0 ? Number(max) : 60;

  return (req, res, next) => {
    const now = Date.now();
    pruneRateLimitStore(now);

    const rawKey = typeof keyGenerator === "function" ? keyGenerator(req) : req.ip;
    const scopedKey = `${keyPrefix}:${String(rawKey || req.ip || "unknown")}`;
    const existing = RATE_LIMIT_STORE.get(scopedKey);

    if (!existing || existing.resetAt <= now) {
      RATE_LIMIT_STORE.set(scopedKey, { count: 1, resetAt: now + safeWindowMs });
      return next();
    }

    if (existing.count >= safeMax) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.set("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({ message: "Too many requests. Please try again later." });
    }

    existing.count += 1;
    RATE_LIMIT_STORE.set(scopedKey, existing);
    return next();
  };
};

const loginRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 12,
  keyPrefix: "auth-login",
  keyGenerator: (req) => {
    const email = String(req.body?.email || "").toLowerCase().trim();
    return `${req.ip}:${email || "unknown"}`;
  }
});

const writeRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 45,
  keyPrefix: "write",
  keyGenerator: (req) => `${req.ip}:${req.user?._id || "guest"}`
});

const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";

    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Not authorized. Missing token." });
    }

    const token = header.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({ message: "Not authorized. User not found." });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Not authorized. Invalid token." });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Forbidden. Permission denied." });
  }

  return next();
};

module.exports = { protect, authorize, createRateLimiter, loginRateLimiter, writeRateLimiter };
