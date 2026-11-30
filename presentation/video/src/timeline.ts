/**
 * Turns the raw recording (public/recording/timeline.json, written by record.mjs) into the edit:
 * which part of the recording plays when, at what speed, where the camera zooms and where the cursor is.
 * All "raw" times are seconds since the recording started.
 */
import recording from "../public/recording/timeline.json";

export const FPS = 30;
/** Voiceover (public/audio/voiceover.mp3) is 33.8 s; the edit below is timed to its phrases. */
export const VOICEOVER = "audio/voiceover.mp3";
export const TOTAL_SECONDS = 34.5;
export const DURATION_FRAMES = Math.round(TOTAL_SECONDS * FPS);
export const INTRO_SECONDS = 4.0;

type Point = { x: number; y: number };
type RawEvent =
    | { type: "mark"; name: string; t: number }
    | { type: "url"; url: string; t: number }
    | { type: "click"; t: number; x: number; y: number }
    | { type: "move"; t0: number; t1: number; from: Point; to: Point }
    | { type: "typing"; t0: number; text: string }
    | { type: "typing-end"; t: number };

const start = recording.start;
const events = (recording.events as RawEvent[]).map((e) =>
    "t" in e ? { ...e, t: e.t - start } : { ...e, t0: e.t0 - start, ...("t1" in e ? { t1: e.t1 - start } : {}) },
) as RawEvent[];

export const VIEWPORT = recording.viewport;
export const frames = recording.frames.map((f) => ({ file: f.file, t: f.t - start }));

const marks = Object.fromEntries(events.filter((e) => e.type === "mark").map((e) => [e.name, e.t])) as Record<string, number>;
export const clicks = events.filter((e): e is Extract<RawEvent, { type: "click" }> => e.type === "click");
const moves = events.filter((e): e is Extract<RawEvent, { type: "move" }> => e.type === "move");
const urls = events.filter((e): e is Extract<RawEvent, { type: "url" }> => e.type === "url");

const M = (name: string) => marks[name];
const C = (index: number) => clicks[index];

// ---------- edit: recording segments, when each one must end (output seconds) and the caption ----------
// `until` values follow the voiceover phrases, e.g. "Обираємо точку…" starts at 12.2 s → the list click lands there.
const lastClick = clicks[clicks.length - 1];
const CAP = {
    search: "Знайдіть пункт у своєму місті",
    map: "Пункти прийому та екопроблеми на одній карті",
    point: "Адреса, графік і маршрут",
    add: "Хочете додати точку? Зареєструйтеся",
    register: "Реєстрація — кілька секунд",
    form: "Позначте звалище або пункт прийому",
};
const SEGMENTS = [
    { from: C(0).t - 1.2, to: M("map"), until: 8.2, caption: CAP.search }, // "Вводимо місто — і одразу бачимо…"
    { from: M("map"), to: C(2).t - 0.6, until: 11.6, caption: CAP.map }, // "На карті — пункти прийому й екологічні проблеми"
    { from: C(2).t - 0.6, to: M("point"), until: 14.75, caption: CAP.map }, // "Обираємо точку, щоб переглянути деталі"
    { from: M("point"), to: M("add"), until: 17.9, caption: CAP.point }, // "Тут адреса, графік роботи та маршрут"
    { from: M("add"), to: M("register"), until: 21.0, caption: CAP.add }, // "Хочете додати свою точку?"
    { from: M("register"), to: M("form"), until: 25.0, caption: CAP.register }, // "Реєстрація займає лічені секунди: ім'я, пошта, пароль — і готово"
    { from: M("form"), to: lastClick.t + 0.6, until: 27.1, caption: CAP.form }, // "Позначте звалище чи пункт прийому —"
    { from: lastClick.t + 0.6, to: M("end") - 0.1, until: 29.9, caption: CAP.form }, // "…після модерації він з'явиться на карті"
];

let cursorOut = INTRO_SECONDS;
export const segments = SEGMENTS.map((s) => {
    const seg = { ...s, speed: (s.to - s.from) / (s.until - cursorOut), outStart: cursorOut, outEnd: s.until };
    cursorOut = s.until;
    return seg;
});
export const FOOTAGE_END = cursorOut;
export const OUTRO_START = FOOTAGE_END; // "Eco Guard. Знайти. Здати. Повідомити." starts at 30.15 s

