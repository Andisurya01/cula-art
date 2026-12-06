// Satu tab Chrome untuk skrip screenshot: ukuran layar, mode terang/gelap, navigasi, klik, ketik, dan ambil
// gambar. Elemen dicari dari teks yang terlihat pengguna (tombol, tautan, label), bukan kelas CSS, supaya
// daftar screenshot tetap terbaca dan tidak mudah rusak saat gaya berubah.

import type { Browser, CdpConnection } from "./cdp";

/** `desktop-tinggi` = desktop dengan layar lebih tinggi, untuk dialog panjang yang tombolnya di bawah. */
export type ViewportName = "desktop" | "desktop-tinggi" | "mobile";
export type ColorMode = "light" | "dark";

export const VIEWPORTS: Record<ViewportName, { width: number; height: number; mobile: boolean; scale: number }> = {
  desktop: { width: 1280, height: 800, mobile: false, scale: 1 },
  "desktop-tinggi": { width: 1280, height: 1100, mobile: false, scale: 1 },
  mobile: { width: 390, height: 844, mobile: true, scale: 2 },
};

/**
 * Cara mencari elemen. `text` cocok dengan teks terlihat, aria-label, atau title (tanpa beda huruf besar);
 * `exact` = harus sama persis. `label` mencari kolom isian lewat label/aria-label/placeholder.
 * `within` membatasi pencarian ke elemen terlihat TERAKHIR yang cocok dengan selektor itu (mis. dialog
 * yang paling atas). `nth` memilih kecocokan ke-n (mulai 0).
 */
export type Target = {
  css?: string;
  text?: string;
  exact?: boolean;
  label?: string;
  within?: string;
  nth?: number;
};

export const DIALOG = "[role=dialog], [role=alertdialog]";

const FIND_SOURCE = String.raw`(spec) => {
  const norm = (s) => (s || "").replace(/\s+/g, " ").trim().toLowerCase();
  const want = norm(spec.text || spec.label || "");
  const match = (s) => {
    const v = norm(s);
    if (!v) return false;
    return spec.exact ? v === want : v.includes(want);
  };
  const visible = (el) => {
    if (!el || !(el instanceof Element)) return false;
    if (el.getClientRects().length === 0) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none";
  };
  let root = document;
  if (spec.within) {
    const scopes = [...document.querySelectorAll(spec.within)].filter(visible);
    if (scopes.length === 0) return null;
    root = scopes[scopes.length - 1];
  }
  let els = [];
  if (spec.label) {
    for (const label of root.querySelectorAll("label")) {
      if (!match(label.innerText || label.textContent)) continue;
      const control = label.control || (label.htmlFor && document.getElementById(label.htmlFor))
        || label.querySelector("input, textarea, select, button");
      if (control) els.push(control);
    }
    for (const el of root.querySelectorAll("input, textarea, select, [role=combobox], [role=spinbutton]")) {
      if (match(el.getAttribute("aria-label")) || match(el.getAttribute("placeholder"))) els.push(el);
    }
    for (const el of root.querySelectorAll("[aria-labelledby]")) {
      const ids = el.getAttribute("aria-labelledby").split(/\s+/);
      const text = ids.map((id) => document.getElementById(id)?.textContent || "").join(" ");
      if (match(text)) els.push(el);
    }
  } else {
    const selector = spec.css || "button, a, [role=button], [role=tab], [role=option], [role=menuitem], [role=menuitemradio], [role=radio], [role=checkbox], [role=switch], [role=combobox], summary, label";
    els = [...root.querySelectorAll(selector)];
    if (root !== document && root.matches(selector)) els.unshift(root);
    if (spec.text) {
      els = els.filter((el) => match(el.innerText || el.textContent) || match(el.getAttribute("aria-label")) || match(el.getAttribute("title")));
      // Elemen terdalam dulu: tombol di dalam kartu bertautan menang atas kartunya.
      els = els.filter((el) => !els.some((other) => other !== el && el.contains(other)));
    }
  }
  els = els.filter(visible);
  return els[spec.nth || 0] || null;
}`;

export type PageIssue = { kind: "console" | "exception" | "overflow"; message: string };

