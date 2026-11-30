// Adds a reel video to the calendar's media folder, always with a thumbnail (cover).
//   node scripts/add-reel.mjs 08 ../Reboxed_promo/reels/renders/paroles.mp4
//   node scripts/add-reel.mjs 08 video.mp4 --cover image.png    use this image as the thumbnail
//   node scripts/add-reel.mjs 08 video.mp4 --at 2.5             no designed cover yet: take the frame at 2.5 s
// Checks: H.264 + AAC, 9:16, 3 s – 15 min. Over 95 MB it is re-encoded (GitHub refuses files over 100 MB,
// and Git LFS files are not served by GitHub Pages). Then: git add, commit, push.
import { readFileSync, existsSync, statSync, copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [id, video] = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && !['--cover', '--at'].includes(all[i - 1]));
const opt = (f) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);
if (!id || !video) { console.log('usage : node scripts/add-reel.mjs <id> <video.mp4> [--cover image] [--at secondes]'); process.exit(1); }

// ffmpeg: $FFMPEG, else the full WinGet build (the WindowsApps one lacks filters), else PATH
function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  const wg = join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Packages');
  if (existsSync(wg)) for (const d of readdirSync(wg).filter((d) => d.startsWith('Gyan.FFmpeg'))) {
    for (const b of readdirSync(join(wg, d))) { const f = join(wg, d, b, 'bin', 'ffmpeg.exe'); if (existsSync(f)) return f; }
  }
  return 'ffmpeg';
}
const FF = findFfmpeg();
const FP = FF.replace(/ffmpeg(\.exe)?$/i, (m, e) => 'ffprobe' + (e ?? ''));
const ff = (args) => execFileSync(FF, ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });

const cal = JSON.parse(readFileSync(join(root, 'calendar.json'), 'utf8'));
const post = cal.posts.find((p) => p.id === id);
if (!post) { console.error(`post ${id} absent de calendar.json`); process.exit(1); }
if (post.type !== 'reel') { console.error(`post ${id} n'est pas un reel (${post.type})`); process.exit(1); }
const src = resolve(video);
if (!existsSync(src)) { console.error(`vidéo introuvable : ${src}`); process.exit(1); }
const dest = join(root, post.media[0]);
const cover = join(root, post.cover);
mkdirSync(dirname(dest), { recursive: true });

// 1. checks
const info = JSON.parse(execFileSync(FP, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height:format=duration', '-of', 'json', src]).toString());
const v = info.streams.find((s) => s.codec_type === 'video'), a = info.streams.find((s) => s.codec_type === 'audio');
const duration = +info.format.duration;
const problems = [];
if (!v) problems.push('pas de piste vidéo');
if (v && Math.abs(v.width / v.height - 9 / 16) > 0.02) problems.push(`format ${v.width}×${v.height}, pas 9:16`);
if (duration < 3 || duration > 900) problems.push(`durée ${duration.toFixed(1)} s (3 s à 15 min)`);
if (problems.length) { console.error('✗ ' + problems.join(' · ')); process.exit(1); }
const mb = statSync(src).size / 1048576;
const reencode = v.codec_name !== 'h264' || (a && a.codec_name !== 'aac') || mb > 95;

// 2. video
if (reencode) {
  // bitrate that fits in ~90 MB, capped at 12 Mb/s
  const kbps = Math.min(12000, Math.floor((90 * 8192) / duration) - 192);
  console.log(`réencodage (${mb.toFixed(1)} Mo, ${v.codec_name}/${a?.codec_name ?? 'sans son'}) → H.264 ${kbps} kb/s + AAC`);
  ff(['-i', src, '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${kbps}k`, '-maxrate', `${kbps * 1.5}k`, '-bufsize', `${kbps * 2}k`,
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', dest]);
} else copyFileSync(src, dest);
console.log(`✓ vidéo : ${post.media[0]} (${(statSync(dest).size / 1048576).toFixed(1)} Mo, ${duration.toFixed(1)} s)`);

// 3. thumbnail, always
const toJpeg = (input, extra = []) => ff([...extra, '-i', input, '-frames:v', '1', '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920', '-q:v', '2', cover]);
if (opt('--cover')) {
  toJpeg(resolve(opt('--cover')));
  console.log(`✓ miniature : ${post.cover} (depuis ${opt('--cover')})`);
} else if (existsSync(cover) && !opt('--at')) {
  console.log(`✓ miniature : ${post.cover} (déjà là)`);
} else {
  const at = Number(opt('--at') ?? 1);
  toJpeg(dest, ['-ss', String(Math.min(at, duration - 0.1))]);
  console.log(`✓ miniature : ${post.cover} (image de la vidéo à ${at} s — remplace-la par une vraie couverture si tu veux)`);
}
console.log(`\nensuite : git add media && git commit -m "Reel ${id}" && git push`);
