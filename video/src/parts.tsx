import type React from "react";
import { Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BEAT_S, C, display, gradient, mono } from "./theme";

/** A real app screenshot, cropped to [x0, y0, x1, y1] (image pixels) and scaled to `width`.
 * It slams in on the scene's first frame, then slowly zooms (Ken Burns). */
export const Shot: React.FC<{
  readonly src: string;
  readonly imgW: number;
  readonly crop: readonly [number, number, number, number];
  readonly width: number;
  readonly tilt?: boolean;
}> = ({ src, imgW, crop, width, tilt }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const [x0, y0, x1, y1] = crop;
  const s = width / (x1 - x0);
  const height = Math.round((y1 - y0) * s);
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const scale = interpolate(enter, [0, 1], [1.18, 1]) * interpolate(frame, [0, durationInFrames], [1, 1.05]);
  return (
    <div
      style={{
        width,
        height,
        position: "relative",
        overflow: "hidden",
        borderRadius: 26,
        border: "2px solid rgba(255,255,255,.14)",
        boxShadow: `0 0 0 2px rgba(61,220,132,.25), 0 40px 140px -40px ${C.green}`,
        opacity: interpolate(frame, [0, 5], [0, 1], { extrapolateRight: "clamp" }),
        transform: `${tilt ? "perspective(2200px) rotateX(14deg) " : ""}scale(${scale})`,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{ position: "absolute", width: imgW * s, left: -x0 * s, top: -y0 * s, maxWidth: "none" }}
      />
    </div>
  );
};

/** Two-line headline: white line, then a gradient line, words popping in one after another. */
export const Headline: React.FC<{
  readonly line1: string;
  readonly line2: string;
  readonly size: number;
  readonly delay?: number; // frames before the first word
  readonly step?: number; // frames between words
}> = ({ line1, line2, size, delay = 0, step = 3 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = [...line1.split(" ").map((w) => ({ w, g: false })), ...line2.split(" ").map((w) => ({ w, g: true }))];
  const n1 = line1.split(" ").length;
  const word = (x: { w: string; g: boolean }, i: number) => {
    const p = spring({ frame: frame - delay - i * step, fps, config: { damping: 16, stiffness: 220 } });
    return (
      <span
        key={i}
        style={{
          display: "inline-block",
          marginRight: "0.24em",
          opacity: p,
          transform: `translateY(${interpolate(p, [0, 1], [40, 0])}px)`,
          ...(x.g
            ? { backgroundImage: gradient, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", paddingBottom: "0.08em" }
            : {}),
        }}
      >
        {x.w}
      </span>
    );
  };
  return (
    <div style={{ fontFamily: display, fontWeight: 700, fontSize: size, lineHeight: 1.02, letterSpacing: "-0.045em", color: C.text }}>
      <div>{words.slice(0, n1).map(word)}</div>
      <div>{words.slice(n1).map((x, i) => word(x, i + n1))}</div>
    </div>
  );
};

/** Small label that pulses on every beat. */
export const Kicker: React.FC<{ readonly children: React.ReactNode; readonly color?: string; readonly bpm?: number }> = ({ children, color = C.green, bpm }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = (bpm ? 60 / bpm : BEAT_S) * fps;
  const pulse = 1 + 0.06 * Math.exp(-((frame % beat) / fps) * 9);
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 14,
        padding: "14px 26px",
        borderRadius: 999,
        border: `2px solid ${color}88`,
        background: `${color}1a`,
        color,
        fontFamily: mono,
        fontWeight: 700,
        fontSize: 34,
        letterSpacing: "0.14em",
        transform: `scale(${pulse})`,
        transformOrigin: "left center",
      }}
    >
      <span style={{ width: 14, height: 14, borderRadius: 7, background: color, boxShadow: `0 0 16px ${color}` }} />
      {children}
    </div>
  );
};

/** Dark background with the site's grid and coloured glows, drifting slowly. */
export const Backdrop: React.FC<{ readonly hue?: string }> = ({ hue = C.blue }) => {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 600], [0, 120], { easing: Easing.inOut(Easing.sin) });
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: C.bg }} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.45,
          backgroundImage: "linear-gradient(rgba(255,255,255,.07) 2px,transparent 2px),linear-gradient(90deg,rgba(255,255,255,.07) 2px,transparent 2px)",
          backgroundSize: "90px 90px",
          backgroundPosition: `0 ${drift}px`,
          maskImage: "radial-gradient(ellipse 90% 60% at 50% 30%, #000 20%, transparent 75%)",
        }}
      />
      <div style={{ position: "absolute", width: 1000, height: 1000, left: -380, top: -420, borderRadius: "50%", background: hue, opacity: 0.32, filter: "blur(160px)" }} />
      <div style={{ position: "absolute", width: 900, height: 900, left: 520, top: 1350, borderRadius: "50%", background: C.pink, opacity: 0.18, filter: "blur(160px)" }} />
    </>
  );
};
