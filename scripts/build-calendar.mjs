// Builds calendar.json from legendes/2026-12.md (captions = the "> " block under each "## NN ·" heading).
// Usage: node scripts/build-calendar.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const md = readFileSync(new URL('../legendes/2026-12.md', import.meta.url), 'utf8');
const TIME = '18:30'; // Europe/Paris
const M = 'media/2026-12/';
const seq = (base, n, dir = M) => Array.from({ length: n }, (_, i) => `${dir}${base}-${i + 1}.jpg`);

// id → date, type, media, [cover], [time, default TIME]. Reels: video to drop in media/2026-12/ before the date (see README).
const plan = {
  '01': ['2026-12-01', 'carousel', seq('01-cest-quoi', 6)],
  '02': ['2026-12-03', 'reel', [`${M}02-stems.mp4`], `${M}02-couverture.jpg`],
  '14': ['2026-12-03', 'reel', [`${M}14-pub.mp4`], `${M}14-couverture.jpg`, '12:30'],
  '03': ['2026-12-05', 'carousel', seq('03-bibliotheque', 5)],
  '04': ['2026-12-08', 'carousel', seq('04-automix', 6)],
  '05': ['2026-12-10', 'carousel', seq('05-rangement', 5)],
  '06': ['2026-12-12', 'carousel', seq('06-pads', 5)],
  '07': ['2026-12-15', 'carousel', seq('07-nouvel-an', 7)],
  '08': ['2026-12-17', 'reel', [`${M}08-paroles.mp4`], `${M}08-couverture.jpg`],
  '09': ['2026-12-19', 'carousel', seq('09-dj-inde', 5)],
  '10': ['2026-12-22', 'carousel', seq('10-prix', 5)],
  '11': ['2026-12-24', 'image', [`${M}11-noel.jpg`]],
  '12': ['2026-12-27', 'carousel', seq('12-retro', 7)],
  '43': ['2026-12-29', 'carousel', seq('43-set-du-31', 7), undefined, '18:00'],
  '44': ['2027-01-05', 'carousel', seq('44-telecharger', 7, 'media/2027-01/'), undefined, '18:00'],
  '45': ['2027-01-09', 'carousel', seq('45-ranger', 7, 'media/2027-01/'), undefined, '18:00'],
  '46': ['2027-01-12', 'carousel', seq('46-stems', 7, 'media/2027-01/'), undefined, '18:00'],
  '47': ['2027-01-16', 'carousel', seq('47-debuter', 7, 'media/2027-01/'), undefined, '18:00'],
  '48': ['2027-01-19', 'carousel', seq('48-transitions', 7, 'media/2027-01/'), undefined, '18:00'],
  '49': ['2027-01-23', 'carousel', seq('49-salle', 7, 'media/2027-01/'), undefined, '18:00'],
  '50': ['2027-01-26', 'carousel', seq('50-rekordbox', 7, 'media/2027-01/'), undefined, '18:00'],
  '51': ['2027-01-30', 'carousel', seq('51-dernier-week-end', 7, 'media/2027-01/'), undefined, '18:00'],
  '52': ['2026-12-30', 'reel', ['media/2026-12/52-planner.mp4'], 'media/2026-12/52-couverture.jpg', '18:00'],
  '53': ['2027-01-02', 'reel', ['media/2027-01/53-paroles.mp4'], 'media/2027-01/53-couverture.jpg', '18:00'],
  '54': ['2027-01-07', 'reel', ['media/2027-01/54-telechargement.mp4'], 'media/2027-01/54-couverture.jpg', '18:00'],
  '55': ['2027-01-10', 'reel', ['media/2027-01/55-bibliotheque.mp4'], 'media/2027-01/55-couverture.jpg', '18:00'],
  '56': ['2027-01-14', 'reel', ['media/2027-01/56-stems-mod.mp4'], 'media/2027-01/56-couverture.jpg', '18:00'],
  '57': ['2027-01-21', 'reel', ['media/2027-01/57-demandes.mp4'], 'media/2027-01/57-couverture.jpg', '18:00'],
  '58': ['2027-01-28', 'reel', ['media/2027-01/58-rekordbox.mp4'], 'media/2027-01/58-couverture.jpg', '18:00'],
  // animated logos (Reboxed_promo/logos), music added for Instagram
  '39': ['2026-12-20', 'reel', [`${M}39-logo-reboxed.mp4`]],
  '40': ['2026-12-26', 'reel', [`${M}40-logo-relighted.mp4`]],
};

// Paris is UTC+1 all December (no DST).
const toUtc = (date, time) => new Date(`${date}T${time}:00+01:00`).toISOString();

const posts = [];
for (const sec of md.split(/^## /m).slice(1)) {
  const m = sec.match(/^(\d\d) · (.+)/);
  if (!m || !plan[m[1]]) continue;
  const [date, type, media, ownCover, time] = plan[m[1]];
  // every reel gets a thumbnail: <id>-couverture.jpg unless the plan names another one
  const cover = ownCover ?? (type === 'reel' ? `${M}${m[1]}-couverture.jpg` : undefined);
  const lines = sec.split('\n').filter((l) => l.startsWith('>')).map((l) => l.replace(/^> ?/, ''));
  const caption = lines.join('\n').trim();
  if (!caption) throw new Error(`post ${m[1]}: no caption`);
  posts.push({ id: m[1], title: m[2].trim(), at: toUtc(date, time ?? TIME), type, media, ...(cover ? { cover } : {}), caption });
}
// Automatic videos: one post per video/specs/*.json (rendered by scripts/render-videos.mjs).
const specDir = new URL('../video/specs/', import.meta.url);
for (const f of readdirSync(specDir).filter((f) => f.endsWith('.json'))) {
  const s = JSON.parse(readFileSync(new URL(f, specDir), 'utf8'));
  if (posts.some((p) => p.id === s.id)) throw new Error(`id ${s.id} used twice (legendes + video/specs)`);
  const dir = `media/${s.date.slice(0, 7)}/`;
  posts.push({ id: s.id, title: s.title, at: toUtc(s.date, s.time ?? TIME), type: 'reel', media: [`${dir}${s.id}-video.mp4`], cover: `${dir}${s.id}-couverture.jpg`, caption: s.caption });
}
posts.sort((a, b) => a.at.localeCompare(b.at));
const missing = Object.keys(plan).filter((id) => !posts.some((p) => p.id === id));
if (missing.length) throw new Error(`no section for: ${missing.join(', ')}`);
writeFileSync(new URL('../calendar.json', import.meta.url), JSON.stringify({ timezone: 'Europe/Paris', posts }, null, 2) + '\n');
console.log(`calendar.json: ${posts.length} posts`);
