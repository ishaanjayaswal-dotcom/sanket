// Shared helpers for tester T2 scripts. Nothing here touches app code. Run from the repo root with node.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

export const BASE = "https://ishaan-mac.tail4b1265.ts.net:8462/sanket-app/";
export const ROOT = "/Users/ishaanjayaswal/ishaan-os/Projects/sanket";
export const SHOTS = path.join(ROOT, "docs/qa/shots-T2");
fs.mkdirSync(SHOTS, { recursive: true });
export const VIEWS = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  laptop: { viewport: { width: 1440, height: 900 } },
};

export const FAKE_ARGS = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"];
export const launch = (args = FAKE_ARGS) => chromium.launch({ channel: "chrome", args });

// Init script: remembers every MediaStream getUserMedia hands out so the page can count live tracks.
// mode: "ok" | "notAllowed" | "notFound" | "notReadable"
export const initScript = (mode) => `(() => {
  const md = navigator.mediaDevices;
  window.__streams = []; window.__gumCalls = 0; window.__gumMode = ${JSON.stringify(mode)};
  window.__live = () => window.__streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length;
  window.__tracks = () => window.__streams.flatMap((s) => s.getTracks()).map((t) => t.kind + ':' + t.readyState);
  if (!md) return;
  const orig = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => {
    window.__gumCalls++;
    const mode = window.__gumMode;
    if (mode === 'notAllowed') throw new DOMException('Permission denied', 'NotAllowedError');
    if (mode === 'notFound') throw new DOMException('Requested device not found', 'NotFoundError');
    if (mode === 'notReadable') throw new DOMException('Could not start video source', 'NotReadableError');
    const s = await orig(c); window.__streams.push(s); return s;
  };
})();`;

/** Open a fresh context+page with logging. opts: {view, mode, perms, fakeTemplates, speech} */
export async function open(browser, opts = {}) {
  const view = VIEWS[opts.view || "phone"];
  const ctx = await browser.newContext({ ...view, permissions: opts.perms ?? ["camera", "microphone"], acceptDownloads: true });
  await ctx.addInitScript(initScript(opts.mode || "ok"));
  if (opts.speech) await ctx.addInitScript(opts.speech);
  const page = await ctx.newPage();
  const log = { errors: [], console: [], failed: [], requests: [], ws: [] };
  page.on("pageerror", (e) => log.errors.push(String(e)));
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) log.console.push(`${m.type()}: ${m.text()}`); });
  page.on("requestfailed", (r) => log.failed.push(`${r.method()} ${r.url()} ${r.failure()?.errorText}`));
  page.on("websocket", (w) => log.ws.push(w.url()));
  page.on("request", (r) => log.requests.push({ m: r.method(), url: r.url(), type: r.resourceType(), body: r.postData() ? r.postData().length : 0, route: page.url().split("#")[1] || "" }));
  if (opts.fakeTemplates) {
    for (const f of ["templates", "thresholds"]) {
      await ctx.route(`**/js/data/${f}.json`, (route) =>
        route.fulfill({ status: 200, contentType: "application/json", body: fs.readFileSync(path.join(ROOT, `js/data/${f}.json`)) }));
    }
  }
  return { ctx, page, log };
}

export const go = async (page, hash, wait = 700) => { await page.goto(BASE + hash); await page.waitForTimeout(wait); };
export const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + ".png") });
export const live = (page) => page.evaluate(() => (window.__live ? window.__live() : -1));
export const text = (page, sel = "body") => page.locator(sel).first().innerText().catch(() => "");

/** Group a request list into a printable table: method, kind (same-origin path or external host), count, max body. */
export function summarise(requests) {
  const rows = new Map();
  for (const r of requests) {
    const u = new URL(r.url);
    const own = u.origin === new URL(BASE).origin;
    const key = `${r.m} ${own ? "(app) " + u.pathname.replace(/^\/sanket-app\//, "") : u.host + u.pathname.slice(0, 60)}`;
    const row = rows.get(key) || { key, n: 0, body: 0 };
    row.n++; row.body = Math.max(row.body, r.body);
    rows.set(key, row);
  }
  return [...rows.values()];
}

export const results = [];
export function check(id, ok, detail) {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id}${detail ? " :: " + detail : ""}`);
}
