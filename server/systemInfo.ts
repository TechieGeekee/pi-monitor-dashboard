import { exec } from "child_process";
import { promisify } from "util";
import type {
  SystemMetrics,
  ProcessInfo,
  ServiceInfo,
  NetworkConnection,
  WebsiteStatus,
} from "@shared/schema";

export type ServiceAction = "start" | "stop" | "restart";

/** A machine being monitored: this one, a Pi over SSH, or the demo. */
export interface SystemBackend {
  getMetrics(): Promise<SystemMetrics>;
  getProcesses(): Promise<ProcessInfo[]>;
  killProcess(pid: number): Promise<void>;
  getServices(): Promise<ServiceInfo[]>;
  controlService(name: string, action: ServiceAction): Promise<void>;
  getConnections(): Promise<NetworkConnection[]>;
  shutdown(): Promise<void>;
  reboot(): Promise<void>;
}

/** Runs a shell command and resolves to its stdout, rejecting on failure. */
export type Runner = (command: string) => Promise<string>;

const execAsync = promisify(exec);
export const runLocal: Runner = async (command) =>
  (await execAsync(command, { timeout: 20_000, maxBuffer: 4 * 1024 * 1024 })).stdout;

// A single command, because sshd only allows a limited number of parallel sessions.
const METRICS_COMMAND = [
  "head -1 /proc/stat",
  "cat /proc/meminfo",
  "df -P -B1 / | tail -1",
  "cat /proc/net/dev",
  "cat /sys/class/thermal/thermal_zone0/temp 2>/dev/null",
  "cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq 2>/dev/null",
  "nproc",
  "cat /proc/uptime",
  "uname -n",
  "uname -sm",
  "uname -r",
].join("; echo '@@'; ");

interface Sample {
  at: number;
  cpuIdle: number;
  cpuTotal: number;
  metrics: SystemMetrics;
}

export function parseMetrics(output: string, prev: Sample | null, at: number): Sample {
  const [stat, meminfo, df, netdev, temp, freq, nproc, uptime, hostname, platform, kernel] = output
    .split("@@")
    .map((part) => part.trim());

  // user nice system idle iowait irq softirq steal
  const ticks = stat.split(/\s+/).slice(1, 9).map(Number);
  const cpuIdle = ticks[3] + ticks[4];
  const cpuTotal = ticks.reduce((sum, n) => sum + n, 0);
  const totalDelta = prev ? cpuTotal - prev.cpuTotal : 0;
  const cpuUsage = prev && totalDelta > 0 ? (1 - (cpuIdle - prev.cpuIdle) / totalDelta) * 100 : 0;

  const mem = (key: string) =>
    Number(meminfo.match(new RegExp(`^${key}:\\s+(\\d+)`, "m"))?.[1] ?? 0) * 1024;
  const memTotal = mem("MemTotal");
  const memFree = mem("MemAvailable");

  const [, diskTotal, diskUsed, diskFree] = df.split(/\s+/).map(Number);

  let rxBytes = 0;
  let txBytes = 0;
  for (const line of netdev.split("\n")) {
    const match = line.match(/^\s*((?:eth|en|wlan|wl)\w*):\s*(.*)$/);
    if (!match) continue;
    const fields = match[2].split(/\s+/).map(Number);
    rxBytes += fields[0];
    txBytes += fields[8];
  }
  const seconds = prev ? (at - prev.at) / 1000 : 0;
  const rate = (now: number, before = 0) => (seconds > 0 ? Math.max(0, (now - before) / seconds) : 0);

  return {
    at,
    cpuIdle,
    cpuTotal,
    metrics: {
      cpu: {
        usage: Math.min(100, Math.max(0, cpuUsage)),
        cores: parseInt(nproc) || 1,
        speed: (Number(freq) || 0) / 1000,
        temperature: (Number(temp) || 0) / 1000,
      },
      memory: {
        total: memTotal,
        used: memTotal - memFree,
        free: memFree,
        percentage: memTotal ? ((memTotal - memFree) / memTotal) * 100 : 0,
      },
      disk: {
        total: diskTotal || 0,
        used: diskUsed || 0,
        free: diskFree || 0,
        percentage: diskTotal ? (diskUsed / diskTotal) * 100 : 0,
      },
      network: {
        rxBytes,
        txBytes,
        rxSpeed: rate(rxBytes, prev?.metrics.network.rxBytes),
        txSpeed: rate(txBytes, prev?.metrics.network.txBytes),
      },
      uptime: parseFloat(uptime) || 0,
      hostname,
      platform,
      kernelVersion: kernel,
    },
  };
}

