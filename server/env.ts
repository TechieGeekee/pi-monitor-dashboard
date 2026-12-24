import { existsSync } from "fs";

if (existsSync(".env")) process.loadEnvFile(".env");

function required(name: string, hint: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name}. ${hint} See .env.example.`);
    process.exit(1);
  }
  return value;
}

const flag = (name: string) => process.env[name] === "true";

export const env = {
  DATABASE_URL: required("DATABASE_URL", "Point it at a PostgreSQL database."),
  SESSION_SECRET: required("SESSION_SECRET", "Generate one with: openssl rand -hex 32."),
  ADMIN_USERNAME: process.env.ADMIN_USERNAME || "admin",
  ADMIN_PASSWORD: required("ADMIN_PASSWORD", "This is the dashboard login password."),
  PORT: parseInt(process.env.PORT || "5000", 10),
  HOST: process.env.HOST || "0.0.0.0",
  /** Monitor the machine this server runs on when no SSH target is saved. */
  LOCAL_MODE: flag("LOCAL_MODE"),
  /** Serve simulated data; never touches a real machine. */
  DEMO_MODE: flag("DEMO_MODE"),
  /** Set when running behind a reverse proxy that terminates HTTPS. */
  TRUST_PROXY: flag("TRUST_PROXY"),
};

if (env.ADMIN_PASSWORD.length < 8) {
  console.error("ADMIN_PASSWORD must be at least 8 characters.");
  process.exit(1);
}
