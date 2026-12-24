import { createHash, timingSafeEqual } from "crypto";
import type { Express, RequestHandler } from "express";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { env } from "./env";
import { pool } from "./db";
import { storage } from "./storage";

/** There is a single account, configured through ADMIN_USERNAME / ADMIN_PASSWORD. */
export const ADMIN_ID = "admin";

declare module "express-session" {
  interface SessionData {
    userId: string;
  }
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FAILURES = 10;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;

const failures = new Map<string, { count: number; resetAt: number }>();

const sha256 = (value: string) => createHash("sha256").update(value).digest();
const safeEqual = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));

function isLockedOut(ip: string): boolean {
  const now = Date.now();
  failures.forEach((entry, key) => {
    if (entry.resetAt <= now) failures.delete(key);
  });
  return (failures.get(ip)?.count ?? 0) >= MAX_FAILURES;
}

function recordFailure(ip: string) {
  const entry = failures.get(ip) ?? { count: 0, resetAt: Date.now() + FAILURE_WINDOW_MS };
  entry.count++;
  failures.set(ip, entry);
}

export async function setupAuth(app: Express) {
  if (env.TRUST_PROXY) app.set("trust proxy", 1);

  const PgStore = connectPg(session);
  app.use(
    session({
      name: "pi-monitor.sid",
      secret: env.SESSION_SECRET,
      store: new PgStore({ pool, tableName: "sessions" }),
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: "lax", secure: "auto", maxAge: SESSION_TTL_MS },
    }),
  );

  await storage.upsertUser({ id: ADMIN_ID, firstName: env.ADMIN_USERNAME });

  app.post("/api/login", (req, res, next) => {
    const ip = req.ip ?? "unknown";
    if (isLockedOut(ip)) {
      return res.status(429).json({ message: "Too many failed attempts. Try again in 15 minutes." });
    }

    const { username, password } = req.body ?? {};
    const userOk = safeEqual(String(username ?? ""), env.ADMIN_USERNAME);
    const passwordOk = safeEqual(String(password ?? ""), env.ADMIN_PASSWORD);
    if (!userOk || !passwordOk) {
      recordFailure(ip);
      return res.status(401).json({ message: "Wrong username or password" });
    }

    failures.delete(ip);
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = ADMIN_ID;
      res.json({ success: true });
    });
  });

  app.post("/api/logout", (req, res, next) => {
    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie("pi-monitor.sid").json({ success: true });
    });
  });
}

export const isAuthenticated: RequestHandler = (req, res, next) => {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
};
