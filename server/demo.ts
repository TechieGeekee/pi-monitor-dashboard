import type { ProcessInfo, ServiceInfo, NetworkConnection, WebsiteStatus } from "@shared/schema";
import type { SystemBackend } from "./systemInfo";

const GB = 1024 ** 3;
const startedAt = Date.now();

/** Smooth, slightly noisy curve around `base`. */
const wave = (base: number, amplitude: number, periodSec: number) => {
  const t = (Date.now() / 1000 / periodSec) * 2 * Math.PI;
  return base + amplitude * (0.6 * Math.sin(t) + 0.3 * Math.sin(t * 2.7 + 1)) + (Math.random() - 0.5) * amplitude * 0.4;
};

const proc = (pid: number, user: string, cpu: number, memory: number, name: string): ProcessInfo => ({
  pid, user, cpu, memory, name, state: cpu > 5 ? "R" : "S", started: "09:14",
});

let processes = [
  proc(1312, "jellyfin", 14.2, 6.1, "/usr/bin/jellyfin --webdir=/usr/share/jellyfin/web"),
  proc(948, "root", 6.8, 3.4, "/usr/bin/dockerd -H fd://"),
  proc(1177, "homeassistant", 5.9, 5.2, "python3 -m homeassistant --config /config"),
  proc(1024, "pihole", 2.1, 1.3, "/usr/bin/pihole-FTL -f"),
  proc(1460, "postgres", 1.4, 2.2, "postgres: checkpointer"),
  proc(873, "www-data", 0.9, 0.8, "nginx: worker process"),
  proc(1533, "pi", 0.6, 1.9, "node /home/pi/bots/discord-bot/index.js"),
  proc(702, "mosquitto", 0.3, 0.2, "/usr/sbin/mosquitto -c /etc/mosquitto/mosquitto.conf"),
  proc(645, "root", 0.1, 0.2, "sshd: /usr/sbin/sshd -D"),
  proc(588, "avahi", 0.1, 0.1, "avahi-daemon: running [raspberrypi.local]"),
];

const services: ServiceInfo[] = [
  { name: "docker", status: "running", enabled: true },
  { name: "jellyfin", status: "running", enabled: true },
  { name: "mosquitto", status: "running", enabled: true },
  { name: "nginx", status: "running", enabled: true },
  { name: "pihole-FTL", status: "running", enabled: true },
  { name: "smbd", status: "failed", enabled: true },
  { name: "ssh", status: "running", enabled: true },
  { name: "bluetooth", status: "stopped", enabled: true },
];

const conn = (
  protocol: string, localAddress: string, localPort: number, state: string,
  pid: number, process: string, remoteAddress = "0.0.0.0", remotePort = 0,
): NetworkConnection => ({ protocol, localAddress, localPort, remoteAddress, remotePort, state, pid, process });

const connections = [
  conn("TCP", "0.0.0.0", 22, "LISTEN", 645, "sshd"),
  conn("TCP", "0.0.0.0", 80, "LISTEN", 873, "nginx"),
  conn("TCP", "0.0.0.0", 443, "LISTEN", 873, "nginx"),
  conn("TCP", "0.0.0.0", 8096, "LISTEN", 1312, "jellyfin"),
  conn("TCP", "127.0.0.1", 5432, "LISTEN", 1460, "postgres"),
  conn("UDP", "0.0.0.0", 53, "UNCONN", 1024, "pihole-FTL"),
  conn("TCP", "192.0.2.10", 22, "ESTABLISHED", 645, "sshd", "192.0.2.25", 51422),
  conn("TCP", "192.0.2.10", 8096, "ESTABLISHED", 1312, "jellyfin", "192.0.2.31", 60310),
];

export const demoBackend: SystemBackend = {
  async getMetrics() {
    const memUsed = wave(3.4, 0.25, 90) * GB;
    const diskUsed = 41.7 * GB;
    return {
      cpu: { usage: wave(34, 22, 26), cores: 4, speed: 2400, temperature: wave(52, 5, 60) },
      memory: { total: 8 * GB, used: memUsed, free: 8 * GB - memUsed, percentage: (memUsed / (8 * GB)) * 100 },
      disk: { total: 117 * GB, used: diskUsed, free: 75.3 * GB, percentage: (diskUsed / (117 * GB)) * 100 },
      network: {
        rxBytes: 148.2 * GB,
        txBytes: 36.9 * GB,
        rxSpeed: Math.max(0, wave(420, 330, 18)) * 1024,
        txSpeed: Math.max(0, wave(130, 110, 13)) * 1024,
      },
      uptime: 12 * 86400 + 7 * 3600 + (Date.now() - startedAt) / 1000,
      hostname: "raspberrypi",
      platform: "Linux aarch64",
      kernelVersion: "6.12.25+rpt-rpi-2712",
    };
  },
  async getProcesses() {
    return processes
      .map((p) => ({ ...p, cpu: Math.max(0, p.cpu * (0.8 + Math.random() * 0.4)) }))
      .sort((a, b) => b.cpu - a.cpu);
  },
  async killProcess(pid) {
    processes = processes.filter((p) => p.pid !== pid);
  },
  async getServices() {
    return services;
  },
  async controlService(name, action) {
    const service = services.find((s) => s.name === name);
    if (service) service.status = action === "stop" ? "stopped" : "running";
  },
  async getConnections() {
    return connections;
  },
  async shutdown() {},
  async reboot() {},
};

/** Fake result, so demo mode makes no outbound requests. */
export function demoWebsiteStatus(url: string): Pick<WebsiteStatus, "status" | "responseTime"> {
  return url.includes("offline")
    ? { status: "offline", responseTime: 10_000 }
    : { status: "online", responseTime: Math.round(wave(48, 25, 20)) };
}
