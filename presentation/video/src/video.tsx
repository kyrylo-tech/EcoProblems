import { loadFont } from "@remotion/google-fonts/Inter";
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { INTRO_SECONDS, OUTRO_START, VIEWPORT, VOICEOVER, cameraAt, captionAt, clicks, cursorAt, frameAt, rawAt, urlAt } from "./timeline";

const { fontFamily } = loadFont("normal", { weights: ["400", "500", "600", "700", "800"], subsets: ["latin", "cyrillic"] });

const GREEN = "#00a63e";
const INK = "#181d27";
const MUTED = "#535862";

// Browser window on the canvas
const WIN_X = 160;
const WIN_Y = 104;
const WIN_W = 1600;
const BAR_H = 46;
const PAGE_SCALE = WIN_W / VIEWPORT.width; // page CSS px → canvas px
const WIN_H = BAR_H + VIEWPORT.height * PAGE_SCALE;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.33, 1, 0.68, 1);

// ---------- pieces ----------

const LogoMark = ({ size }: { size: number }) => (
    <svg width={size} height={size} viewBox="0 0 64 64">
        <rect width="64" height="64" rx="15" fill={GREEN} />
        <g transform="translate(14 14) scale(1.5)" fill="none" stroke="#fff" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 8 2 22m16-7H9m-2.4 4h6.737c.245 0 .367 0 .482-.028a1 1 0 0 0 .29-.12c.1-.061.187-.148.36-.32L19.5 13.5c.239-.239.358-.358.455-.464a6 6 0 0 0 0-8.072A15.09 15.09 0 0 0 19.5 4.5c-.239-.239-.358-.358-.464-.455a6 6 0 0 0-8.072 0c-.106.097-.225.216-.464.455L5.469 9.531c-.173.173-.26.26-.322.36a1 1 0 0 0-.12.29C5 10.296 5 10.418 5 10.663V17.4c0 .56 0 .84.109 1.054a1 1 0 0 0 .437.437c.214.11.494.11 1.054.11Z" />
        </g>
    </svg>
);

const Background = () => (
    <AbsoluteFill
        style={{
            background:
                "radial-gradient(1100px 700px at 12% -10%, #d9f5e3 0%, rgba(217,245,227,0) 70%)," +
                "radial-gradient(900px 600px at 105% 110%, #dcefe5 0%, rgba(220,239,229,0) 70%)," +
                "#f6f8f5",
        }}
    >
        <AbsoluteFill
            style={{
                backgroundImage: "radial-gradient(rgba(24,29,39,0.07) 1.4px, transparent 1.4px)",
                backgroundSize: "30px 30px",
                maskImage: "radial-gradient(1200px 800px at 50% 50%, black 30%, transparent 100%)",
            }}
        />
    </AbsoluteFill>
);

const Cursor = ({ x, y, pressed }: { x: number; y: number; pressed: number }) => (
    <svg
        width={30}
        height={30}
        viewBox="0 0 24 24"
        style={{
            position: "absolute",
            left: x - 4.5,
            top: y - 2.5,
            transform: `scale(${1 - 0.15 * pressed})`,
            transformOrigin: "4.5px 2.5px",
            filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.28))",
        }}
    >
        <path d="M4.5 2.5v17.2l4.4-4.3 2.9 6.6 3-1.3-2.9-6.5h6.2z" fill="#111" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
);

const Ripple = ({ x, y, age }: { x: number; y: number; age: number }) => {
    const k = Math.min(1, age / 0.5);
    const r = 8 + 30 * ease(k);
    return (
        <div
            style={{
                position: "absolute",
                left: x - r,
                top: y - r,
                width: r * 2,
                height: r * 2,
                borderRadius: "50%",
                background: "rgba(0,166,62,0.18)",
                border: "3px solid rgba(0,166,62,0.75)",
                opacity: 1 - k,
            }}
        />
    );
};

