import { Client, type ConnectConfig } from "ssh2";
import type { PiConfig } from "@shared/schema";

const RETRY_DELAY_MS = 30_000;
const COMMAND_TIMEOUT_MS = 20_000;

/** One SSH connection. Commands reject when they exit with a non-zero status. */
class PiSSHClient {
  private client = new Client();
  connected = false;

  connect(config: PiConfig): Promise<void> {
    const sshConfig: ConnectConfig = {
      host: config.host,
      port: config.port || 22,
      username: config.username,
      readyTimeout: 20_000,
      keepaliveInterval: 5000,
      keepaliveCountMax: 3,
    };

    if (config.privateKey?.trim()) {
      sshConfig.privateKey = config.privateKey;
    } else if (config.password) {
      sshConfig.password = config.password;
    } else {
      return Promise.reject(new Error("No password or private key saved"));
    }

    return new Promise((resolve, reject) => {
      this.client.on("ready", () => {
        this.connected = true;
        resolve();
      });
      this.client.on("error", (err) => {
        this.connected = false;
        reject(err);
      });
      this.client.on("close", () => {
        this.connected = false;
        reject(new Error("SSH connection closed"));
      });
      // Throws synchronously on a malformed private key, which rejects this promise.
      this.client.connect(sshConfig);
    });
  }

  run = (command: string): Promise<string> =>
    new Promise((resolve, reject) => {
      if (!this.connected) return reject(new Error("SSH not connected"));

      const timer = setTimeout(() => {
        reject(new Error("SSH command timed out"));
        this.disconnect();
      }, COMMAND_TIMEOUT_MS);

      this.client.exec(command, (err, stream) => {
        if (err) {
          clearTimeout(timer);
          return reject(err);
        }
        let stdout = "";
        let stderr = "";
        stream.on("data", (data: Buffer) => (stdout += data));
        stream.stderr.on("data", (data: Buffer) => (stderr += data));
        stream.on("close", (code: number | null | undefined) => {
          clearTimeout(timer);
          // No exit code means the connection dropped, e.g. during a reboot.
          if (code) reject(new Error(stderr.trim() || `Command exited with code ${code}`));
          else resolve(stdout);
        });
      });
    });

  disconnect() {
    this.connected = false;
    this.client.end();
  }
}

let current: PiSSHClient | null = null;
let pending: Promise<PiSSHClient> | null = null;
let retryAfter = 0;

/** Returns the live connection, reconnecting if it dropped. */
export function getSSH(config: PiConfig): Promise<PiSSHClient> {
  if (current?.connected) return Promise.resolve(current);
  if (pending) return pending;
  // Avoid hammering the Pi (and tripping fail2ban) while it is unreachable.
  if (Date.now() < retryAfter) return Promise.reject(new Error("Raspberry Pi is unreachable, retrying shortly"));

  const client = new PiSSHClient();
  const attempt = client
    .connect(config)
    .then(() => {
      // closeSSH() ran while we were connecting.
      if (pending !== attempt) {
        client.disconnect();
        throw new Error("SSH connection was closed");
      }
      current = client;
      return client;
    })
    .catch((err) => {
      if (pending === attempt) retryAfter = Date.now() + RETRY_DELAY_MS;
      throw err;
    })
    .finally(() => {
      if (pending === attempt) pending = null;
    });
  pending = attempt;
  return attempt;
}

export function closeSSH(): void {
  current?.disconnect();
  current = null;
  pending = null;
  retryAfter = 0;
}