/** Caption shown at an output time, with the span of all consecutive segments sharing it (so it animates once). */
export function captionAt(sec: number) {
    const i = segments.findIndex((s) => sec >= s.outStart && sec < s.outEnd);
    if (i < 0) return null;
    let a = i;
    let b = i;
    while (a > 0 && segments[a - 1].caption === segments[i].caption) a--;
    while (b < segments.length - 1 && segments[b + 1].caption === segments[i].caption) b++;
    return { text: segments[i].caption, start: segments[a].outStart, end: segments[b].outEnd };
}

/** Output seconds → raw recording seconds. */
export function rawAt(sec: number): number {
    if (sec <= INTRO_SECONDS) return segments[0].from;
    for (const s of segments) if (sec < s.outEnd) return s.from + (sec - s.outStart) * s.speed;
    return segments[segments.length - 1].to;
}

/** Latest screencast frame at a raw time. */
export function frameAt(raw: number): string {
    let lo = 0;
    let hi = frames.length - 1;
    if (raw <= frames[0].t) return frames[0].file;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (frames[mid].t <= raw) lo = mid;
        else hi = mid - 1;
    }
    return frames[lo].file;
}

export function urlAt(raw: number): string {
    let url = "/";
    for (const u of urls) if (u.t <= raw) url = u.url;
    const path = decodeURIComponent(url);
    return "eco-guard.up.railway.app" + (path === "/" ? "" : path);
}

// ---------- cursor ----------
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

export function cursorAt(raw: number): Point {
    let pos: Point = moves[0]?.from ?? { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };
    for (const m of moves) {
        if (raw < m.t0) break;
        if (raw <= m.t1) {
            const k = easeInOut((raw - m.t0) / Math.max(0.001, m.t1 - m.t0));
            return { x: m.from.x + (m.to.x - m.from.x) * k, y: m.from.y + (m.to.y - m.from.y) * k };
        }
        pos = m.to;
    }
    return pos;
}

// ---------- camera: zoom level and focus point (viewport CSS px) ----------
const W = VIEWPORT.width;
const H = VIEWPORT.height;
const CENTER = { x: W / 2, y: H / 2 };
type Key = { t: number; s: number; x: number; y: number };
const key = (t: number, s: number, focus: Point = CENTER): Key => ({ t, s, x: focus.x, y: focus.y });

const KEYS: Key[] = [
    key(0, 1),
    key(C(0).t - 0.8, 1),
    key(C(0).t + 0.1, 1.4, { x: 330, y: 600 }), // search + city list
    key(C(1).t + 0.15, 1.4, { x: 330, y: 600 }),
    key(M("map") + 0.6, 1),
    key(C(2).t - 0.5, 1),
    key(C(2).t + 0.5, 1.2, { x: 640, y: 400 }), // list + popup
    key(C(3).t + 0.15, 1.2, { x: 640, y: 400 }),
    key(M("point") + 0.5, 1),
    key(M("register") + 0.1, 1),
    key(M("register") + 0.8, 1.4, { x: 720, y: 560 }), // registration form
    key(M("form") - 0.05, 1.4, { x: 720, y: 560 }),
    key(M("form") + 0.6, 1),
    key(lastClick.t - 0.7, 1),
    key(lastClick.t + 0.2, 1.25, { x: 720, y: 420 }), // point type cards
    key(M("end") + 1, 1.25, { x: 720, y: 420 }),
].sort((a, b) => a.t - b.t);

const smooth = (k: number) => k * k * (3 - 2 * k);

/** Visible region of the page: scale and the top-left corner, clamped so the page always fills the window. */
export function cameraAt(raw: number) {
    let a = KEYS[0];
    let b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) {
        if (raw >= KEYS[i].t && raw <= KEYS[i + 1].t) {
            a = KEYS[i];
            b = KEYS[i + 1];
            break;
        }
    }
    const k = raw <= a.t ? 0 : raw >= b.t ? 1 : smooth((raw - a.t) / Math.max(0.001, b.t - a.t));
    const s = a.s + (b.s - a.s) * k;
    const fx = a.x + (b.x - a.x) * k;
    const fy = a.y + (b.y - a.y) * k;
    const vw = W / s;
    const vh = H / s;
    const left = Math.min(Math.max(fx - vw / 2, 0), W - vw);
    const top = Math.min(Math.max(fy - vh / 2, 0), H - vh);
    return { s, left, top };
}