const BrowserWindow = ({ raw, style }: { raw: number; style: CSSProperties }) => {
    const cam = cameraAt(raw);
    const cur = cursorAt(raw);
    const pressed = clicks.reduce((p, c) => {
        const d = raw - c.t;
        return d > -0.06 && d < 0.14 ? 1 : p;
    }, 0);

    return (
        <div
            style={{
                position: "absolute",
                left: WIN_X,
                top: WIN_Y,
                width: WIN_W,
                height: WIN_H,
                borderRadius: 18,
                overflow: "hidden",
                background: "#fff",
                boxShadow: "0 50px 110px rgba(16,24,40,0.20), 0 12px 30px rgba(16,24,40,0.08), 0 0 0 1px rgba(16,24,40,0.08)",
                ...style,
            }}
        >
            {/* address bar */}
            <div
                style={{
                    height: BAR_H,
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    padding: "0 20px",
                    background: "#f3f4f2",
                    borderBottom: "1px solid #e4e6e2",
                }}
            >
                {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
                    <span key={c} style={{ width: 13, height: 13, borderRadius: "50%", background: c }} />
                ))}
                <div
                    style={{
                        margin: "0 auto",
                        width: 560,
                        height: 30,
                        borderRadius: 9,
                        background: "#fff",
                        boxShadow: "0 0 0 1px #e4e6e2",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        fontSize: 16,
                        fontWeight: 500,
                        color: MUTED,
                    }}
                >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth="2.4" strokeLinecap="round">
                        <rect x="5" y="11" width="14" height="10" rx="2" />
                        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                    {urlAt(raw)}
                </div>
                <span style={{ width: 57 }} />
            </div>

            {/* page */}
            <div style={{ position: "relative", width: WIN_W, height: WIN_H - BAR_H, overflow: "hidden" }}>
                <div
                    style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        width: VIEWPORT.width,
                        height: VIEWPORT.height,
                        transformOrigin: "0 0",
                        transform: `scale(${PAGE_SCALE * cam.s}) translate(${-cam.left}px, ${-cam.top}px)`,
                    }}
                >
                    <Img src={staticFile(`recording/${frameAt(raw)}`)} style={{ width: VIEWPORT.width, height: VIEWPORT.height, display: "block" }} />
                    {clicks
                        .filter((c) => raw >= c.t && raw - c.t < 0.5)
                        .map((c) => (
                            <Ripple key={c.t} x={c.x} y={c.y} age={raw - c.t} />
                        ))}
                    <Cursor x={cur.x} y={cur.y} pressed={pressed} />
                </div>
            </div>
        </div>
    );
};

const Caption = ({ sec }: { sec: number }) => {
    const { fps } = useVideoConfig();
    const cap = captionAt(sec);
    if (!cap) return null;
    const age = (sec - cap.start) * fps;
    const appear = spring({ frame: age, fps, config: { damping: 18, stiffness: 140 } });
    const fadeOut = interpolate(sec, [cap.end - 0.25, cap.end], [1, 0], clamp);
    return (
        <div style={{ position: "absolute", top: 34, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    height: 50,
                    padding: "0 24px 0 18px",
                    borderRadius: 999,
                    background: "#fff",
                    boxShadow: "0 8px 24px rgba(16,24,40,0.10), 0 0 0 1px rgba(16,24,40,0.07)",
                    fontSize: 24,
                    fontWeight: 600,
                    color: INK,
                    opacity: appear * fadeOut,
                    transform: `translateY(${(1 - appear) * -14}px)`,
                }}
            >
                <span style={{ width: 12, height: 12, borderRadius: "50%", background: GREEN, boxShadow: "0 0 0 5px rgba(0,166,62,0.15)" }} />
                {cap.text}
            </div>
        </div>
    );
};

