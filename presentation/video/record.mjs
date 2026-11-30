// Records a scripted walk through the site (local production build) as screencast frames + an event log.
// Usage: node record.mjs            (site: http://localhost:3100, backend on :8000)
// Output: public/recording/frames/*.jpg + public/recording/timeline.json, used by the Remotion composition.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = process.env.SITE ?? "http://localhost:3100";
const OUT = path.join(HERE, "public", "recording");
const VIEWPORT = { width: 1440, height: 810 };
const DPR = 1.25;

// Test account typed in the video (local database only)
const DEMO = { firstName: "Олена", lastName: "Коваленко", email: "olena@eco-guard.demo", password: "EcoGuard2026" };

// Remove the demo user from a previous run so registration succeeds again
const db = new DatabaseSync(path.resolve(HERE, "../../ecoproblems.db"));
db.prepare("DELETE FROM users WHERE email = ?").run(DEMO.email);
db.close();

await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(path.join(OUT, "frames"), { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DPR, colorScheme: "light", locale: "uk-UA" });
const page = await context.newPage();

// Warm-up pass: compiles nothing (production build) but caches map tiles and data
for (const p of ["/", "/map?q=%D0%9B%D1%8C%D0%B2%D1%96%D0%B2", "/points/5", "/points/new"]) {
    await page.goto(SITE + p, { waitUntil: "networkidle" });
}
await page.goto(SITE + "/", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);

// ---------- recording state ----------
const now = () => Date.now() / 1000;
const frames = [];
const events = [];
const pending = [];
let frameNo = 0;
let cursor = { x: 1060, y: 640 };

const cdp = await context.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `frames/${String(frameNo++).padStart(5, "0")}.jpg`;
    frames.push({ file, t: metadata.timestamp ?? now(), received: now() });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    pending.push(fs.writeFile(path.join(OUT, file), Buffer.from(data, "base64")));
});
page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) events.push({ type: "url", t: now(), url: new URL(frame.url()).pathname + new URL(frame.url()).search });
});

const mark = (name) => events.push({ type: "mark", name, t: now() });
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

async function pointOf(target) {
    const box = await target.boundingBox();
    if (!box) throw new Error("element is not visible");
    return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}

/** Moves the real mouse along an eased path; the same path is redrawn as a smooth cursor in the video. */
async function moveTo(target, duration = 650) {
    const to = await pointOf(target);
    const from = { ...cursor };
    const steps = Math.max(10, Math.round(duration / 30));
    const t0 = now();
    for (let i = 1; i <= steps; i++) {
        const k = easeInOut(i / steps);
        await page.mouse.move(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k);
        await page.waitForTimeout(duration / steps);
    }
    events.push({ type: "move", t0, t1: now(), from, to });
    cursor = to;
}

async function click(target, { duration = 650, pause = 120 } = {}) {
    await moveTo(target, duration);
    await page.waitForTimeout(pause);
    events.push({ type: "click", t: now(), ...cursor });
    await page.mouse.down();
    await page.waitForTimeout(70);
    await page.mouse.up();
}

async function type(text, delay = 70) {
    events.push({ type: "typing", t0: now(), text });
    await page.keyboard.type(text, { delay });
    events.push({ type: "typing-end", t: now() });
}

// ---------- the walk ----------
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, everyNthFrame: 1 });
await page.waitForTimeout(400);
const start = now();
mark("home");
await page.waitForTimeout(900);

// 1. Search: pick Lviv from the quick city list
const search = page.getByPlaceholder("Місто, вулиця або назва пункту");
await click(search, { duration: 800 });
await page.waitForTimeout(700);
await type("Льв", 110);
await page.waitForTimeout(500);
await click(page.getByRole("option", { name: /Львів/ }).first(), { duration: 450 });

// 2. Map: open a point from the list, then its page from the popup
mark("map");
await page.waitForURL(/\/map/);
await page.waitForTimeout(1700);
await click(page.locator("li[data-point-id]").filter({ hasText: "Батарейки, здавайтесь!" }).locator("button").first(), { duration: 700 });
await page.waitForTimeout(1300);
await click(page.locator(".leaflet-popup").getByRole("link", { name: "Детальніше" }), { duration: 700 });

// 3. Point page
mark("point");
await page.waitForURL(/\/points\/5/);
await page.waitForTimeout(1000);
await moveTo(page.getByRole("link", { name: "Маршрут" }).first(), 800);
await page.waitForTimeout(700);

// 4. Add a point → register
mark("add");
await click(page.getByRole("link", { name: "Додати точку" }).first(), { duration: 800 });
await page.waitForURL(/\/points\/new/);
await page.waitForTimeout(900);
await click(page.getByRole("link", { name: "Зареєструватися" }).first(), { duration: 650 });
await page.waitForURL(/\/register/);
await page.waitForTimeout(600);

mark("register");
await click(page.getByLabel("Ім'я"), { duration: 500 });
await type(DEMO.firstName);
await click(page.getByLabel("Прізвище"), { duration: 450 });
await type(DEMO.lastName);
await click(page.getByLabel("Пошта"), { duration: 450 });
await type(DEMO.email, 45);
await click(page.getByLabel("Пароль"), { duration: 450 });
await type(DEMO.password, 45);
await page.waitForTimeout(250);
await click(page.getByRole("button", { name: "Зареєструватися" }), { duration: 550 });

// 5. Logged in: the "add point" form
mark("form");
await page.waitForURL(/\/points\/new/);
await page.waitForTimeout(1200);
await click(page.getByText("Пункт прийому", { exact: true }).first(), { duration: 700 });
await page.waitForTimeout(1300);
mark("end");

await cdp.send("Page.stopScreencast");
await page.waitForTimeout(300);
await Promise.all(pending);
await browser.close();

await fs.writeFile(
    path.join(OUT, "timeline.json"),
    JSON.stringify({ viewport: VIEWPORT, dpr: DPR, start, end: now(), frames, events }, null, 1),
);
console.log(`frames: ${frames.length}, duration: ${(now() - start).toFixed(1)}s`);
