// Shared helpers for tester T1: launch Chrome with a fake camera, collect page/console errors, dump screen text.
import { chromium } from "@playwright/test";
export const BASE = "https://ishaan-mac.tail4b1265.ts.net:8462/sanket-app/";
export const SHOTS = "docs/qa/shots-T1";
export const PHONE = { width: 390, height: 844 };
export const LAPTOP = { width: 1440, height: 900 };

export async function launch() {
  return chromium.launch({ channel: "chrome", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
}

/** New context + page that records page errors, console errors/warnings and bad responses into `log`. */
export async function newPage(browser, viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600, ignoreHTTPSErrors: true, permissions: ["camera"], ...opts });
  const page = await ctx.newPage();
  const log = [];
  page.on("pageerror", (e) => log.push(`PAGEERROR ${e}`));
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) log.push(`CONSOLE.${m.type()} ${m.text()}`); });
  page.on("requestfailed", (r) => log.push(`REQFAILED ${r.url()} ${r.failure()?.errorText}`));
  page.on("response", (r) => { if (r.status() >= 400) log.push(`HTTP${r.status()} ${r.url()}`); });
  return { ctx, page, log };
}

export const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
export const text = (page) => page.evaluate(() => document.body.innerText.replace(/\n+/g, " | "));
export const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("sanket.v1") || "null"));
export const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
export const hashOf = (page) => page.url().split("#")[1];

/** Is the (first) clip on screen really playing: has size, time moves, not paused? */
export async function clipState(page, sel = "video") {
  const read = () => page.evaluate((s) => { const v = document.querySelector(s); return v ? { rs: v.readyState, w: v.videoWidth, h: v.videoHeight, t: +v.currentTime.toFixed(2), paused: v.paused, rate: v.playbackRate, dur: +v.duration.toFixed(2), err: v.error ? v.error.code : null, src: v.currentSrc.split("/").pop() } : null; }, sel);
  const a = await read(); await page.waitForTimeout(900); const b = await read();
  return { ...b, moved: !!(a && b && (b.t !== a.t)) };
}

/** Elements wider than the viewport or text clipped by its box (rough check for cut-off text). */
export function clipped(page) {
  return page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      if (r.right > window.innerWidth + 1 || r.left < -1) out.push(`OFFSCREEN <${el.tagName.toLowerCase()} class="${el.className}"> ${(el.innerText || "").slice(0, 40)}`);
      if (el.children.length === 0 && (el.innerText || "").trim() && (el.scrollWidth > el.clientWidth + 2) && cs.overflow !== "visible") out.push(`CLIPPED <${el.tagName.toLowerCase()} class="${el.className}"> ${(el.innerText || "").slice(0, 40)}`);
    }
    return out.slice(0, 15);
  });
}