const Title = ({ progress, sub, extra }: { progress: number; sub: string; extra?: ReactNode }) => (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
        <div style={{ transform: `scale(${0.6 + 0.4 * progress})`, opacity: progress }}>
            <LogoMark size={132} />
        </div>
        <div
            style={{
                marginTop: 34,
                fontSize: 118,
                fontWeight: 700,
                letterSpacing: "-0.035em",
                color: INK,
                opacity: interpolate(progress, [0.3, 1], [0, 1], clamp),
                transform: `translateY(${(1 - progress) * 30}px)`,
            }}
        >
            Eco Guard
        </div>
        <div
            style={{
                marginTop: 14,
                fontSize: 38,
                fontWeight: 500,
                color: MUTED,
                opacity: interpolate(progress, [0.55, 1], [0, 1], clamp),
            }}
        >
            {sub}
        </div>
        {extra}
    </AbsoluteFill>
);

// ---------- composition ----------

export const EcoGuardVideo = () => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();
    const sec = frame / fps;
    const raw = rawAt(sec);

    // intro: title in, then out while the window rises
    const introIn = spring({ frame: frame - 3, fps, config: { damping: 16, stiffness: 120 } });
    // the title leaves first, then the (already opaque) window slides up over the empty background
    const introOut = interpolate(sec, [INTRO_SECONDS - 0.85, INTRO_SECONDS - 0.4], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
    const winIn = interpolate(sec, [INTRO_SECONDS - 0.45, INTRO_SECONDS + 0.4], [0, 1], { ...clamp, easing: ease });

    // outro: window out, final card in
    const winOut = interpolate(sec, [OUTRO_START, OUTRO_START + 0.55], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
    const outroIn = spring({ frame: frame - Math.round((OUTRO_START + 0.35) * fps), fps, config: { damping: 16, stiffness: 120 } });

    return (
        <AbsoluteFill style={{ fontFamily, color: INK }}>
            <Audio src={staticFile(VOICEOVER)} />
            <Background />

            {introOut < 1 && (
                <div style={{ position: "absolute", inset: 0, opacity: 1 - introOut, transform: `translateY(${-90 * introOut}px)` }}>
                    <Title progress={introIn} sub="Карта пунктів прийому та екопроблем України" />
                </div>
            )}

            {winIn > 0 && winOut < 1 && (
                <>
                    <Caption sec={sec} />
                    <BrowserWindow
                        raw={raw}
                        style={{
                            opacity: Math.min(1, winIn * 3) * (1 - winOut),
                            transform: `translateY(${(1 - winIn) * 160 + winOut * 50}px) scale(${0.94 + 0.06 * winIn - 0.06 * winOut})`,
                        }}
                    />
                </>
            )}

            {sec >= OUTRO_START && (
                <div style={{ position: "absolute", inset: 0, opacity: 1 }}>
                    <Title
                        progress={outroIn}
                        sub="Знайти. Здати. Повідомити."
                        extra={
                            <div
                                style={{
                                    marginTop: 46,
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 14,
                                    height: 66,
                                    padding: "0 30px",
                                    borderRadius: 999,
                                    background: GREEN,
                                    color: "#fff",
                                    fontSize: 30,
                                    fontWeight: 600,
                                    boxShadow: "0 14px 34px rgba(0,166,62,0.30)",
                                    opacity: interpolate(outroIn, [0.6, 1], [0, 1], clamp),
                                    transform: `translateY(${(1 - outroIn) * 24}px)`,
                                }}
                            >
                                eco-guard.up.railway.app
                            </div>
                        }
                    />
                    <div
                        style={{
                            position: "absolute",
                            bottom: 56,
                            left: 0,
                            right: 0,
                            textAlign: "center",
                            fontSize: 22,
                            fontWeight: 500,
                            color: MUTED,
                            opacity: interpolate(outroIn, [0.7, 1], [0, 1], clamp),
                        }}
                    >
                        Створено в рамках проєкту у ЛНУ ім. Івана Франка
                    </div>
                </div>
            )}
        </AbsoluteFill>
    );
};
