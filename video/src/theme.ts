import { loadFont as loadSpace } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

// Fonts of the Reboxed website.
export const display = loadSpace("normal", { weights: ["700"], subsets: ["latin"] }).fontFamily;
export const body = loadInter("normal", { weights: ["500", "600"], subsets: ["latin"] }).fontFamily;
export const mono = loadMono("normal", { weights: ["700"], subsets: ["latin"] }).fontFamily;

// Colours of the Reboxed website.
export const C = {
  bg: "#08080b",
  text: "#eef0f5",
  muted: "#9aa1b2",
  blue: "#3d8dff",
  green: "#3ddc84",
  pink: "#ff4fa3",
  orange: "#ffa91f",
};
export const gradient = `linear-gradient(100deg, ${C.green} 0%, ${C.blue} 45%, ${C.pink} 80%, ${C.orange} 100%)`;

// Music: "Dance the Night Away II" by Beat Mekanik (CC BY 4.0), 128 BPM.
// public/musique.mp3 starts on a downbeat (bar 88 of the track); the drop is at bar 2 of the video.
export const BPM = 128;
export const BEAT_S = 60 / BPM;
export const BAR_S = 4 * BEAT_S;
/** Frame of the start of bar n (n may be fractional). */
export const barFrame = (n: number, fps: number) => Math.round(n * BAR_S * fps);
export const TOTAL_BARS = 13;
