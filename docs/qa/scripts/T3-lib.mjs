// Shared helpers for the T3 tester scripts (edges: keyboard, weight, storage, small screens, offline, bad addresses).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE = 'https://ishaan-mac.tail4b1265.ts.net:8462/sanket-app/';
const here = dirname(fileURLToPath(import.meta.url));
export const SHOTS = resolve(here, '../shots-T3');
mkdirSync(SHOTS, { recursive: true });

export const PHONE = { width: 390, height: 844 };
export const LAPTOP = { width: 1440, height: 900 };

export async function launch() {
  return chromium.launch({ channel: 'chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
}

/** A context with error watchers. Errors are collected on ctx.errors as {page, kind, text}. */
export async function open(browser, viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, ignoreHTTPSErrors: true, permissions: ['camera', 'microphone'], hasTouch: viewport.width < 600, isMobile: false, ...opts });
  ctx.errors = [];
  ctx.on('page', (p) => watch(ctx, p));
  return ctx;
}

export function watch(ctx, page) {
  page.on('pageerror', (e) => ctx.errors.push({ kind: 'pageerror', url: page.url(), text: String(e).slice(0, 300) }));
  page.on('console', (m) => { if (m.type() === 'error') ctx.errors.push({ kind: 'console', url: page.url(), text: m.text().slice(0, 300) }); });
  page.on('requestfailed', (r) => ctx.errors.push({ kind: 'requestfailed', url: r.url().slice(0, 200), text: r.failure()?.errorText }));
  page.on('response', (r) => { if (r.status() >= 400) ctx.errors.push({ kind: 'http' + r.status(), url: r.url().slice(0, 200), text: '' }); });
}

export const shot = async (page, name) => { const p = `${SHOTS}/${name}.png`; await page.screenshot({ path: p, fullPage: false }); return p; };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const log = (...a) => console.log(...a);