export class Page {
  /** Request yang belum selesai: id → URL dan waktu mulai. */
  private inflight = new Map<string, { url: string; start: number }>();
  private readonly debug = process.env.DOCS_DEBUG === "1";
  private lastNetworkActivity = Date.now();
  private themeScriptId: string | null = null;
  readonly issues: PageIssue[] = [];

  private constructor(
    private readonly cdp: CdpConnection,
    private readonly sessionId: string,
    readonly baseUrl: string,
  ) {}

  static async open(browser: Browser, baseUrl: string): Promise<Page> {
    const { cdp } = browser;
    const { targetId } = await cdp.send<{ targetId: string }>("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true });
    const page = new Page(cdp, sessionId, baseUrl);
    await page.init();
    return page;
  }

  private send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}) {
    return this.cdp.send<T>(method, params, this.sessionId);
  }

  private async init() {
    const mine = (handler: (params: Record<string, unknown>) => void) => (params: Record<string, unknown>, sessionId?: string) => {
      if (sessionId === this.sessionId) handler(params);
    };
    this.cdp.on(
      "Network.requestWillBeSent",
      mine((params) => {
        const type = params.type as string | undefined;
        if (type === "EventSource" || type === "WebSocket") return;
        const url = (params.request as { url?: string } | undefined)?.url ?? "";
        this.inflight.set(params.requestId as string, { url, start: Date.now() });
        if (this.debug) console.log(`[docs:debug] request ${type ?? "?"} ${url.slice(0, 160)}`);
        this.lastNetworkActivity = Date.now();
      }),
    );
    const done = mine((params) => {
      this.inflight.delete(params.requestId as string);
      this.lastNetworkActivity = Date.now();
    });
    this.cdp.on("Network.loadingFinished", done);
    this.cdp.on("Network.loadingFailed", done);
    this.cdp.on(
      "Runtime.consoleAPICalled",
      mine((params) => {
        if (this.debug) {
          const text = ((params.args as { value?: unknown; description?: string }[]) ?? []).map((a) => String(a.value ?? a.description ?? "")).join(" ");
          console.log(`[docs:debug] console.${String(params.type)} ${text.slice(0, 300)}`);
        }
        if (params.type !== "error") return;
        const args = (params.args as { value?: unknown; description?: string }[]) ?? [];
        this.issues.push({ kind: "console", message: args.map((a) => String(a.value ?? a.description ?? "")).join(" ").slice(0, 300) });
      }),
    );
    this.cdp.on(
      "Runtime.exceptionThrown",
      mine((params) => {
        const details = params.exceptionDetails as { text?: string; exception?: { description?: string } };
        this.issues.push({ kind: "exception", message: (details.exception?.description ?? details.text ?? "").slice(0, 300) });
      }),
    );

    if (this.debug) {
      this.cdp.on(
        "Page.frameNavigated",
        mine((params) => {
          const frame = params.frame as { parentId?: string; url?: string };
          if (!frame.parentId) console.log(`[docs:debug] navigasi ${frame.url}`);
        }),
      );
    }
    await this.send("Page.enable");
    await this.send("Runtime.enable");
    await this.send("Network.enable");
    // HMR tanpa muat ulang: di next dev, pesan HMR (mis. "building"/"serverComponentChanges" setelah setiap
    // request) bisa memuat ulang halaman terus-menerus, sehingga jaringan tidak pernah tenang dan isi form hilang
    // di tengah alur. Koneksi /_next/hmr tetap dibuka (Next menunggunya sebelum hydrate), tetapi pesan yang
    // memicu refresh atau muat ulang dibuang. Skrip tidak mengubah kode selama berjalan, jadi tidak ada yang hilang.
    await this.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(() => {
        const Real = window.WebSocket;
        const DROP = new Set(["reloadPage", "serverComponentChanges", "staticParamsChanged", "middlewareChanges",
          "clientChanges", "serverOnlyChanges", "building", "built", "turbopack-message", "addedPage", "removedPage",
          "devPagesManifestUpdate"]);
        let synced = false;
        const pass = (event) => {
          if (typeof event.data !== "string") return true;
          let type;
          try { type = JSON.parse(event.data).type; } catch { return true; }
          if (type === "sync") { if (synced) return false; synced = true; return true; }
          return !DROP.has(type);
        };
        const nativeOnMessage = Object.getOwnPropertyDescriptor(Real.prototype, "onmessage");
        function DocsWebSocket(url, protocols) {
          const ws = protocols === undefined ? new Real(url) : new Real(url, protocols);
          if (!String(url).includes("/_next/hmr")) return ws;
          let current = null;
          Object.defineProperty(ws, "onmessage", {
            configurable: true,
            get: () => current,
            set: (handler) => {
              current = handler;
              nativeOnMessage.set.call(ws, handler ? (event) => { if (pass(event)) handler.call(ws, event); } : null);
            },
          });
          const add = ws.addEventListener.bind(ws);
          ws.addEventListener = (type, listener, options) =>
            type === "message" ? add(type, (event) => { if (pass(event)) listener.call(ws, event); }, options) : add(type, listener, options);
          return ws;
        }
        DocsWebSocket.prototype = Real.prototype;
        for (const key of ["CONNECTING", "OPEN", "CLOSING", "CLOSED"]) DocsWebSocket[key] = Real[key];
        window.WebSocket = DocsWebSocket;
      })();`,
    });
    // Indikator dan overlay pengembangan Next (next dev) tidak ikut screenshot.
    await this.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `document.addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.textContent = "nextjs-portal { display: none !important; }";
        document.head.appendChild(style);
      });`,
    });
  }

  /** Ukuran layar, mode warna (next-themes di localStorage), dan "kurangi gerakan" (animasi mati, isi langsung tampil). */
  async setup(viewport: ViewportName, mode: ColorMode) {
    const v = VIEWPORTS[viewport];
    await this.send("Emulation.setDeviceMetricsOverride", {
      width: v.width,
      height: v.height,
      deviceScaleFactor: v.scale,
      mobile: v.mobile,
    });
    await this.send("Emulation.setTouchEmulationEnabled", { enabled: v.mobile, maxTouchPoints: v.mobile ? 5 : 1 });
    await this.send("Emulation.setEmulatedMedia", {
      features: [
        { name: "prefers-color-scheme", value: mode },
        { name: "prefers-reduced-motion", value: "reduce" },
      ],
    });
    if (this.themeScriptId) {
      await this.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: this.themeScriptId });
    }
    const { identifier } = await this.send<{ identifier: string }>("Page.addScriptToEvaluateOnNewDocument", {
      source: `try { localStorage.setItem("theme", ${JSON.stringify(mode)}); } catch {}`,
    });
    this.themeScriptId = identifier;
  }

  url(path: string): string {
    return new URL(path, this.baseUrl).toString();
  }

  async goto(path: string, { timeoutMs = 180_000 } = {}) {
    this.inflight.clear();
    const loaded = this.waitForEvent("Page.loadEventFired", timeoutMs);
    const result = await this.send<{ errorText?: string }>("Page.navigate", { url: this.url(path) });
    if (result.errorText) throw new Error(`Gagal membuka ${path}: ${result.errorText}`);
    await loaded;
    await this.settle();
    await this.waitForHydration();
  }

  /**
   * Tunggu React selesai hydrate (elemen interaktif punya properti React). Di next dev, klik sebelum itu
   * menjadi submit HTML biasa (mis. form login terkirim sebagai GET).
   */
  async waitForHydration(timeoutMs = 120_000) {
    const start = Date.now();
    const check = `(() => {
      const els = [...document.querySelectorAll("button, input, a[href]")].slice(0, 20);
      if (els.length === 0) return true;
      return els.some((el) => Object.keys(el).some((key) => key.startsWith("__reactProps$")));
    })()`;
    while (!(await this.evaluate<boolean>(check))) {
      if (Date.now() - start > timeoutMs) throw new Error("Halaman tidak selesai hydrate.");
      await sleep(200);
    }
  }

  async reload() {
    this.inflight.clear();
    const loaded = this.waitForEvent("Page.loadEventFired", 120_000);
    await this.send("Page.reload", { ignoreCache: true });
    await loaded;
    await this.settle();
    await this.waitForHydration();
  }

  private waitForEvent(method: string, timeoutMs: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        reject(new Error(`Menunggu ${method} lebih dari ${timeoutMs / 1000} detik.`));
      }, timeoutMs);
      const off = this.cdp.on(method, (_params, sessionId) => {
        if (sessionId !== this.sessionId) return;
        clearTimeout(timer);
        off();
        resolve();
      });
    });
  }

  /**
   * Tunggu jaringan tenang, font, dan gambar selesai dimuat. Request yang menggantung lebih dari
   * `staleMs` diabaikan: Chrome kadang tidak pernah mengirim event selesai untuk request praload gambar
   * (`/_next/image`) yang dibatalkan, sehingga tanpa batas ini setiap shot menunggu `timeoutMs` penuh.
   * Gambar yang benar-benar tampil tetap ditunggu lewat `img.complete` di bawah.
   */
  async settle({ quietMs = 500, timeoutMs = 30_000, staleMs = 8_000 } = {}) {
    const start = Date.now();
    const pending = () => [...this.inflight.values()].filter((r) => Date.now() - r.start < staleMs);
    while (Date.now() - start < timeoutMs) {
      if (pending().length === 0 && Date.now() - this.lastNetworkActivity >= quietMs) break;
      await sleep(100);
    }
    if (this.debug && Date.now() - start >= timeoutMs) {
      console.log(`[docs:debug] jaringan belum tenang setelah ${timeoutMs / 1000} s: ${pending().map((r) => r.url.slice(0, 120)).join(" | ") || "(aktivitas terus-menerus)"}`);
    }
    await this.evaluate(`(async () => {
      await document.fonts.ready;
      const images = [...document.images].filter((img) => !img.complete && img.loading !== "lazy");
      await Promise.race([
        Promise.all(images.map((img) => new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }))),
        new Promise((r) => setTimeout(r, 10000)),
      ]);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    })()`);
    await sleep(250);
  }

  async evaluate<T = unknown>(expression: string): Promise<T> {
    const result = await this.send<{ result: { value?: T }; exceptionDetails?: { text: string; exception?: { description?: string } } }>(
      "Runtime.evaluate",
      { expression, awaitPromise: true, returnByValue: true },
    );
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value as T;
  }

  /** Cari elemen, gulir ke tengah layar, kembalikan kotaknya (koordinat layar) atau null. */
  async locate(target: Target): Promise<{ x: number; y: number; width: number; height: number } | null> {
    return this.evaluate(`(() => {
      const el = (${FIND_SOURCE})(${JSON.stringify(target)});
      if (!el) return null;
      el.scrollIntoView({ block: "center", inline: "nearest" });
      window.__docsTarget = el;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    })()`);
  }

  async waitFor(target: Target, timeoutMs = 20_000) {
    const start = Date.now();
    for (;;) {
      const box = await this.locate(target);
      if (box) return box;
      if (Date.now() - start > timeoutMs) throw new Error(`Elemen tidak ditemukan: ${JSON.stringify(target)}`);
      await sleep(200);
    }
  }

  async waitForGone(target: Target, timeoutMs = 20_000) {
    const start = Date.now();
    while (await this.locate(target)) {
      if (Date.now() - start > timeoutMs) throw new Error(`Elemen masih ada: ${JSON.stringify(target)}`);
      await sleep(200);
    }
  }

  async waitForText(text: string, timeoutMs = 20_000) {
    const start = Date.now();
    const needle = JSON.stringify(text.toLowerCase());
    while (!(await this.evaluate<boolean>(`document.body.innerText.toLowerCase().includes(${needle})`))) {
      if (Date.now() - start > timeoutMs) throw new Error(`Teks tidak muncul: ${text}`);
      await sleep(200);
    }
  }

  async click(target: Target) {
    const box = await this.waitFor(target);
    await sleep(80);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    await this.settle({ quietMs: 400 });
  }

  async hover(target: Target) {
    const box = await this.waitFor(target);
    await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await sleep(300);
  }

  /** Isi kolom: fokus, pilih semua isi lama, lalu ketik teks baru (memicu event input React). */
  async fill(target: Target, text: string) {
    await this.waitFor(target);
    await this.evaluate(`(() => {
      const el = window.__docsTarget;
      el.focus();
      if (typeof el.select === "function") el.select();
      else document.execCommand("selectAll");
    })()`);
    if (text.length === 0) await this.press("Delete");
    else await this.send("Input.insertText", { text });
    await sleep(120);
  }

  /** Pilih opsi `<select>` biasa (nilai option) dan picu event change seperti pengguna memilih. */
  async selectOption(target: Target, value: string) {
    await this.waitFor(target);
    await this.evaluate(`(() => {
      const el = window.__docsTarget;
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await this.settle({ quietMs: 300 });
  }

  async press(key:"Enter" | "Escape" | "Tab" | "Delete" | "ArrowDown" | "ArrowUp" | "End" | "Home" | "Space") {
    const codes: Record<string, { code: string; keyCode: number; text?: string }> = {
      Enter: { code: "Enter", keyCode: 13, text: "\r" },
      Escape: { code: "Escape", keyCode: 27 },
      Tab: { code: "Tab", keyCode: 9 },
      Delete: { code: "Delete", keyCode: 46 },
      ArrowDown: { code: "ArrowDown", keyCode: 40 },
      ArrowUp: { code: "ArrowUp", keyCode: 38 },
      End: { code: "End", keyCode: 35 },
      Home: { code: "Home", keyCode: 36 },
      Space: { code: "Space", keyCode: 32, text: " " },
    };
    const k = codes[key];
    const name = key === "Space" ? " " : key;
    await this.send("Input.dispatchKeyEvent", { type: "keyDown", key: name, code: k.code, windowsVirtualKeyCode: k.keyCode, text: k.text });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code: k.code, windowsVirtualKeyCode: k.keyCode });
    await this.settle({ quietMs: 300 });
  }

  /** Ketik satu karakter sebagai pintasan keyboard (mis. "n" untuk + Ide). */
  async typeKey(char: string) {
    await this.send("Input.dispatchKeyEvent", { type: "keyDown", key: char, text: char });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", key: char });
    await this.settle({ quietMs: 300 });
  }

  async scrollTo(target: Target | "top" | "bottom") {
    if (target === "top") await this.evaluate("window.scrollTo(0, 0)");
    else if (target === "bottom") await this.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)");
    else await this.waitFor(target);
    await this.settle({ quietMs: 300 });
  }

  /** Gulir sehingga elemen berada di atas layar (dengan jarak), bukan di tengah. */
  async scrollToTop(target: Target, offset = 24) {
    await this.waitFor(target);
    await this.evaluate(`(() => {
      const r = window.__docsTarget.getBoundingClientRect();
      window.scrollBy(0, r.top - ${offset});
    })()`);
    await this.settle({ quietMs: 300 });
  }

  async checkOverflow(label: string) {
    const overflow = await this.evaluate<number>("document.documentElement.scrollWidth - window.innerWidth");
    if (overflow > 1) this.issues.push({ kind: "overflow", message: `${label}: lebar halaman melebihi layar ${overflow}px` });
  }

  /** PNG layar penuh, satu halaman utuh (dibatasi `maxHeight`), atau kotak satu elemen (+ jarak). */
  async capture(options: { fullPage?: boolean; maxHeight?: number; element?: Target; padding?: number } = {}): Promise<Buffer> {
    let clip: { x: number; y: number; width: number; height: number; scale: number } | undefined;
    if (options.element) {
      const box = await this.waitFor(options.element);
      await sleep(150);
      const scroll = await this.evaluate<{ x: number; y: number; w: number; h: number }>(
        "({ x: window.scrollX, y: window.scrollY, w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight })",
      );
      const pad = options.padding ?? 16;
      const x = Math.max(0, box.x + scroll.x - pad);
      const y = Math.max(0, box.y + scroll.y - pad);
      clip = {
        x,
        y,
        width: Math.min(scroll.w - x, box.width + pad * 2),
        height: Math.min(scroll.h - y, box.height + pad * 2),
        scale: 1,
      };
    } else if (options.fullPage) {
      const metrics = await this.send<{ cssContentSize: { width: number; height: number } }>("Page.getLayoutMetrics");
      const viewportWidth = await this.evaluate<number>("window.innerWidth");
      clip = {
        x: 0,
        y: 0,
        width: viewportWidth,
        height: Math.min(metrics.cssContentSize.height, options.maxHeight ?? 4000),
        scale: 1,
      };
    }
    const { data } = await this.send<{ data: string }>("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: Boolean(clip),
      ...(clip ? { clip } : {}),
    });
    return Buffer.from(data, "base64");
  }

  async clearCookies() {
    await this.send("Network.clearBrowserCookies");
  }

  async clearStorage() {
    await this.send("Storage.clearDataForOrigin", { origin: new URL(this.baseUrl).origin, storageTypes: "local_storage,indexeddb,service_workers,cache_storage" });
  }
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
