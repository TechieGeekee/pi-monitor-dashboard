import type { PiConfig } from "@shared/schema";
import { demoBackend } from "./demo";
import { env } from "./env";
import { closeSSH, getSSH } from "./piSSH";
import { createShellBackend, runLocal, type SystemBackend } from "./systemInfo";

const localBackend = createShellBackend(runLocal);

let remote: { key: string; backend: SystemBackend } | null = null;

/**
 * Picks the machine to act on, or null when nothing is connected.
 *
 * A saved Pi never falls back to the local machine: otherwise a dropped SSH
 * connection would turn "shut down the Pi" into "shut down this server".
 */
export function resolveBackend(config: PiConfig | undefined): SystemBackend | null {
  if (env.DEMO_MODE) return demoBackend;
  if (!config) return env.LOCAL_MODE ? localBackend : null;
  if (!config.isConnected) return null;

  const key = `${config.username}@${config.host}:${config.port}`;
  if (remote?.key !== key) {
    remote = {
      key,
      backend: createShellBackend(async (command) => (await getSSH(config)).run(command)),
    };
  }
  return remote.backend;
}

/** Drops the SSH connection; the next request reconnects with fresh settings. */
export function resetRemote(): void {
  closeSSH();
  remote = null;
}
