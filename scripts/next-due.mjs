// Prints the number of seconds until the next post that is not published yet (0 if one is due now),
// or -1 when nothing is left. Posts more than 36 h late are ignored (publish.mjs refuses them anyway).
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const cal = JSON.parse(readFileSync(new URL('calendar.json', root), 'utf8'));
const pubFile = new URL('published.json', root);
const published = existsSync(pubFile) ? JSON.parse(readFileSync(pubFile, 'utf8')) : {};
const now = Date.now();
const waits = cal.posts
  .filter((p) => !published[p.id])
  .map((p) => new Date(p.at).getTime() - now)
  .filter((ms) => ms > -36 * 3600e3)
  .map((ms) => Math.max(0, Math.ceil(ms / 1000)));
console.log(waits.length ? Math.min(...waits) : -1);
