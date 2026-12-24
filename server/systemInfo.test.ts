import assert from "node:assert/strict";
import { test } from "node:test";
import { createSecretBox } from "./crypto";
import {
  createShellBackend,
  parseConnections,
  parseMetrics,
  parseServices,
} from "./systemInfo";

const sample = (stat: string, rx: number, tx: number) =>
  [
    stat,
    "MemTotal: 8000 kB\nMemFree: 1000 kB\nMemAvailable: 6000 kB",
    "/dev/root 1000 250 750 25% /",
    `  lo: 999 0 0 0 0 0 0 0 999 0\n  eth0: ${rx} 1 0 0 0 0 0 0 ${tx} 1 0\n docker0: 5 0 0 0 0 0 0 0 5 0`,
    "48312",
    "2400000",
    "4",
    "3600.5 100",
    "raspberrypi",
    "Linux aarch64",
    "6.12.25",
  ].join("\n@@\n");

test("metrics are computed from the difference between two samples", () => {
  const first = parseMetrics(sample("cpu 100 0 100 800 0 0 0 0", 1000, 500), null, 0);
  const { metrics } = parseMetrics(sample("cpu 150 0 125 925 0 0 0 0", 5000, 2500), first, 2000);
  assert.equal(metrics.cpu.usage, 37.5);
  assert.equal(metrics.cpu.temperature, 48.312);
  assert.equal(metrics.cpu.speed, 2400);
  assert.equal(metrics.memory.percentage, 25);
  assert.equal(metrics.disk.percentage, 25);
  assert.equal(metrics.network.rxSpeed, 2000);
  assert.equal(metrics.network.txSpeed, 1000);
  assert.equal(metrics.hostname, "raspberrypi");
});

test("the first sample reports no speed spike", () => {
  const { metrics } = parseMetrics(sample("cpu 1 0 1 8 0 0 0 0", 1e9, 1e9), null, 1000);
  assert.equal(metrics.network.rxSpeed, 0);
});

test("services keep running, failed and stopped-but-enabled units", () => {
  const units = [
    "nginx.service loaded active running A web server",
    "smbd.service loaded failed failed Samba",
    "bluetooth.service loaded inactive dead Bluetooth",
    "random.service loaded inactive dead Not enabled",
    "gone.service not-found inactive dead gone",
  ].join("\n");
  const files = "nginx.service enabled enabled\nbluetooth.service enabled enabled\nrandom.service static -";
  assert.deepEqual(parseServices(units, files), [
    { name: "nginx", status: "running", enabled: true },
    { name: "smbd", status: "failed", enabled: false },
    { name: "bluetooth", status: "stopped", enabled: true },
  ]);
});

test("connections handle IPv6 and process names", () => {
  const [conn] = parseConnections('tcp LISTEN 0 511 [::]:80 [::]:* users:(("nginx",pid=42,fd=6))');
  assert.equal(conn.localAddress, "[::]");
  assert.equal(conn.localPort, 80);
  assert.equal(conn.process, "nginx");
  assert.equal(conn.pid, 42);
});

test("shell input is validated before running", async () => {
  const commands: string[] = [];
  const backend = createShellBackend(async (command) => (commands.push(command), ""));
  for (const name of ["nginx; reboot", "$(id)", "-H", "a b", "`id`", "a\nb", ""]) {
    await assert.rejects(backend.controlService(name, "restart"), name);
  }
  for (const pid of [0, 1, -1, 1.5, NaN]) await assert.rejects(backend.killProcess(pid));
  assert.deepEqual(commands, []);
  await backend.controlService("getty@tty1", "restart");
  assert.deepEqual(commands, ["sudo -n systemctl restart getty@tty1.service"]);
});

test("credentials round-trip encrypted and legacy plain text still reads", () => {
  const box = createSecretBox("secret");
  const stored = box.encrypt("hunter2");
  assert.ok(!stored.includes("hunter2"));
  assert.equal(box.decrypt(stored), "hunter2");
  assert.equal(box.decrypt("old-plain-text"), "old-plain-text");
  assert.throws(() => createSecretBox("other").decrypt(stored));
});
