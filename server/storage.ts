import {
  users,
  monitoredWebsites,
  piConfig,
  alertSettings,
  type User,
  type UpsertUser,
  type InsertMonitoredWebsite,
  type MonitoredWebsite,
  type PiConfig,
  type InsertPiConfig,
  type AlertSettings,
  type InsertAlertSettings,
} from "@shared/schema";
import { db } from "./db";
import { and, eq } from "drizzle-orm";
import { createSecretBox } from "./crypto";
import { env } from "./env";

const secrets = createSecretBox(env.SESSION_SECRET);

const encryptOrNull = (value?: string | null) => (value ? secrets.encrypt(value) : null);

function decryptOrNull(value: string | null): string | null {
  if (!value) return null;
  try {
    return secrets.decrypt(value);
  } catch {
    console.error("Could not decrypt the saved SSH credentials (did SESSION_SECRET change?). Save them again in Settings.");
    return null;
  }
}

const decryptConfig = (config: PiConfig): PiConfig => ({
  ...config,
  password: decryptOrNull(config.password),
  privateKey: decryptOrNull(config.privateKey),
});

export class DatabaseStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Monitored websites operations
  async getMonitoredWebsites(userId: string): Promise<MonitoredWebsite[]> {
    return await db
      .select()
      .from(monitoredWebsites)
      .where(eq(monitoredWebsites.userId, userId));
  }

  async addMonitoredWebsite(website: InsertMonitoredWebsite): Promise<MonitoredWebsite> {
    const [result] = await db
      .insert(monitoredWebsites)
      .values(website)
      .returning();
    return result;
  }

  async deleteMonitoredWebsite(id: string, userId: string): Promise<void> {
    await db
      .delete(monitoredWebsites)
      .where(and(eq(monitoredWebsites.id, id), eq(monitoredWebsites.userId, userId)));
  }

  // Pi configuration operations
  async getPiConfig(userId: string): Promise<PiConfig | undefined> {
    const [config] = await db
      .select()
      .from(piConfig)
      .where(eq(piConfig.userId, userId));
    return config && decryptConfig(config);
  }

  async upsertPiConfig(input: InsertPiConfig): Promise<PiConfig> {
    const configData = {
      ...input,
      password: encryptOrNull(input.password),
      privateKey: encryptOrNull(input.privateKey),
    };
    const [config] = await db
      .insert(piConfig)
      .values(configData)
      .onConflictDoUpdate({
        target: piConfig.userId,
        set: {
          host: configData.host,
          port: configData.port,
          username: configData.username,
          password: configData.password,
          privateKey: configData.privateKey,
          isConnected: false,
          updatedAt: new Date(),
        },
      })
      .returning();
    return decryptConfig(config);
  }

  async updatePiConfigConnection(userId: string, isConnected: boolean): Promise<void> {
    await db
      .update(piConfig)
      .set({
        isConnected,
        lastConnected: isConnected ? new Date() : undefined,
      })
      .where(eq(piConfig.userId, userId));
  }

  async deletePiConfig(userId: string): Promise<void> {
    await db
      .delete(piConfig)
      .where(eq(piConfig.userId, userId));
  }

  // Alert settings operations
  async getAlertSettings(userId: string): Promise<AlertSettings | undefined> {
    const [settings] = await db
      .select()
      .from(alertSettings)
      .where(eq(alertSettings.userId, userId));
    return settings;
  }

  async upsertAlertSettings(settingsData: InsertAlertSettings): Promise<AlertSettings> {
    const [settings] = await db
      .insert(alertSettings)
      .values(settingsData)
      .onConflictDoUpdate({
        target: alertSettings.userId,
        set: {
          discordWebhookUrl: settingsData.discordWebhookUrl,
          alertsEnabled: settingsData.alertsEnabled,
          cpuThreshold: settingsData.cpuThreshold,
          memoryThreshold: settingsData.memoryThreshold,
          diskThreshold: settingsData.diskThreshold,
          temperatureThreshold: settingsData.temperatureThreshold,
          cooldownMinutes: settingsData.cooldownMinutes,
          updatedAt: new Date(),
        },
      })
      .returning();
    return settings;
  }

  async updateLastAlertSent(userId: string): Promise<void> {
    await db
      .update(alertSettings)
      .set({ lastAlertSent: new Date() })
      .where(eq(alertSettings.userId, userId));
  }
}

export const storage = new DatabaseStorage();
