// Klien Chrome DevTools Protocol minimal untuk skrip screenshot dokumentasi (tanpa paket baru; cara yang
// sama dengan pengukuran performa Fase 7). Butuh WebSocket global: Node 22+, atau Node 20 dengan
// `--experimental-websocket` (npm run docs:screenshots sudah memasangnya).

import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void; method: string };
type Listener = (params: Record<string, unknown>, sessionId?: string) => void;

/** Lokasi Chrome/Chromium per OS; `CHROME_PATH` menang jika diisi. */
export function findChrome(): string {
  const fromEnv = process.env.CHROME_PATH;
  if (fromEnv) {
    if (!existsSync(fromEnv)) throw new Error(`CHROME_PATH tidak ditemukan: ${fromEnv}`);
    return fromEnv;
  }
  const candidates =
    process.platform === "win32"
      ? [
          path.join(process.env.PROGRAMFILES ?? "C:\\Program Files", "Google", "Chrome", "Application", "chrome.exe"),
          path.join(process.env["PROGRAMFILES(X86)"] ?? "C:\\Program Files (x86)", "Google", "Chrome", "Application", "chrome.exe"),
          path.join(process.env.LOCALAPPDATA ?? "", "Google", "Chrome", "Application", "chrome.exe"),
        ]
      : process.platform === "darwin"
        ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium"]
        : ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  const found = candidates.find((candidate) => candidate && existsSync(candidate));
  if (!found) throw new Error("Chrome tidak ditemukan. Pasang Google Chrome atau isi CHROME_PATH.");
  return found;
}

export class CdpConnection {
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();
  private readonly listeners = new Map<string, Set<Listener>>();

  private constructor(private readonly socket: WebSocket) {
    socket.addEventListener("message", (event) => this.onMessage(String(event.data)));
    socket.addEventListener("close", () => {
      for (const pending of this.pending.values()) pending.reject(new Error(`CDP tertutup saat ${pending.method}`));
      this.pending.clear();
    });
  }

  static async connect(wsUrl: string): Promise<CdpConnection> {
    if (typeof WebSocket === "undefined") {
      throw new Error("WebSocket tidak tersedia. Jalankan lewat `npm run docs:screenshots` (Node 20 butuh --experimental-websocket).");
    }
    const socket = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener("open", () => resolve(), { once: true });
      socket.addEventListener("error", () => reject(new Error("Tidak bisa terhubung ke Chrome DevTools.")), { once: true });
    });
    return new CdpConnection(socket);
  }

  private onMessage(raw: string) {
    const message = JSON.parse(raw) as {
      id?: number;
      method?: string;
      params?: Record<string, unknown>;
      result?: unknown;
      error?: { message: string };
      sessionId?: string;
    };
    if (message.id !== undefined) {
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
      else pending.resolve(message.result);
      return;
    }
    if (message.method) {
      for (const listener of this.listeners.get(message.method) ?? []) listener(message.params ?? {}, message.sessionId);
    }
  }

  send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<T> {
    const id = this.nextId++;
    const payload = JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) });
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject, method });
      this.socket.send(payload);
    });
  }

  on(method: string, listener: Listener): () => void {
    let set = this.listeners.get(method);
    if (!set) {
      set = new Set();
      this.listeners.set(method, set);
    }
    set.add(listener);
    return () => set.delete(listener);
  }

  close() {
    this.socket.close();
  }
}

export type Browser = {
  cdp: CdpConnection;
  close: () => Promise<void>;
};

/** Chrome headless dengan profil sementara (tanpa riwayat, cookie, atau ekstensi milik pengguna). */
export async function launchChrome(): Promise<Browser> {
  const executable = findChrome();
  const profileDir = await mkdtemp(path.join(os.tmpdir(), "galeri-docs-chrome-"));
  const child: ChildProcess = spawn(
    executable,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--hide-scrollbars",
      "--mute-audio",
      "--font-render-hinting=none",
      "--lang=id-ID",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );

  const wsUrl = await new Promise<string>((resolve, reject) => {
    let buffer = "";
    const timer = setTimeout(() => reject(new Error("Chrome tidak merespons dalam 30 detik.")), 30_000);
    child.stderr?.on("data", (chunk: Buffer) => {
      buffer += chunk.toString();
      const match = buffer.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome berhenti sebelum siap (kode ${code}).`));
    });
  });

  const cdp = await CdpConnection.connect(wsUrl);
  return {
    cdp,
    close: async () => {
      try {
        await cdp.send("Browser.close");
      } catch {
        child.kill();
      }
      cdp.close();
      await new Promise((resolve) => {
        if (child.exitCode !== null) resolve(null);
        else child.once("exit", resolve);
        setTimeout(resolve, 5_000);
      });
      await rm(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => undefined);
    },
  };
}
