import "server-only";
import { assertPublicUrl } from "./safe-fetch";

export interface Shot { label: string; bytes: Uint8Array }

/**
 * Real-browser screenshots (desktop, mobile, and a tall full-page capture used for the preview video).
 * Uses @sparticuz/chromium on Vercel, or CHROME_PATH locally. Throws when no browser is available.
 */
export async function captureScreens(url: string, budgetMs = 30_000, extraPages: string[] = []): Promise<{ images: Shot[]; title: string }> {
  const puppeteer = (await import("puppeteer-core")).default;
  let executablePath = process.env.CHROME_PATH;
  let args: string[] = ["--no-sandbox", "--disable-gpu"];
  if (!executablePath) {
    const chromium = (await import("@sparticuz/chromium")).default;
    executablePath = await chromium.executablePath();
    args = chromium.args;
  }
  const started = Date.now();
  const left = () => budgetMs - (Date.now() - started);
  const launching = puppeteer.launch({ executablePath, args, headless: true });
  const browser = await Promise.race([launching, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("the browser took too long to start")), Math.min(18_000, budgetMs - 4000)))])
    .catch((e) => { launching.then((b) => b.close()).catch(() => {}); throw e; });
  // Hard stop: closing the browser makes every pending step below throw, so the caller never hangs past its budget.
  const killer = setTimeout(() => { browser.close().catch(() => {}); }, Math.max(1000, left()));
  const out: Shot[] = [];
  let title = "";
  try {
    const page = await browser.newPage();
    // Every request the page makes is checked, so a page cannot be used to reach private addresses.
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      const u = r.url();
      if (u.startsWith("data:") || u.startsWith("blob:")) return void r.continue();
      assertPublicUrl(u).then(() => r.continue(), () => r.abort());
    });
    const settle = async (u: string, ms: number) => {
      await page.goto(u, { waitUntil: "load", timeout: Math.min(ms, Math.max(2500, left() - 2000)) }).catch(() => {});
      await new Promise((r) => setTimeout(r, 700));
    };
    const jpg = async (clip?: { x: number; y: number; width: number; height: number }) =>
      (await page.screenshot({ type: "jpeg", quality: 72, ...(clip ? { clip, captureBeyondViewport: true } : {}) })) as Uint8Array;
    const pageHeight = () => page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0)).catch(() => 900);
    const lazyLoad = () => page.evaluate(async () => { for (let y = 0; y < 5000; y += 800) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)); } window.scrollTo(0, 0); }).catch(() => {});

    // 1. Desktop home screen, then scrolled sections of the same page (like store screenshots).
    await page.setViewport({ width: 1440, height: 900 });
    await settle(url, 14_000);
    title = await page.title().catch(() => "");
    out.push({ label: "home", bytes: await jpg() });
    await lazyLoad();
    const H = Math.min(await pageHeight(), 5400);
    const sections = Math.min(3, Math.floor(H / 900) - 1);
    for (let k = 1; k <= sections && left() > 12_000; k++) out.push({ label: `section-${k}`, bytes: await jpg({ x: 0, y: k * 900, width: 1440, height: 900 }) });
    if (H > 1200 && left() > 14_000) { // tall capture, only used to render the preview video
      await page.setViewport({ width: 1280, height: H });
      out.push({ label: "fullpage", bytes: (await page.screenshot({ type: "jpeg", quality: 55 })) as Uint8Array });
      await page.setViewport({ width: 1440, height: 900 });
    }
    // 2. Other pages of the site (from the navigation).
    for (const link of extraPages.slice(0, 2)) {
      if (left() < 16_000) break;
      await settle(link, 9_000);
      out.push({ label: `page-${out.length}`, bytes: await jpg() });
    }
    // 3. Mobile screens.
    if (left() > 9_000) {
      await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      await settle(url, 9_000);
      out.push({ label: "mobile-home", bytes: await jpg() });
      const mh = Math.min(await pageHeight(), 4000);
      for (let k = 1; k <= 2 && mh > 844 * (k + 0.6) && left() > 4_000; k++) out.push({ label: `mobile-${k}`, bytes: await jpg({ x: 0, y: k * 844, width: 390, height: 844 }) });
    }
    return { images: out, title };
  } catch (e) {
    // Out of time or the page crashed: keep whatever was captured so far.
    if (out.length) return { images: out, title };
    throw e;
  } finally { clearTimeout(killer); await browser.close().catch(() => {}); }
}
