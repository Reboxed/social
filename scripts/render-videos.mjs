// Renders the videos of video/specs/*.json that are due within the next days and not rendered yet:
// media/<YYYY-MM>/<id>-video.mp4 + <id>-couverture.jpg (the offer screen). Run from the repo root.
//   node scripts/render-videos.mjs                 videos due within 5 days
//   node scripts/render-videos.mjs --ahead 10      within 10 days
//   node scripts/render-videos.mjs --only 15 --force   re-render one
// Env RENDERED_FILE: one JSON line per rendered video (used by the GitHub Action to post a preview).
import { readFileSync, readdirSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const video = join(root, 'video');
const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
const AHEAD = Number(opt('--ahead') ?? 5), ONLY = opt('--only'), FORCE = args.includes('--force');

const npx = (a) => execFileSync('npx', a, { cwd: video, stdio: 'inherit', shell: process.platform === 'win32' });
const specs = readdirSync(join(video, 'specs')).filter((f) => f.endsWith('.json')).map((f) => ({ file: join(video, 'specs', f), ...JSON.parse(readFileSync(join(video, 'specs', f), 'utf8')) }));
const now = Date.now();
let n = 0;
for (const s of specs.sort((a, b) => a.date.localeCompare(b.date))) {
  if (ONLY && s.id !== ONLY) continue;
  const at = new Date(`${s.date}T${s.time ?? '12:30'}:00${s.date.slice(5, 7) >= '04' && s.date.slice(5, 7) <= '10' ? '+02:00' : '+01:00'}`).getTime();
  const days = (at - now) / 86400e3;
  const dir = join(root, 'media', s.date.slice(0, 7));
  const mp4 = join(dir, `${s.id}-video.mp4`), cover = join(dir, `${s.id}-couverture.jpg`);
  if (!ONLY && (days > AHEAD || days < -1)) continue;
  if (existsSync(mp4) && existsSync(cover) && !FORCE) continue;
  mkdirSync(dir, { recursive: true });
  console.log(`→ vidéo ${s.id} (${s.title}) : rendu`);
  npx(['remotion', 'render', 'src/index.ts', 'Promo', mp4, `--props=${s.file}`, '--codec=h264', '--log=error']);
  // Cover: the offer screen, once every line is in (1 s before the end).
  const frames = Math.round((13 * 4 * 60 * 30) / s.bpm);
  npx(['remotion', 'still', 'src/index.ts', 'Promo', cover, `--props=${s.file}`, `--frame=${frames - 30}`, '--image-format=jpeg', '--jpeg-quality=90', '--log=error']);
  if (process.env.RENDERED_FILE) appendFileSync(process.env.RENDERED_FILE, JSON.stringify({ id: s.id, title: s.title, date: s.date, time: s.time, mp4: `media/${s.date.slice(0, 7)}/${s.id}-video.mp4` }) + '\n');
  n++;
}
console.log(n ? `${n} vidéo(s) rendue(s)` : 'Aucune vidéo à rendre.');
