import type React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, Img, interpolate, Sequence, spring, staticFile, Track, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Headline, Kicker, Shot } from "./parts";
import { body, C, display, gradient, mono } from "./theme";

// Data-driven promo reel. Each video is a JSON spec in video/specs/ (see README there).
// 13 bars: hook (2, on the build-up) · 4 features (2 each, the first starts on the drop) · offer (3).
export const BARS = 13;

/** Real app screenshots (French UI, demo library), cropped to the part worth showing. */
export const SHOTS = {
  decks: { src: "shots/01-performance.png", imgW: 1584, crop: [0, 0, 1584, 575], width: 920 },
  deck: { src: "shots/01-performance.png", imgW: 1584, crop: [0, 238, 800, 575], width: 920 },
  fourDecks: { src: "shots/04-four-decks.png", imgW: 1584, crop: [0, 0, 1584, 690], width: 920 },
  stems: { src: "shots/02-stems.png", imgW: 1584, crop: [0, 70, 890, 575], width: 920 },
  stemsQuality: { src: "shots/19-stems-settings.png", imgW: 1584, crop: [520, 350, 1300, 620], width: 920 },
  autotag: { src: "shots/10-autotag-recipe.png", imgW: 1584, crop: [412, 282, 1172, 640], width: 920 },
  playlists: { src: "shots/06-library.png", imgW: 1584, crop: [0, 36, 760, 300], width: 920 },
  lyrics: { src: "shots/22-lyrics.png", imgW: 1440, crop: [0, 160, 1440, 1200], width: 860 },
  pads: { src: "shots/24-pads.png", imgW: 1584, crop: [0, 578, 900, 921], width: 920 },
  padEditor: { src: "shots/24-pads.png", imgW: 1584, crop: [340, 585, 1100, 850], width: 920 },
  sampler: { src: "shots/05-sampler.png", imgW: 1584, crop: [0, 240, 1584, 680], width: 920 },
  themeMidnight: { src: "shots/14-theme-midnight.png", imgW: 1584, crop: [0, 70, 1584, 575], width: 920 },
  themeNeon: { src: "shots/15-theme-neon.png", imgW: 1584, crop: [0, 70, 1584, 575], width: 920 },
  themeEmber: { src: "shots/16-theme-ember.png", imgW: 1584, crop: [0, 70, 1584, 575], width: 920 },
} as const;
export type ShotKey = keyof typeof SHOTS;

const COLORS = { green: C.green, blue: C.blue, pink: C.pink, orange: C.orange } as const;
type ColorKey = keyof typeof COLORS;

export type PromoProps = {
  readonly bpm: number;
  readonly music: string; // file in public/music/, starting 2 bars before a drop
  readonly hook: { readonly line1: string; readonly line2: string; readonly small?: readonly string[] };
  readonly scenes: readonly { readonly kicker: string; readonly color: ColorKey; readonly line1: string; readonly line2: string; readonly shot: ShotKey }[];
  readonly outro: { readonly line1: string; readonly line2: string; readonly offer: string; readonly offerSmall: string };
  // Optional voice-over (the user's cloned voice, made by scripts/make-voice.mjs): each line starts on its bar,
  // or just after the previous line if that one runs long. The music is ducked under it.
  readonly voice?: readonly { readonly bar: number; readonly text: string; readonly file?: string; readonly dur?: number }[];
};

