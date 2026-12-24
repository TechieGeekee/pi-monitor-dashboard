import type { Express, Request, Response } from "express";
import { z } from "zod";
import { setupAuth, isAuthenticated } from "./auth";
import { resetRemote, resolveBackend } from "./backend";
import { demoWebsiteStatus } from "./demo";
import { testDiscordWebhook } from "./discordAlerts";
import { env } from "./env";
import { getSSH } from "./piSSH";
import { storage } from "./storage";
import { checkWebsiteStatus, isValidServiceName, type SystemBackend } from "./systemInfo";
import type { PiConfig, PublicPiConfig, WebsiteStatus } from "@shared/schema";

const piConfigInput = z.object({
  host: z.string().trim().min(1).max(255),
  port: z.coerce.number().int().min(1).max(65535).default(22),
  username: z.string().trim().min(1).max(64),
  password: z.string().max(1024).optional(),
  privateKey: z.string().max(20_000).optional(),
});

/** Accepts "ssh://host" and "host:2222" as well as a bare host. */
function parseHost(input: string, port: number): { host: string; port: number } {
  const host = input.replace(/^\w+:\/\//, "").replace(/\/+$/, "");
  const match = host.match(/^([^:]+):(\d+)$/);
  return match ? { host: match[1], port: port === 22 ? Number(match[2]) : port } : { host, port };
}

function toPublicConfig(config: PiConfig): PublicPiConfig {
  const { password, privateKey, ...rest } = config;
  return { ...rest, hasPassword: Boolean(password), hasPrivateKey: Boolean(privateKey) };
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Wraps a route that acts on the monitored machine. */
function withBackend(handler: (backend: SystemBackend, req: Request, res: Response) => Promise<unknown>) {
  return async (req: Request, res: Response) => {
    try {
      const backend = resolveBackend(await storage.getPiConfig(req.session.userId!));
      if (!backend) return res.status(409).json({ message: "Raspberry Pi not connected" });
      await handler(backend, req, res);
    } catch (error) {
      console.error(`${req.method} ${req.path} failed:`, errorMessage(error));
      res.status(502).json({ message: errorMessage(error) });
    }
  };
}

export async function registerRoutes(app: Express): Promise<void> {
  await setupAuth(app);

  app.get("/api/auth/user", isAuthenticated, async (req, res) => {
    try {
      res.json(await storage.getUser(req.session.userId!));
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Pi configuration routes
  app.get("/api/pi/config", isAuthenticated, async (req, res) => {
    try {
      const config = await storage.getPiConfig(req.session.userId!);
      res.json(config ? toPublicConfig(config) : null);
    } catch (error) {
      console.error("Error fetching Pi config:", error);
      res.status(500).json({ message: "Failed to fetch Pi config" });
    }
  });

  app.post("/api/pi/config", isAuthenticated, async (req, res) => {
    try {
      const input = piConfigInput.safeParse(req.body);
      if (!input.success) {
        return res.status(400).json({ message: "A valid host, port and username are required" });
      }
      const userId = req.session.userId!;
      const { username } = input.data;
      const { host, port } = parseHost(input.data.host, input.data.port);

      let password = input.data.password || null;
      let privateKey = input.data.privateKey?.trim() ? input.data.privateKey.trim() + "\n" : null;
      if (!password && !privateKey) {
        // The browser never receives saved credentials, so blank means "unchanged".
        const saved = await storage.getPiConfig(userId);
        password = saved?.password ?? null;
        privateKey = saved?.privateKey ?? null;
      }

      const config = await storage.upsertPiConfig({ userId, host, port, username, password, privateKey });
      resetRemote();
      res.json(toPublicConfig(config));
    } catch (error) {
      console.error("Error saving Pi config:", error);
      res.status(500).json({ message: "Failed to save Pi config" });
    }
  });

  app.post("/api/pi/connect", isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const config = await storage.getPiConfig(userId);
      if (!config) {
        return res.status(400).json({ message: "No Pi configuration found" });
      }

      resetRemote();
      if (!env.DEMO_MODE) await getSSH(config);
      await storage.updatePiConfigConnection(userId, true);
      res.json({ success: true, message: "Connected to Pi" });
    } catch (error) {
      console.error("Error connecting to Pi:", errorMessage(error));
      res.status(502).json({ message: `Could not connect: ${errorMessage(error)}` });
    }
  });

  app.post("/api/pi/disconnect", isAuthenticated, async (req, res) => {
    try {
      resetRemote();
      await storage.updatePiConfigConnection(req.session.userId!, false);
      res.json({ success: true, message: "Disconnected from Pi" });
    } catch (error) {
      console.error("Error disconnecting:", error);
      res.status(500).json({ message: "Failed to disconnect" });
    }
  });

  app.delete("/api/pi/config", isAuthenticated, async (req, res) => {
    try {
      resetRemote();
      await storage.deletePiConfig(req.session.userId!);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting Pi config:", error);
      res.status(500).json({ message: "Failed to delete Pi config" });
    }
  });

  // System routes: all act on whichever machine is connected
  app.get("/api/system/metrics", isAuthenticated, withBackend(async (backend, _req, res) => {
    res.json(await backend.getMetrics());
  }));

  app.get("/api/system/processes", isAuthenticated, withBackend(async (backend, _req, res) => {
    res.json(await backend.getProcesses());
  }));

  app.post("/api/system/kill", isAuthenticated, withBackend(async (backend, req, res) => {
    const { pid } = req.body;
    if (!Number.isSafeInteger(pid) || pid <= 1) {
      return res.status(400).json({ message: "Invalid PID" });
    }
    await backend.killProcess(pid);
    res.json({ message: "Process terminated" });
  }));

  app.get("/api/system/services", isAuthenticated, withBackend(async (backend, _req, res) => {
    res.json(await backend.getServices());
  }));

  app.post("/api/system/service", isAuthenticated, withBackend(async (backend, req, res) => {
    const { name, action } = req.body;
    if (!isValidServiceName(name) || !["start", "stop", "restart"].includes(action)) {
      return res.status(400).json({ message: "Invalid service command" });
    }
    await backend.controlService(name, action);
    res.json({ message: `Service ${action} successful` });
  }));

  app.get("/api/system/network/connections", isAuthenticated, withBackend(async (backend, _req, res) => {
    res.json(await backend.getConnections());
  }));

  app.post("/api/system/shutdown", isAuthenticated, withBackend(async (backend, _req, res) => {
    await backend.shutdown();
    res.json({ message: "System shutting down" });
  }));

  app.post("/api/system/reboot", isAuthenticated, withBackend(async (backend, _req, res) => {
    await backend.reboot();
    res.json({ message: "System rebooting" });
  }));

  // Alert settings routes
  app.get("/api/alerts/settings", isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const settings = await storage.getAlertSettings(userId);
      res.json(settings || null);
    } catch (error) {
      console.error("Error fetching alert settings:", error);
      res.status(500).json({ message: "Failed to fetch alert settings" });
    }
  });

  app.post("/api/alerts/settings", isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const {
        discordWebhookUrl,
        alertsEnabled,
        cpuThreshold,
        memoryThreshold,
        diskThreshold,
        temperatureThreshold,
        cooldownMinutes,
      } = req.body;

      // Validate Discord webhook URL format if provided
      if (discordWebhookUrl && discordWebhookUrl.length > 0) {
        const webhookPattern = /^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/;
        if (!webhookPattern.test(discordWebhookUrl)) {
          return res.status(400).json({ message: "Invalid Discord webhook URL format" });
        }
      }

      // Validate threshold ranges
      const validateThreshold = (val: any, min: number, max: number, def: number): number => {
        const n = Number(val);
        if (isNaN(n) || n < min || n > max) return def;
        return n;
      };

      const settings = await storage.upsertAlertSettings({
        userId,
        discordWebhookUrl: discordWebhookUrl || null,
        alertsEnabled: Boolean(alertsEnabled),
        cpuThreshold: validateThreshold(cpuThreshold, 50, 100, 90),
        memoryThreshold: validateThreshold(memoryThreshold, 50, 100, 85),
        diskThreshold: validateThreshold(diskThreshold, 50, 100, 90),
        temperatureThreshold: validateThreshold(temperatureThreshold, 50, 100, 75),
        cooldownMinutes: validateThreshold(cooldownMinutes, 5, 120, 15),
      });

      res.json(settings);
    } catch (error) {
      console.error("Error saving alert settings:", error);
      res.status(500).json({ message: "Failed to save alert settings" });
    }
  });

  app.post("/api/alerts/test", isAuthenticated, async (req, res) => {
    try {
      const { webhookUrl } = req.body;

      if (!webhookUrl) {
        return res.status(400).json({ message: "Webhook URL required" });
      }

      // Validate Discord webhook URL format
      const webhookPattern = /^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/;
      if (!webhookPattern.test(webhookUrl)) {
        return res.status(400).json({ message: "Invalid Discord webhook URL format" });
      }

      const success = await testDiscordWebhook(webhookUrl);
      if (success) {
        res.json({ success: true, message: "Test alert sent successfully" });
      } else {
        res.status(400).json({ message: "Failed to send test alert. Check your webhook URL." });
      }
    } catch (error) {
      console.error("Error testing webhook:", error);
      res.status(500).json({ message: "Failed to test webhook" });
    }
  });

  // Website monitoring
  app.get("/api/websites/status", isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const websites = await storage.getMonitoredWebsites(userId);
      
      const statusPromises = websites.map(async (website): Promise<WebsiteStatus> => {
        const { status, responseTime } = env.DEMO_MODE
          ? demoWebsiteStatus(website.url)
          : await checkWebsiteStatus(website.url);
        return {
          id: website.id,
          name: website.name,
          url: website.url,
          status,
          responseTime,
          lastChecked: new Date().toISOString(),
        };
      });
      
      const statuses = await Promise.all(statusPromises);
      res.json(statuses);
    } catch (error) {
      console.error("Error fetching website status:", error);
      res.status(500).json({ message: "Failed to fetch website status" });
    }
  });

  app.post("/api/websites", isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const { name, url, port } = req.body;
      
      if (!name || !url) {
        return res.status(400).json({ message: "Name and URL are required" });
      }
      
      // The optional port overrides the one in the URL.
      let target: URL;
      try {
        target = new URL(url);
        if (port) target.port = String(port);
      } catch {
        return res.status(400).json({ message: "Invalid URL" });
      }
      if (!["http:", "https:"].includes(target.protocol)) {
        return res.status(400).json({ message: "Only http and https URLs can be monitored" });
      }

      const website = await storage.addMonitoredWebsite({
        userId,
        name,
        url: target.href,
        port: port || null,
        isActive: true,
      });
      
      res.json(website);
    } catch (error) {
      console.error("Error adding website:", error);
      res.status(500).json({ message: "Failed to add website" });
    }
  });

  app.delete("/api/websites/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const { id } = req.params;
      
      await storage.deleteMonitoredWebsite(id, userId);
      res.json({ message: "Website removed" });
    } catch (error) {
      console.error("Error deleting website:", error);
      res.status(500).json({ message: "Failed to delete website" });
    }
  });
}