export function parseProcesses(output: string): ProcessInfo[] {
  return output
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter((parts) => parts.length >= 7)
    .map(([pid, user, cpu, memory, state, started, ...name]) => ({
      pid: parseInt(pid),
      user,
      cpu: parseFloat(cpu) || 0,
      memory: parseFloat(memory) || 0,
      state,
      started,
      name: name.join(" "),
    }));
}

/** Lists running and failed services, plus stopped ones that are enabled at boot. */
export function parseServices(units: string, unitFiles: string): ServiceInfo[] {
  const enabled = new Set(
    unitFiles
      .split("\n")
      .map((line) => line.trim().split(/\s+/))
      .filter(([, state]) => state?.startsWith("enabled"))
      .map(([name]) => name),
  );
  const services: ServiceInfo[] = [];
  for (const line of units.split("\n")) {
    const [unit, load, active, sub] = line.trim().split(/\s+/);
    if (!unit?.endsWith(".service") || load !== "loaded") continue;
    const status =
      active === "failed" ? "failed" : sub === "running" ? "running" : active === "inactive" ? "stopped" : null;
    if (!status || (status === "stopped" && !enabled.has(unit))) continue;
    services.push({ name: unit.slice(0, -".service".length), status, enabled: enabled.has(unit) });
  }
  return services;
}

export function parseConnections(output: string): NetworkConnection[] {
  const splitAddress = (address: string): [string, number] => {
    const colon = address.lastIndexOf(":");
    return [address.slice(0, colon), parseInt(address.slice(colon + 1)) || 0];
  };
  return output
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter((parts) => parts.length >= 6)
    .map(([protocol, state, , , local, remote, users = ""]) => {
      const [localAddress, localPort] = splitAddress(local);
      const [remoteAddress, remotePort] = splitAddress(remote);
      const owner = users.match(/"([^"]+)",pid=(\d+)/);
      return {
        protocol: protocol.toUpperCase(),
        localAddress,
        localPort,
        remoteAddress,
        remotePort,
        state: state === "ESTAB" ? "ESTABLISHED" : state,
        pid: owner ? parseInt(owner[2]) : 0,
        process: owner?.[1] ?? "",
      };
    });
}

const SERVICE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.@:-]*$/;
export const isValidServiceName = (name: unknown): name is string =>
  typeof name === "string" && name.length < 256 && SERVICE_NAME.test(name);

export function createShellBackend(run: Runner): SystemBackend {
  let last: Sample | null = null;

  const sample = async () => (last = parseMetrics(await run(METRICS_COMMAND), last, Date.now()));

  return {
    async getMetrics() {
      // Usage and speed are deltas: reuse very recent samples, and take two the first time.
      if (last && Date.now() - last.at < 1000) return last.metrics;
      if (!last) {
        await sample();
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      return (await sample()).metrics;
    },
    async getProcesses() {
      return parseProcesses(
        await run("ps -eo pid=,user=,pcpu=,pmem=,stat=,start_time=,args= --sort=-pcpu | head -50"),
      );
    },
    async killProcess(pid) {
      if (!Number.isSafeInteger(pid) || pid <= 1) throw new Error("Invalid PID");
      await run(`kill -9 ${pid}`);
    },
    async getServices() {
      const flags = "--type=service --plain --no-legend --no-pager";
      const [units, files] = (
        await run(`systemctl list-units --all ${flags} && echo '@@' && systemctl list-unit-files ${flags}`)
      ).split("@@");
      return parseServices(units, files ?? "");
    },
    async controlService(name, action) {
      if (!isValidServiceName(name)) throw new Error("Invalid service name");
      await run(`sudo -n systemctl ${action} ${name}.service`);
    },
    async getConnections() {
      return parseConnections(await run("ss -tunapH | head -100"));
    },
    async shutdown() {
      await run("sudo -n shutdown -h now");
    },
    async reboot() {
      await run("sudo -n reboot");
    },
  };
}

export async function checkWebsiteStatus(
  url: string,
): Promise<Pick<WebsiteStatus, "status" | "responseTime">> {
  const start = Date.now();
  try {
    const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(10_000) });
    const status = response.ok ? "online" : response.status >= 500 ? "offline" : "warning";
    return { status, responseTime: Date.now() - start };
  } catch {
    return { status: "offline", responseTime: Date.now() - start };
  }
}
