import { sql } from "drizzle-orm";
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Pi connection configuration
export const piConfig = pgTable("pi_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id).unique(),
  host: varchar("host").notNull(),
  port: integer("port").default(22),
  username: varchar("username").notNull(),
  password: varchar("password"),
  privateKey: text("private_key"),
  isConnected: boolean("is_connected").default(false),
  lastConnected: timestamp("last_connected"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPiConfigSchema = createInsertSchema(piConfig).omit({
  id: true,
  isConnected: true,
  lastConnected: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertPiConfig = z.infer<typeof insertPiConfigSchema>;
export type PiConfig = typeof piConfig.$inferSelect;

/** What the browser gets to see: credentials never leave the server. */
export type PublicPiConfig = Omit<PiConfig, "password" | "privateKey"> & {
  hasPassword: boolean;
  hasPrivateKey: boolean;
};

// Monitored websites configuration
export const monitoredWebsites = pgTable("monitored_websites", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  name: varchar("name").notNull(),
  url: varchar("url").notNull(),
  port: integer("port"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMonitoredWebsiteSchema = createInsertSchema(monitoredWebsites).omit({
  id: true,
  createdAt: true,
});
export type InsertMonitoredWebsite = z.infer<typeof insertMonitoredWebsiteSchema>;
export type MonitoredWebsite = typeof monitoredWebsites.$inferSelect;

// Alert settings for Discord webhooks and thresholds
export const alertSettings = pgTable("alert_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id).unique(),
  discordWebhookUrl: text("discord_webhook_url"),
  alertsEnabled: boolean("alerts_enabled").default(false),
  cpuThreshold: integer("cpu_threshold").default(90),
  memoryThreshold: integer("memory_threshold").default(85),
  diskThreshold: integer("disk_threshold").default(90),
  temperatureThreshold: integer("temperature_threshold").default(75),
  cooldownMinutes: integer("cooldown_minutes").default(15),
  lastAlertSent: timestamp("last_alert_sent"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAlertSettingsSchema = createInsertSchema(alertSettings).omit({
  id: true,
  lastAlertSent: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertAlertSettings = z.infer<typeof insertAlertSettingsSchema>;
export type AlertSettings = typeof alertSettings.$inferSelect;

// TypeScript interfaces for system metrics (not stored in DB, just for type safety)
export interface SystemMetrics {
  cpu: {
    usage: number;
    cores: number;
    speed: number;
    temperature: number;
  };
  memory: {
    total: number;
    used: number;
    free: number;
    percentage: number;
  };
  disk: {
    total: number;
    used: number;
    free: number;
    percentage: number;
  };
  network: {
    rxBytes: number;
    txBytes: number;
    rxSpeed: number;
    txSpeed: number;
  };
  uptime: number;
  hostname: string;
  platform: string;
  kernelVersion: string;
}

export interface ProcessInfo {
  pid: number;
  name: string;
  cpu: number;
  memory: number;
  user: string;
  state: string;
  started: string;
}

export interface ServiceInfo {
  name: string;
  status: "running" | "stopped" | "failed";
  enabled: boolean;
}

export interface WebsiteStatus {
  id: string;
  name: string;
  url: string;
  status: "online" | "offline" | "warning";
  responseTime: number;
  lastChecked: string;
}

export interface NetworkConnection {
  protocol: string;
  localAddress: string;
  localPort: number;
  remoteAddress: string;
  remotePort: number;
  state: string;
  pid: number;
  process: string;
}