const SAFE: React.CSSProperties = { position: "absolute", left: 80, right: 80, top: 220, bottom: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 44 };
const gradText: React.CSSProperties = { backgroundImage: gradient, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" };

const useBeat = (bpm: number) => (60 / bpm) * useVideoConfig().fps;
export const barFrames = (bars: number, bpm: number, fps: number) => Math.round((bars * 4 * 60 * fps) / bpm);

const Hook: React.FC<{ readonly hook: PromoProps["hook"]; readonly bpm: number }> = ({ hook, bpm }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat(bpm);
  const pop = (b: number) => spring({ frame: frame - Math.round(b * beat), fps, config: { damping: 15, stiffness: 200 } });
  const line = (b: number, text: string, style: React.CSSProperties) => (
    <div key={text} style={{ opacity: pop(b), transform: `translateY(${interpolate(pop(b), [0, 1], [50, 0])}px)`, ...style }}>{text}</div>
  );
  const big: React.CSSProperties = { fontFamily: display, fontWeight: 700, fontSize: 104, letterSpacing: "-0.05em", lineHeight: 1.05, color: C.text };
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ ...SAFE, gap: 18 }}>
        {line(0, hook.line1, big)}
        {line(2, hook.line2, { ...big, ...gradText, paddingBottom: 10 })}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 22, marginTop: 40 }}>
          {(hook.small ?? []).map((t, i) => line(4 + i, t, { fontFamily: body, fontWeight: 600, fontSize: 52, color: C.muted }))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Feature: React.FC<{ readonly scene: PromoProps["scenes"][number]; readonly bpm: number }> = ({ scene, bpm }) => {
  const s = SHOTS[scene.shot];
  const color = COLORS[scene.color] ?? C.green;
  return (
    <AbsoluteFill>
      <Backdrop hue={color} />
      <div style={SAFE}>
        <div><Kicker color={color} bpm={bpm}>{scene.kicker}</Kicker></div>
        <Headline line1={scene.line1} line2={scene.line2} size={92} delay={2} />
        <div style={{ display: "flex", justifyContent: "center", marginTop: 30 }}>
          <Shot src={s.src} imgW={s.imgW} crop={s.crop} width={s.width} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Outro: React.FC<{ readonly outro: PromoProps["outro"]; readonly bpm: number }> = ({ outro, bpm }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const beat = useBeat(bpm);
  const pop = (b: number) => spring({ frame: frame - Math.round(b * beat), fps, config: { damping: 14, stiffness: 180 } });
  const fadeOut = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], { extrapolateLeft: "clamp" });
  const item = (b: number, child: React.ReactNode) => (
    <div style={{ opacity: pop(b), transform: `scale(${interpolate(pop(b), [0, 1], [0.85, 1])})` }}>{child}</div>
  );
  return (
    <AbsoluteFill style={{ opacity: fadeOut }}>
      <Backdrop hue={C.green} />
      <div style={{ ...SAFE, alignItems: "center", textAlign: "center", gap: 46 }}>
        {item(0, (
          <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
            <Img src={staticFile("logo.svg")} style={{ width: 150, height: 150, borderRadius: 34 }} />
            <span style={{ fontFamily: display, fontWeight: 700, fontSize: 132, letterSpacing: "-0.05em", color: C.text }}>
              re<span style={{ color: C.blue }}>box</span>ed
            </span>
          </div>
        ))}
        {item(2, (
          <div style={{ fontFamily: display, fontWeight: 700, fontSize: 84, letterSpacing: "-0.04em", color: C.text, lineHeight: 1.05 }}>
            {outro.line1}<br /><span style={gradText}>{outro.line2}</span>
          </div>
        ))}
        {item(4, (
          <div style={{ display: "flex", alignItems: "center", gap: 20, fontFamily: body, fontWeight: 600, fontSize: 50, color: C.text }}>
            <span style={{ padding: "10px 22px", borderRadius: 999, background: C.green, color: "#04130a", fontFamily: mono, fontSize: 38, letterSpacing: "0.08em" }}>GRATUIT</span>
            {outro.offer}
          </div>
        ))}
        {item(5, <div style={{ fontFamily: body, fontWeight: 500, fontSize: 46, color: C.muted }}>{outro.offerSmall}</div>)}
        {item(7, (
          <div style={{ marginTop: 20, padding: "30px 60px", borderRadius: 36, background: C.blue, boxShadow: `0 30px 100px -20px ${C.blue}` }}>
            <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 30, letterSpacing: "0.14em", color: "rgba(255,255,255,.8)" }}>LIEN EN BIO</div>
            <div style={{ fontFamily: display, fontWeight: 700, fontSize: 76, color: "white", letterSpacing: "-0.03em" }}>reboxed.github.io</div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

type Placed = { readonly start: number; readonly len: number; readonly file: string };
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const Music: React.FC<{ readonly file: string; readonly fadeFrom: number; readonly end: number; readonly duck: readonly Placed[] }> = ({ file, fadeFrom, end, duck }) => (
  <Audio
    src={staticFile(`music/${file}`)}
    volume={(f) => {
      const fade = interpolate(f, [fadeFrom, end], [1, 0], clamp);
      // 30 % under each voice line, with short ramps
      const under = Math.min(1, ...duck.map((v) => interpolate(f, [v.start - 8, v.start, v.start + v.len, v.start + v.len + 10], [1, 0.3, 0.3, 1], clamp)));
      return fade * under;
    }}
  />
);

export const Promo: React.FC<PromoProps> = ({ bpm, music, hook, scenes, outro, voice }) => {
  const { fps } = useVideoConfig();
  const at = (bars: number) => barFrames(bars, bpm, fps);
  let prevEnd = 0;
  const placed: Placed[] = (voice ?? []).filter((v) => v.file && v.dur).map((v) => {
    const start = Math.max(at(v.bar) + Math.round(0.1 * fps), prevEnd + Math.round(0.15 * fps));
    const len = Math.ceil((v.dur ?? 0) * fps);
    prevEnd = start + len;
    return { start, len, file: v.file as string };
  });
  return (
    <>
      <Track name="Scènes">
        <Sequence name="Accroche" from={at(0)} durationInFrames={at(2)}>
          <Hook hook={hook} bpm={bpm} />
        </Sequence>
        {scenes.slice(0, 4).map((scene, i) => (
          <Sequence key={i} name={`Scène ${i + 1}`} from={at(2 + 2 * i)} durationInFrames={at(4 + 2 * i) - at(2 + 2 * i)}>
            <Feature scene={scene} bpm={bpm} />
          </Sequence>
        ))}
        <Sequence name="Offre" from={at(10)} durationInFrames={at(BARS) - at(10)}>
          <Outro outro={outro} bpm={bpm} />
        </Sequence>
      </Track>
      <Track name="Musique">
        <Sequence name="Musique" from={0} durationInFrames={at(BARS)}>
          <Music file={music} fadeFrom={at(BARS - 1)} end={at(BARS)} duck={placed} />
        </Sequence>
      </Track>
      {placed.length > 0 && (
        <Track name="Voix">
          {placed.map((v, i) => (
            <Sequence key={i} name={`Voix ${i + 1}`} from={v.start} durationInFrames={v.len + 2}>
              <Audio src={staticFile(v.file)} />
            </Sequence>
          ))}
        </Track>
      )}
    </>
  );
};
