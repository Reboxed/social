// Builds the story image of each post: media/<YYYY-MM>/<id>-story.jpg, 1080 x 1920.
// The post's visual (reel cover or first slide) is shown WHOLE, centred inside a safe area
// (90 px from the sides, 260 px from top and bottom: tall phones crop the sides of 9:16 stories,
// and Instagram's own bars cover the top and bottom), on a blurred, darkened copy of itself.
//   node scripts/make-stories.mjs            stories for every post not published yet
//   node scripts/make-stories.mjs --all      every post
//   node scripts/make-stories.mjs --only 09  one post (rebuilt)
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const ALL = args.includes('--all');

// ffmpeg: $FFMPEG, else the full WinGet build on Windows, else PATH (Linux runners)
function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  const wg = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Packages');
  if (existsSync(wg)) for (const d of readdirSync(wg).filter((d) => d.startsWith('Gyan.FFmpeg'))) {
    for (const b of readdirSync(join(wg, d))) { const f = join(wg, d, b, 'bin', 'ffmpeg.exe'); if (existsSync(f)) return f; }
  }
  return 'ffmpeg';
}
const FF = findFfmpeg();

export const storyPath = (p) => `${dirname(p.media[0]).replace(/\\/g, '/')}/${p.id}-story.jpg`;
export const storySource = (p) => (p.type === 'reel' ? p.cover : p.media[0]);

const cal = JSON.parse(readFileSync(join(root, 'calendar.json'), 'utf8'));
const pubFile = join(root, 'published.json');
const published = existsSync(pubFile) ? JSON.parse(readFileSync(pubFile, 'utf8')) : {};
let made = 0, skipped = 0;
for (const p of cal.posts) {
  if (ONLY ? p.id !== ONLY : !ALL && published[p.id]) continue;
  const src = storySource(p);
  const out = storyPath(p);
  if (!src || !/\.jpe?g$/i.test(src) || !existsSync(join(root, src))) { console.log(`· ${p.id} : pas d'image source (${src ?? 'aucune'}), pas de story`); skipped++; continue; }
  if (existsSync(join(root, out)) && !ONLY) continue;
  const filter = [
    '[0]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=40:2,eq=brightness=-0.32:saturation=0.8[bg]',
    '[0]scale=900:1400:force_original_aspect_ratio=decrease[fg]',
    '[bg][fg]overlay=(W-w)/2:(H-h)/2',
  ].join(';');
  execFileSync(FF, ['-v', 'error', '-y', '-i', join(root, src), '-filter_complex', filter, '-frames:v', '1', '-q:v', '2', join(root, out)]);
  console.log(`✓ ${out}`);
  made++;
}
console.log(`${made} story(s) créée(s)${skipped ? `, ${skipped} sans image source` : ''}`);
