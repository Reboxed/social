// Publishes the due posts of calendar.json to Instagram (Instagram Graph API, content publishing).
//   node scripts/publish.mjs              publish every post whose time has come and that is not in published.json
//   node scripts/publish.mjs --dry-run    show what would be published, check files and captions, send nothing
//   node scripts/publish.mjs --check      check the token and that every upcoming media URL is online (sends nothing)
//   node scripts/publish.mjs --only 03 --force   publish post 03 now, whatever its date
// Env: IG_ACCESS_TOKEN, IG_USER_ID (required to publish / check)
//      IG_API_BASE   (default https://graph.facebook.com/v24.0 = unified login / system user token; https://graph.instagram.com/v24.0 for an older Instagram Login token)
//      MEDIA_BASE_URL (default https://reboxed.github.io/social/)
// Exit code 1 when a due post could not be published (the GitHub Action then fails and GitHub e-mails you).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
const DRY = flag('--dry-run'), CHECK = flag('--check'), FORCE = flag('--force'), ONLY = opt('--only');
const MAX_LATE_H = 36;

const API = (process.env.IG_API_BASE || 'https://graph.facebook.com/v24.0').replace(/\/$/, '');
const BASE = (process.env.MEDIA_BASE_URL || 'https://reboxed.github.io/social/').replace(/\/?$/, '/');
const TOKEN = process.env.IG_ACCESS_TOKEN, USER = process.env.IG_USER_ID;

