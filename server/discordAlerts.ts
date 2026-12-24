import type { SystemMetrics, AlertSettings } from "@shared/schema";
import { ADMIN_ID } from "./auth";
import { resolveBackend } from "./backend";
import { env } from "./env";
import { storage } from "./storage";

const CHECK_INTERVAL_MS = 30_000;

/** Checks thresholds in the background, so alerts work with no browser open. */
export function startAlertLoop(): void {
  if (env.DEMO_MODE) return;
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const settings = await storage.getAlertSettings(ADMIN_ID);
      if (!settings?.alertsEnabled) return;
      const backend = resolveBackend(await storage.getPiConfig(ADMIN_ID));
      if (backend) await checkAndSendAlerts(ADMIN_ID, await backend.getMetrics());
    } catch (error) {
      console.error("Alert check failed:", error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  }, CHECK_INTERVAL_MS);
}

interface AlertTrigger {
  type: "cpu" | "memory" | "disk" | "temperature";
  value: number;
  threshold: number;
}

async function checkAndSendAlerts(
  userId: string,
  metrics: SystemMetrics
): Promise<void> {
  try {
    const settings = await storage.getAlertSettings(userId);
    
    if (!settings?.alertsEnabled || !settings?.discordWebhookUrl) {
      return;
    }

    if (!isValidCooldown(settings)) {
      return;
    }

    const triggers: AlertTrigger[] = [];

    if (metrics.cpu.usage > (settings.cpuThreshold || 90)) {
      triggers.push({
        type: "cpu",
        value: metrics.cpu.usage,
        threshold: settings.cpuThreshold || 90,
      });
    }

    if (metrics.memory.percentage > (settings.memoryThreshold || 85)) {
      triggers.push({
        type: "memory",
        value: metrics.memory.percentage,
        threshold: settings.memoryThreshold || 85,
      });
    }

    if (metrics.disk.percentage > (settings.diskThreshold || 90)) {
      triggers.push({
        type: "disk",
        value: metrics.disk.percentage,
        threshold: settings.diskThreshold || 90,
      });
    }

    if (
      metrics.cpu.temperature > 0 &&
      metrics.cpu.temperature > (settings.temperatureThreshold || 75)
    ) {
      triggers.push({
        type: "temperature",
        value: metrics.cpu.temperature,
        threshold: settings.temperatureThreshold || 75,
      });
    }

    if (triggers.length > 0) {
      await sendDiscordAlert(settings.discordWebhookUrl, metrics, triggers);
      await storage.updateLastAlertSent(userId);
    }
  } catch (error) {
    console.error("Error checking/sending alerts:", error);
  }
}

function isValidCooldown(settings: AlertSettings): boolean {
  if (!settings.lastAlertSent) {
    return true;
  }

  const cooldownMs = (settings.cooldownMinutes || 15) * 60 * 1000;
  const timeSinceLastAlert = Date.now() - new Date(settings.lastAlertSent).getTime();
  
  return timeSinceLastAlert >= cooldownMs;
}

async function sendDiscordAlert(
  webhookUrl: string,
  metrics: SystemMetrics,
  triggers: AlertTrigger[]
): Promise<void> {
  const alertFields = triggers.map((trigger) => {
    const icons: Record<string, string> = {
      cpu: "CPU",
      memory: "Memory",
      disk: "Disk",
      temperature: "Temperature",
    };
    
    const units: Record<string, string> = {
      cpu: "%",
      memory: "%",
      disk: "%",
      temperature: "C",
    };

    return {
      name: `${icons[trigger.type]} Alert`,
      value: `**Current:** ${trigger.value.toFixed(1)}${units[trigger.type]}\n**Threshold:** ${trigger.threshold}${units[trigger.type]}`,
      inline: true,
    };
  });

  const embed = {
    title: "Raspberry Pi Alert",
    description: `Critical thresholds exceeded on **${metrics.hostname}**`,
    color: 0xff4444,
    fields: [
      ...alertFields,
      {
        name: "System Info",
        value: `**Hostname:** ${metrics.hostname}\n**Platform:** ${metrics.platform}\n**Uptime:** ${formatUptime(metrics.uptime)}`,
        inline: false,
      },
    ],
    timestamp: new Date().toISOString(),
    footer: {
      text: "Pi Monitor Dashboard",
    },
  };

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        embeds: [embed],
      }),
    });

    if (!response.ok) {
      throw new Error(`Discord webhook failed: ${response.status}`);
    }

    console.log("[Discord] Alert sent successfully");
  } catch (error) {
    console.error("[Discord] Failed to send alert:", error);
    throw error;
  }
}

export async function testDiscordWebhook(webhookUrl: string): Promise<boolean> {
  try {
    const embed = {
      title: "Pi Monitor - Test Alert",
      description: "This is a test notification from your Raspberry Pi Monitor dashboard.",
      color: 0x00ff88,
      fields: [
        {
          name: "Status",
          value: "Webhook connection successful!",
          inline: true,
        },
      ],
      timestamp: new Date().toISOString(),
      footer: {
        text: "Pi Monitor Dashboard",
      },
    };

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        embeds: [embed],
      }),
    });

    return response.ok;
  } catch (error) {
    console.error("[Discord] Test webhook failed:", error);
    return false;
  }
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}
