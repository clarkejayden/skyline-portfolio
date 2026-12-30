import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const shots = join(root, "screenshots");
mkdirSync(shots, { recursive: true });

const browser = await chromium.launch();

const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await og.goto(`file://${join(root, ".mock/make-og.html")}`, { waitUntil: "networkidle" });
await og.waitForTimeout(400);
await og.screenshot({ path: join(root, "public/og.png") });
await og.close();

const preview = await browser.newPage();
const errors = [];
preview.on("pageerror", (error) => errors.push(String(error)));
preview.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});

async function open(width, height, reducedMotion = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
  });
  page.on("pageerror", (error) => errors.push(`${width}: ${error}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`${width}: ${msg.text()}`);
  });
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  return page;
}

for (const width of [1440, 768, 390]) {
  const page = await open(width, width === 390 ? 844 : 900);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) errors.push(`sideways scroll at ${width}px`);
  await page.screenshot({ path: join(shots, `home-${width}.png`), fullPage: true });
  await page.close();
}

const page = await open(1440, 900);
const scene = page.locator("#scene");
const box = await scene.boundingBox();
if (!box) throw new Error("scene missing");

await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.55);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.55, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(400);
await page.screenshot({ path: join(shots, "turned.png") });
await page.waitForFunction(
  () => {
    const text = document.querySelector("#status")?.textContent ?? "";
    return text.includes("Drag to turn") || /from \d+/.test(text);
  },
  null,
  { timeout: 4000 },
);
await page.waitForTimeout(1800);

const status = page.locator("#status");
const startText = (await status.textContent()) ?? "";
const startShots = Number(startText.match(/from (\d+)/)?.[1] ?? 0);
for (let i = 0; i < 5; i += 1) {
  await page.locator("#shoot").click();
  await page.waitForFunction(
    (n) => document.querySelector("#status")?.textContent?.includes(`from ${n}`),
    startShots + i + 1,
    { timeout: 4000 },
  );
  await page.waitForTimeout(1800);
}
const afterFive = await status.textContent();
const match = afterFive?.match(/(\d+) from (\d+)/);
if (!match || Number(match[2]) !== startShots + 5) errors.push(`score after five shots: ${afterFive}`);
const goals = Number(match?.[1] ?? -1);
if (goals < 0 || goals > 5) errors.push(`goals out of range: ${afterFive}`);

await page.locator("#shoot").click();
await page.locator("#shoot").click();
await page.waitForTimeout(200);
const mid = await status.textContent();
if (mid?.includes(`from ${startShots + 7}`)) errors.push("accepted a shot while the ball was moving");

const clip = page.locator("button.clip").first();
await clip.scrollIntoViewIfNeeded();
await page.waitForTimeout(600);
const video = clip.locator("video");
const playingBefore = await video.evaluate((el) => !el.paused);
await clip.click();
await page.waitForTimeout(200);
const paused = await video.evaluate((el) => el.paused);
await clip.click();
await page.waitForTimeout(200);
const resumed = await video.evaluate((el) => !el.paused);
if (!paused) errors.push("click did not pause the clip");
if (!resumed) errors.push("click did not resume the clip");

await page.close();

const calm = await open(1440, 900, true);
const calmVideo = calm.locator("video").first();
await calmVideo.scrollIntoViewIfNeeded();
await calm.waitForTimeout(700);
const autoplayed = await calmVideo.evaluate((el) => !el.paused);
if (autoplayed) errors.push("clip autoplayed with reduced motion");
await calm.locator("#shoot").click();
await calm.waitForFunction(
  () => document.querySelector("#status")?.textContent?.includes("from 1"),
  null,
  { timeout: 4000 },
);
const calmScore = await calm.locator("#status").textContent();
await calm.screenshot({ path: join(shots, "reduced-motion.png"), fullPage: true });
await calm.close();

await preview.close();
await browser.close();

console.log(
  JSON.stringify(
    {
      afterFive,
      goals,
      playingBefore,
      paused,
      resumed,
      calmScore,
      errors,
    },
    null,
    2,
  ),
);
if (errors.length) process.exit(1);