const cal = JSON.parse(readFileSync(join(root, 'calendar.json'), 'utf8'));
const pubFile = join(root, 'published.json');
const published = existsSync(pubFile) ? JSON.parse(readFileSync(pubFile, 'utf8')) : {};
const save = () => writeFileSync(pubFile, JSON.stringify(published, null, 2) + '\n');
const url = (p) => BASE + p;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function graph(method, path, params = {}) {
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const res = method === 'GET' ? await fetch(`${API}/${path}?${body}`) : await fetch(`${API}/${path}`, { method, body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(`${method} ${path}: ${json.error?.message ?? res.status} ${json.error?.error_user_msg ?? ''}`.trim());
  return json;
}

/** Waits until a media container is ready (images take seconds, reels up to a few minutes). */
async function ready(id, label) {
  for (let i = 0; i < 90; i++) {
    const { status_code: s, status } = await graph('GET', id, { fields: 'status_code,status' });
    if (s === 'FINISHED') return;
    if (s === 'ERROR' || s === 'EXPIRED') throw new Error(`${label}: container ${s} ${status ?? ''}`);
    await sleep(i < 6 ? 3000 : 10000);
  }
  throw new Error(`${label}: container not ready after 15 min`);
}

/** Problems that make a post impossible to publish, found without the network. */
function lint(p) {
  const errs = [];
  for (const f of [...p.media, ...(p.cover ? [p.cover] : [])]) if (!existsSync(join(root, f))) errs.push(`fichier manquant : ${f}`);
  if (p.caption.length > 2200) errs.push(`légende trop longue (${p.caption.length} > 2200)`);
  const tags = p.caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  if (tags.length > 30) errs.push(`${tags.length} hashtags (> 30)`);
  if (p.type === 'carousel' && (p.media.length < 2 || p.media.length > 10)) errs.push(`carrousel de ${p.media.length} images (2 à 10)`);
  if (p.media.some((m) => /\.png$/i.test(m))) errs.push('PNG refusé par l’API : JPEG seulement');
  if (p.type === 'reel' && !p.cover) errs.push('miniature manquante : ajoute "cover" (node scripts/add-reel.mjs en crée une)');
  if (p.cover && !/\.jpe?g$/i.test(p.cover)) errs.push(`miniature en JPEG seulement : ${p.cover}`);
  return errs;
}

async function publish(p) {
  let creation;
  if (p.type === 'image') {
    creation = (await graph('POST', `${USER}/media`, { image_url: url(p.media[0]), caption: p.caption })).id;
  } else if (p.type === 'carousel') {
    const children = [];
    for (const m of p.media) children.push((await graph('POST', `${USER}/media`, { image_url: url(m), is_carousel_item: 'true' })).id);
    for (const c of children) await ready(c, `${p.id} item`);
    creation = (await graph('POST', `${USER}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption: p.caption })).id;
  } else if (p.type === 'reel') {
    creation = (await graph('POST', `${USER}/media`, { media_type: 'REELS', video_url: url(p.media[0]), caption: p.caption, share_to_feed: 'true', ...(p.cover ? { cover_url: url(p.cover) } : {}) })).id;
  } else throw new Error(`type inconnu : ${p.type}`);
  await ready(creation, p.id);
  const { id } = await graph('POST', `${USER}/media_publish`, { creation_id: creation });
  const { permalink } = await graph('GET', id, { fields: 'permalink' }).catch(() => ({}));
  return { mediaId: id, permalink: permalink ?? null };
}

/** After a post: the same visual as a story, so followers see it at the top of their feed.
 * Reels use their 9:16 cover; carousels and images their first picture. Off by default (the API can only post a picture, not a tappable share of the post): STORIES=1 turns it on. */
async function story(p) {
  // Only the dedicated 1080 x 1920 story image (scripts/make-stories.mjs): the post's own visual (4:5 slide,
  // or a cover with text up to the edges) gets its sides cut on phones. No story image → no story.
  const image = `${p.media[0].slice(0, p.media[0].lastIndexOf('/'))}/${p.id}-story.jpg`;
  if (!existsSync(join(root, image))) { log(`· pas d'image story (${image}) : pas de story pour ${p.id}`); return null; }
  const creation = (await graph('POST', `${USER}/media`, { media_type: 'STORIES', image_url: url(image) })).id;
  await ready(creation, `${p.id} story`);
  return (await graph('POST', `${USER}/media_publish`, { creation_id: creation })).id;
}

const now = Date.now();
const posts = cal.posts.filter((p) => !ONLY || p.id === ONLY);
if (ONLY && !posts.length) { console.error(`post ${ONLY} absent du calendrier`); process.exit(2); }
let failed = 0;
const done = []; // posts published by this run (for the notification)

if (CHECK) {
  if (!TOKEN || !USER) { console.error('IG_ACCESS_TOKEN et IG_USER_ID requis'); process.exit(2); }
  // Works with both setups: Instagram Login (graph.instagram.com) and unified / Facebook login (graph.facebook.com).
  log(`API : ${API}`);
  const acct = await graph('GET', USER, { fields: 'id,username' }).catch((e) => ({ error: e.message }));
  log(acct.error ? `compte : ERREUR ${acct.error}` : `compte OK : @${acct.username} (id ${acct.id})`);
  const lim = await graph('GET', `${USER}/content_publishing_limit`, { fields: 'quota_usage,config' }).catch((e) => ({ error: e.message }));
  log(lim.error ? `droit de publier : ERREUR ${lim.error}` : `droit de publier OK (quota utilisé : ${lim.data?.[0]?.quota_usage ?? 0}/${lim.data?.[0]?.config?.quota_total ?? '?'} sur 24 h)`);
  if (acct.error || lim.error) failed++;
}

for (const p of posts) {
  const due = new Date(p.at).getTime();
  const tag = `${p.id} ${p.at.slice(0, 16)}Z ${p.type.padEnd(8)} ${p.title}`;
  if (published[p.id]) { if (DRY || CHECK) log(`✓ déjà publié  ${tag}`); continue; }
  const errs = lint(p);
  if (CHECK) {
    for (const f of [...p.media, ...(p.cover ? [p.cover] : [])]) {
      const r = await fetch(url(f), { method: 'HEAD' }).catch(() => null);
      if (!r?.ok) errs.push(`hors ligne (${r?.status ?? 'réseau'}) : ${url(f)}`);
    }
    log(`${errs.length ? '✗' : '·'} ${tag}${errs.length ? '\n    ' + errs.join('\n    ') : ''}`);
    continue;
  }
  const isDue = FORCE || due <= now;
  if (!isDue) { if (DRY) log(`… à venir      ${tag}${errs.length ? '\n    ⚠ ' + errs.join('\n    ⚠ ') : ''}`); continue; }
  if (!FORCE && now - due > MAX_LATE_H * 3600e3) { log(`✗ trop en retard (> ${MAX_LATE_H} h), pas publié : ${tag} — publie-le à la main ou avec --only ${p.id} --force`); failed++; continue; }
  if (errs.length) { log(`✗ ${tag}\n    ${errs.join('\n    ')}`); failed++; continue; }
  if (DRY) { log(`→ serait publié ${tag}\n${p.caption.split('\n').map((l) => '    | ' + l).join('\n')}`); continue; }
  if (!TOKEN || !USER) { console.error('IG_ACCESS_TOKEN et IG_USER_ID requis'); process.exit(2); }
  try {
    log(`→ publication  ${tag}`);
    published[p.id] = { ...(await publish(p)), at: new Date().toISOString() };
    save();
    log(`✓ publié       ${published[p.id].permalink ?? published[p.id].mediaId}`);
    if (process.env.STORIES === '1') {
      try { published[p.id].story = await story(p); save(); if (published[p.id].story) log(`✓ story         ${published[p.id].story}`); }
      catch (e) { log(`⚠ story non publiée (le post, lui, est en ligne) : ${e.message}`); }
    }
    done.push({ id: p.id, title: p.title, type: p.type, permalink: published[p.id].permalink, story: !!published[p.id].story });
  } catch (e) { log(`✗ ÉCHEC ${tag}\n    ${e.message}`); failed++; }
}
// NOTIFY_FILE (set by the GitHub Action): one JSON line per post published now
if (process.env.NOTIFY_FILE && done.length) writeFileSync(process.env.NOTIFY_FILE, done.map((d) => JSON.stringify(d) + '\n').join(''));
process.exitCode = failed ? 1 : 0; // not process.exit(): open fetch sockets crash Node on Windows
